import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { digest, StoreError } from './store.ts'
import { demo, resource, siteOrigin, store } from './runtime.ts'
import type { Actor } from './model.ts'
import { createRemoteJWKSet, jwtVerify } from 'jose'
export const sessionName = 'pk665_session'
export function safeEqual(left: string, right: string) {
  return timingSafeEqual(Buffer.from(digest(left)), Buffer.from(digest(right)))
}
export function verifyOrigin(request: Request) {
  const supplied = request.headers.get('origin')
  const local = !process.env.PK665_ORIGIN && ['http://localhost:3000', 'http://127.0.0.1:3000'].includes(supplied ?? '')
  if (supplied !== siteOrigin() && !local) throw new StoreError('Nguồn yêu cầu không hợp lệ.', 403)
}
export function sessionCookie(token: string) {
  const secure = siteOrigin().startsWith('https:') ? '; Secure' : ''
  return `${sessionName}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${token ? 28800 : 0}${secure}`
}
export function sessionToken(headers: Headers) {
  return headers.get('cookie')?.match(/(?:^|;\s*)pk665_session=([\w-]+)/)?.[1] ?? ''
}
export async function admin(request: Request): Promise<Actor> {
  const actor = await (await store()).actor(sessionToken(request.headers))
  if (!actor) throw new StoreError('Hãy đăng nhập quản trị.', 401)
  return actor
}
function supabaseAuth() {
  const integration = process.env.PK665_USE_VERCEL_DATABASE === '1'
  const supabase = process.env.PK665_SUPABASE_URL ?? (integration ? process.env.SUPABASE_URL : undefined)
  const key = process.env.PK665_SUPABASE_PUBLISHABLE_KEY ?? (integration ? process.env.SUPABASE_PUBLISHABLE_KEY : undefined)
  if (!supabase?.startsWith('https://') || !key) throw new StoreError('Chưa kết nối đăng nhập Supabase.', 503)
  return { base: supabase.replace(/\/$/, '') + '/auth/v1/', key }
}
function loginEmail(input: unknown) {
  const email = typeof input === 'string' ? input.trim().toLowerCase() : ''
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new StoreError('Email không hợp lệ.')
  return email
}
async function authRequest(path: string, payload: Record<string, unknown>) {
  const { base, key } = supabaseAuth()
  return fetch(base + path, {
    method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, cache: 'no-store',
    body: JSON.stringify(payload), signal: AbortSignal.timeout(10000),
  })
}
const pkceName = 'pk665_pkce'
export function magicVerifierCookie(verifier: string) {
  const secure = siteOrigin().startsWith('https:') ? '; Secure' : ''
  return `${pkceName}=${verifier}; Path=/api/auth/callback; HttpOnly; SameSite=Lax; Max-Age=${verifier ? 3600 : 0}${secure}`
}
export async function startMagicLink(input: Record<string, unknown>) {
  const email = loginEmail(input.email)
  const verifier = randomBytes(32).toString('base64url')
  const challenge = createHash('sha256').update(verifier).digest('base64url')
  const redirect = new URL('/api/auth/callback', siteOrigin()).toString()
  const response = await authRequest('otp?' + new URLSearchParams({ redirect_to: redirect }), {
    email, create_user: false, code_challenge: challenge, code_challenge_method: 's256',
  })
  if (response.status === 429) throw new StoreError('Hãy đợi trước khi yêu cầu liên kết mới.', 429)
  if (response.status >= 500) throw new StoreError('Dịch vụ đăng nhập đang bận.', 503)
  // Preserve a uniform response for email addresses that are not registered.
  return verifier
}
export async function finishMagicLink(request: Request) {
  const code = new URL(request.url).searchParams.get('code') ?? ''
  const verifier = request.headers.get('cookie')?.match(/(?:^|;\s*)pk665_pkce=([A-Za-z0-9_-]{43})(?:;|$)/)?.[1]
  if (!verifier || !/^[A-Za-z0-9_-]{20,128}$/.test(code)) throw new StoreError('Liên kết hết hạn hoặc được mở ở trình duyệt khác. Hãy gửi lại liên kết.', 401)
  const response = await authRequest('token?grant_type=pkce', { auth_code: code, code_verifier: verifier })
  if (!response.ok) throw new StoreError('Liên kết hết hạn hoặc không hợp lệ.', 401)
  const { user } = await response.json()
  if (!user?.id || !user.email_confirmed_at) throw new StoreError('Chưa xác minh email.', 401)
  return await (await store()).session(user.id)
}
export async function login(input: Record<string, unknown>) {
  if (demo() && input.action === 'demo') {
    const secret = process.env.PK665_DEMO_PASSWORD || ''
    if (secret.length < 12) throw new StoreError('Chưa thiết lập mật khẩu thử nghiệm.', 503)
    if (typeof input.password !== 'string' || !safeEqual(input.password, secret)) throw new StoreError('Mật khẩu thử nghiệm không đúng.', 401)
    return await (await store()).session('local-owner')
  }
  if (input.action !== 'verify') throw new StoreError('Thao tác đăng nhập không hợp lệ.')
  const email = loginEmail(input.email)
  if (!/^\d{6,10}$/.test(String(input.code))) throw new StoreError('Mã email không hợp lệ.')
  const response = await authRequest('verify', { email, token: input.code, type: 'email' })
  if (!response.ok) throw new StoreError('Mã hết hạn hoặc không đúng.', 401)
  const { user } = await response.json()
  if (!user?.id || !user.email_confirmed_at || user.email?.toLowerCase() !== email) throw new StoreError('Chưa xác minh email.', 401)
  return await (await store()).session(user.id)
}
export const mcpScopes = () => process.env.PK665_OAUTH_CODEX_CLIENT ? ['openid', 'offline_access'] : ['store:read', 'store:drafts', 'store:operations', 'store:messages']
export const mcpMetadata = () => ({
  resource: resource(), authorization_servers: process.env.PK665_OAUTH_ISSUER ? [process.env.PK665_OAUTH_ISSUER] : [],
  scopes_supported: mcpScopes(), bearer_methods_supported: ['header'], resource_name: 'Phụ Kiện 665',
})
let jwks: ReturnType<typeof createRemoteJWKSet> | undefined
async function supabaseMcpActor(request: Request, issuer: string, client: string) {
  if (!issuer.startsWith('https://')) throw new StoreError('Chưa cấu hình OAuth cho MCP.', 503)
  const token = request.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9._~-]+)$/i)?.[1]
  if (!token || token.length > 8000) throw new StoreError('Cần token OAuth.', 401)
  jwks ??= createRemoteJWKSet(new URL(issuer + '/.well-known/jwks.json'))
  let claims
  try {
    const result = await jwtVerify(token, jwks, {
      issuer, audience: resource(), algorithms: ['ES256', 'RS256'],
      requiredClaims: ['exp', 'iat', 'sub', 'session_id', 'client_id'],
    })
    claims = result.payload
  } catch {
    throw new StoreError('Token không hợp lệ cho máy chủ này.', 401)
  }
  if (claims.client_id !== client || claims.pk665_scope !== 'store:drafts' ||
      typeof claims.sub !== 'string' || typeof claims.session_id !== 'string') {
    throw new StoreError('Token không thuộc kết nối Codex được cấp quyền.', 401)
  }
  const data = await store()
  const hash = digest(JSON.stringify([issuer, client, claims.sub, claims.session_id]))
  if (await data.revoked(hash)) throw new StoreError('Kết nối đã bị thu hồi.', 401)
  const role = await data.role(claims.sub)
  if (claims.sub !== process.env.PK665_OWNER_ID || role !== 'owner') throw new StoreError('Tài khoản chưa được cấp quyền Codex.', 403)
  const actor: Actor = { id: claims.sub, role, source: 'mcp' }
  await data.connection(actor, hash, client)
  return { actor, scopes: new Set(['store:drafts']) }
}
export async function mcpActor(request: Request) {
  const codexClient = process.env.PK665_OAUTH_CODEX_CLIENT
  if (codexClient) return supabaseMcpActor(request, process.env.PK665_OAUTH_ISSUER ?? '', codexClient)
  const issuer = process.env.PK665_OAUTH_ISSUER
  const endpoint = process.env.PK665_OAUTH_INTROSPECTION_URL
  const introspectionUser = process.env.PK665_OAUTH_INTROSPECTION_CLIENT
  const secret = process.env.PK665_OAUTH_INTROSPECTION_SECRET
  if (!endpoint?.startsWith('https://') || !issuer?.startsWith('https://') || !introspectionUser || !secret) {
    throw new StoreError('Chưa cấu hình OAuth cho MCP.', 503)
  }
  const token = request.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9._~+/-]+=*)$/i)?.[1]
  if (!token || token.length > 8000) throw new StoreError('Cần token OAuth.', 401)
  const hash = digest(token)
  if (await (await store()).revoked(hash)) throw new StoreError('Token đã bị thu hồi.', 401)
  const encode = (value: string) => new URLSearchParams({ v: value }).toString().slice(2)
  const credentials = Buffer.from(encode(introspectionUser) + ':' + encode(secret)).toString('base64')
  const response = await fetch(endpoint, {
    method: 'POST', headers: { Authorization: 'Basic ' + credentials, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ token, token_type_hint: 'access_token' }), redirect: 'error',
    cache: 'no-store', signal: AbortSignal.timeout(7000),
  })
  if (!response.ok) throw new StoreError('Dịch vụ xác thực không khả dụng.', 503)
  const info = await response.json()
  const audiences = Array.isArray(info.aud) ? info.aud : [info.aud]
  if (info.active !== true || info.iss !== issuer || !Number.isFinite(info.exp) || info.exp <= Date.now() / 1000 ||
    (info.nbf && info.nbf > Date.now() / 1000) || !audiences.includes(resource()) || typeof info.sub !== 'string' ||
    (info.token_type && String(info.token_type).toLowerCase() !== 'bearer')) {
    throw new StoreError('Token không hợp lệ cho máy chủ này.', 401)
  }
  const id = process.env.PK665_OAUTH_OWNER_SUB && info.sub === process.env.PK665_OAUTH_OWNER_SUB
    ? process.env.PK665_OWNER_ID ?? (demo() ? 'local-owner' : info.sub)
    : info.sub
  const role = await (await store()).role(id)
  if (!role) throw new StoreError('Tài khoản chưa có vai trò.', 403)
  const actor: Actor = { id, role, source: 'mcp' }
  await (await store()).connection(actor, hash, String(info.client_id || '').slice(0, 200))
  const scopes = new Set(typeof info.scope === 'string' ? info.scope.split(/\s+/) : [])
  return { actor, scopes }
}
