import { randomUUID } from 'node:crypto'
import { admin, finishMagicLink, login, magicVerifierCookie, safeEqual, sessionCookie, sessionToken, startMagicLink, verifyOrigin } from '../../../lib/auth'
import { authChallenge, mcp } from '../../../lib/mcp'
import { StoreError } from '../../../lib/store'
import { seoPluginActor, seoPluginRequest } from '../../../lib/seo-plugin'
import { isReadOnlyPreview, store } from '../../../lib/runtime'
import { importCsv, exportCsv } from '../../../lib/csv'
import type { Kind, Role } from '../../../lib/model'

export const dynamic = 'force-dynamic'
type Context = { params: Promise<{ segments: string[] }> }
const json = (data: unknown, status = 200, headers: HeadersInit = {}) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } })
async function read(request: Request, max: number) {
  if (!request.body) throw new StoreError('Thiếu nội dung.')
  const stream = request.body.getReader()
  const pieces = []
  let size = 0
  for (;;) {
    const { done, value } = await stream.read()
    if (done) break
    size += value.length
    if (size > max) { await stream.cancel(); throw new StoreError('Dữ liệu vượt giới hạn tải lên.', 413) }
    pieces.push(value)
  }
  return Buffer.concat(pieces)
}
async function body(request: Request) {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) throw new StoreError('Cần dữ liệu JSON.', 415)
  const bytes = await read(request, 65536)
  try {
    const data = JSON.parse(bytes.toString('utf8'))
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error()
    return data as Record<string, unknown>
  } catch { throw new StoreError('Dữ liệu JSON không hợp lệ.') }
}
function format(bytes: Buffer) {
  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff && bytes.at(-2) === 0xff && bytes.at(-1) === 0xd9) return 'image/jpeg'
  if (bytes.length >= 33 && bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return 'image/png'
  if (bytes.length >= 20 && bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP') return 'image/webp'
  throw new StoreError('Chỉ nhận ảnh JPEG, PNG hoặc WebP.', 415)
}
function failure(error: unknown, isMcp = false) {
  if (error instanceof StoreError) {
    const headers = isMcp && error.status === 401 ? { 'WWW-Authenticate': authChallenge() } : {}
    return json({ message: error.message, lines: error.lines }, error.status, headers as Record<string, string>)
  }
  console.error(error instanceof Error ? error.name : 'RequestError')
  return json({ message: 'Dịch vụ đang bận. Vui lòng thử lại.' }, 503)
}
export async function GET(request: Request, context: Context) {
  const path = (await context.params).segments.join('/')
  try {
    if (path === 'auth/callback') {
      const headers = new Headers({
        'Cache-Control': 'private, no-store',
        'Referrer-Policy': 'no-referrer',
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Security-Policy': "default-src 'none'; base-uri 'none'; frame-ancestors 'none'",
      })
      headers.append('Set-Cookie', magicVerifierCookie(''))
      try {
        if (isReadOnlyPreview()) throw new StoreError('CMS chưa kết nối kho dữ liệu.', 503)
        const token = await finishMagicLink(request)
        headers.append('Set-Cookie', sessionCookie(token))
        return new Response('<!doctype html><html lang="vi"><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=/admin"><title>Đăng nhập thành công</title><p>Đăng nhập thành công. <a href="/admin">Mở quản trị Phụ Kiện 665</a>.</p></html>', { headers })
      } catch {
        // Do not include the short-lived authorization code or provider errors in logs or HTML.
        return new Response('<!doctype html><html lang="vi"><meta charset="utf-8"><title>Chưa đăng nhập được</title><p>Liên kết không hợp lệ, đã hết hạn, được mở ở trình duyệt khác hoặc tài khoản chưa được cấp quyền. <a href="/admin">Về trang đăng nhập để thử lại</a>.</p></html>', { status: 401, headers })
      }
    }
    if (path === 'mcp') return new Response(null, { status: 405, headers: { Allow: 'POST', 'WWW-Authenticate': authChallenge() } })
    if (path.startsWith('media/')) {
      const data = await store()
      const image = await data.media(path.slice(6), await data.actor(sessionToken(request.headers)))
      if (!image) return json({ message: 'Không tìm thấy ảnh.' }, 404)
      return new Response(new Uint8Array(image.bytes), { headers: {
        'Content-Type': image.mime, 'Cache-Control': 'private, no-store', 'Content-Security-Policy': "default-src 'none'; sandbox",
      } })
    }
    if (path === 'products') return json((await (await store()).products()).map(({ id, slug, title, sku, stock, price }) => ({ id, slug, title, sku, stock, price })))
    if (path === 'admin/products.csv') return new Response(await exportCsv(await store(), await admin(request)), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename=phu-kien-665.csv', 'Cache-Control': 'private, no-store' } })
    if (path === 'admin/session') return json(await admin(request))
    return json({ message: 'Không tìm thấy.' }, 404)
  } catch (error) { return failure(error) }
}
export async function POST(request: Request, context: Context) {
  const path = (await context.params).segments.join('/')
  try {
    if (isReadOnlyPreview()) throw new StoreError('Bản xem trước dùng để duyệt giao diện và danh mục.', 405)
    if (path === 'mcp') return await mcp(request, await body(request))
    if (path === 'seo-plugin' || path === 'seo-plugin/media') {
      const actor = seoPluginActor(request)
      if (path.endsWith('/media')) {
        const bytes = await read(request, 2 * 1024 * 1024)
        if (format(bytes) !== 'image/webp') throw new StoreError('Plugin chỉ tải ảnh WebP.', 415)
        return json({ url: await (await store()).upload(actor, 'article', 'image/webp', bytes) }, 201)
      }
      return json(await seoPluginRequest(actor, await body(request)))
    }
    if (path === 'jobs/publish') {
      const key = process.env.PK665_JOB_SECRET
      if (!key || key.length < 24 || !safeEqual(request.headers.get('authorization') ?? '', 'Bearer ' + key)) throw new StoreError('Cần quyền tác vụ.', 401)
      return json(await (await store()).runDue())
    }
    verifyOrigin(request)
    if (path === 'admin/media') {
      const actor = await admin(request)
      const kind = request.headers.get('x-pk665-kind') as Kind
      const bytes = await read(request, 2 * 1024 * 1024)
      return json({ url: await (await store()).upload(actor, kind, format(bytes), bytes) }, 201)
    }
    const input = await body(request)
    if (path === 'login') {
      if (input.action === 'start') {
        const verifier = await startMagicLink(input)
        return json({ signedIn: false }, 200, { 'Set-Cookie': magicVerifierCookie(verifier) })
      }
      const token = await login(input)
      return json({ signedIn: Boolean(token) }, 200, { 'Set-Cookie': sessionCookie(token) })
    }
    const data = await store()
    if (path === 'checkout') return json(await data.checkout(input), 201)
    if (path === 'contact') return json(await data.contact(input), 201)
    if (path === 'logout') {
      await data.logout(sessionToken(request.headers))
      return json({}, 200, { 'Set-Cookie': sessionCookie('') })
    }
    if (!path.startsWith('admin/')) return json({ message: 'Không tìm thấy.' }, 404)
    const actor = await admin(request)
    const id = String(input.id ?? '')
    const version = Number(input.version)
    switch (path) {
      case 'admin/import': return json(await importCsv(data, actor, String(input.csv ?? ''), input.apply === true))
      case 'admin/draft':
        if (!input.content || typeof input.content !== 'object' || Array.isArray(input.content)) throw new StoreError('Thiếu nội dung.')
        return json(await data.save(actor, input.kind as Kind, input.content as Record<string, unknown>, id || undefined, version))
      case 'admin/publish-products': return json(await data.publishPendingProducts(actor, input.products))
      case 'admin/review': return json(await data.review(actor, id, version, String(input.action), String(input.note ?? '')))
      case 'admin/social': return json(await data.manualSocial(actor, id, version))
      case 'admin/stock': await data.stock(actor, id, Number(input.before), Number(input.after)); break
      case 'admin/order': await data.updateOrder(actor, id, version, input); break
      case 'admin/contact': await data.updateContact(actor, id, version, input); break
      case 'admin/settings': await data.ownerSetting(actor, String(input.key), input.value); break
      case 'admin/role': await data.setRole(actor, id, input.role as Role | ''); break
      case 'admin/revoke': await data.revoke(actor, id); break
      default: return json({ message: 'Không tìm thấy.' }, 404)
    }
    return json({ success: true, request: randomUUID() })
  } catch (error) { return failure(error, path === 'mcp') }
}
