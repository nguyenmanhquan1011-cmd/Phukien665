import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { resolve } from 'node:path'
import { SqliteStoreDatabase, PostgresStoreDatabase, StoreDatabase } from './store-database.ts'
import previewBanners from '../data/approved-preview.json' with { type: 'json' }
import { articleImageUrls } from './article.ts'
import { kindRights, kinds, normalize, roles, slugify, todayInVietnam, transitions } from './model.ts'
import type { Actor, Content, Kind, Role, Version } from './model.ts'
import { productReviewInfo } from './product-review.ts'

type Legacy = { id: string; name: string; sku: string; cat: string; spec: string; image?: string; details?: string; colors?: { name: string }[] }
export type Product = Version & { stock: number }
export type OrderLine = { id: string; sku: string; name: string; price: number; quantity: number }
export type Order = {
  id: string; tracking: string; name: string; phone: string; address: string; area: string; status: string;
  payment: string; shipment: string; waybill: string; fee: number; total: number;
  lines: OrderLine[]; rev: number; created_at: string;
}
type RevisionRow = Omit<Version, keyof Content> & { data: string }
export type Contact = { id: string; kind: string; name: string; phone: string; birth_date: string | null; message: string; status: string; assigned: string; tags: string; notes: string; rev: number; created_at: string }
export class StoreError extends Error {
  readonly status: number
  readonly lines?: string[]
  constructor(message: string, status = 400, lines?: string[]) {
    super(message)
    this.status = status
    this.lines = lines
  }
}
const now = () => new Date().toISOString()
export const digest = (value: string) => createHash('sha256').update(value).digest('hex')
const localPhotos: Record<string, string> = {
  'SLM-PD65G-01': 'gold.jpg', 'SLM-EP-EDGAS': 'slm-ep-edgas.jpg', 'SLM-HF-CF03': 'slm-hf-cf03.jpg',
  'SLM-PB10L-05': 'slm-pb10l-05.jpg', 'SLM-PD65-01': 'slm-pd65-01.jpg', 'SLM-PSCL-06': 'slm-pscl-06.jpg',
}
const demoPrice = [399000, 289000, 319000, 549000, 189000, 459000, 159000, 369000, 279000]
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const text = (value: unknown, limit: number) => typeof value === 'string' ? value.trim().slice(0, limit) : ''
const customerPhone = (value: string) => value.replace(/\D/g, '').replace(/^84(?=\d{9}$)/, '0')
export const birthdayWindow = 30

function nextBirthday(birthDate: string, today: string) {
  const monthDay = birthDate.slice(5)
  const year = Number(today.slice(0, 4)) + Number(monthDay < today.slice(5))
  let date = `${year}-${monthDay}`
  // Celebrate February 29 on the last day of February in non-leap years.
  if (monthDay === '02-29' && new Date(date).getUTCMonth() !== 1) date = `${year}-02-28`
  return { date, days: (Date.parse(date) - Date.parse(today)) / 86_400_000 }
}

function birthDate(value: unknown) {
  if (value == null || value === '') return null
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      value < '0001-01-01' || value > todayInVietnam() || new Date(value).toJSON()?.slice(0, 10) !== value) {
    throw new StoreError('Ngày sinh phải là ngày hợp lệ và không được sau hôm nay.')
  }
  return value
}
function asset(value: unknown) {
  const url = text(value, 500)
  if (!url || /^\/(?!\/)[\w/.-]+$/.test(url)) return url
  try { if (new URL(url).protocol === 'https:') return url } catch {}
  throw new StoreError('Đường dẫn ảnh phải dùng HTTPS hoặc đường dẫn nội bộ.')
}
function amount(value: unknown) {
  if (value == null || value === '') return null
  const result = Number(value)
  if (!Number.isSafeInteger(result) || result < 0 || result > 100_000_000) throw new StoreError('Giá phải là số nguyên từ 0 đến 100.000.000 ₫.')
  return result
}
function shippingFees(body: string): Record<string, number> {
  let value: unknown
  try { value = JSON.parse(body) } catch { throw new StoreError('Phí giao hàng cần dùng cú pháp JSON.') }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new StoreError('Cần cấu hình khu vực và phí giao.')
  const entries = Object.entries(value)
  if (entries.length > 50 || entries.some(([name, fee]) => !name.trim() || name.length > 100 || !Number.isSafeInteger(fee) || fee < 0 || fee > 1_000_000)) {
    throw new StoreError('Khu vực hoặc phí giao không hợp lệ.')
  }
  return Object.fromEntries(entries)
}
function clean(kind: Kind, value: Record<string, unknown>): Content {
  const title = text(value.title, 180)
  const slug = kind === 'shipping' ? 'phi-giao-hang' : text(value.slug, 130) || slugify(title)
  if (!title || !slugPattern.test(slug)) throw new StoreError('Cần có tiêu đề và slug hợp lệ.')
  const category = text(value.category, 100)
  const sku = text(value.sku, 80).toUpperCase()
  if (kind === 'product' && (!sku || !category)) throw new StoreError('Sản phẩm cần có SKU và danh mục.')
  const target = kind === 'social' ? text(value.target, 40) : kind === 'response' ? 'internal' : 'web'
  if (kind === 'social' && !['zalo', 'facebook', 'instagram', 'tiktok'].includes(target)) throw new StoreError('Hãy chọn kênh mạng xã hội.')
  const schedule = text(value.scheduledAt, 40)
  if (schedule && !Number.isFinite(Date.parse(schedule))) throw new StoreError('Lịch xuất bản không hợp lệ.')
  const canonical = text(value.canonical, 500)
  if (canonical && !/^https:\/\/[^\s/]+.*/i.test(canonical)) throw new StoreError('Canonical phải dùng URL HTTPS.')
  const body = text(value.body, 12000)
  const planId = kind === 'article' ? text(value.planId, 20) : ''
  if (planId && !/^PK665-\d{3}$/.test(planId)) throw new StoreError('Mã Content Plan không hợp lệ.')
  if (kind === 'shipping') shippingFees(body)
  return {
    title, slug, category, sku, target, scheduledAt: schedule ? new Date(schedule).toISOString() : null,
    body, planId, image: kind === 'shipping' ? '' : asset(value.image),
    imageAlt: kind === 'article' ? text(value.imageAlt, 300) : '',
    mobileImage: kind === 'banner' && slug === 'trang-chu' ? asset(value.mobileImage) : '',
    family: kind === 'product' ? slugify(text(value.family, 120)) : '',
    variant: kind === 'product' ? text(value.variant, 120) : '',
    archived: kind === 'product' && value.archived === true,
    compatibility: text(value.compatibility, 800), summary: text(value.summary, 700),
    price: kind === 'product' ? amount(value.price) : null,
    wholesale: kind === 'product' ? amount(value.wholesale) : null,
    seoTitle: text(value.seoTitle, 100), seoDescription: text(value.seoDescription, 300), canonical,
  }
}
function decode(row: RevisionRow): Version {
  const { data, ...meta } = row
  return { family: '', variant: '', archived: false, mobileImage: '', imageAlt: '', ...JSON.parse(data), ...meta }
}

const sqliteSchema = `
      PRAGMA busy_timeout=5000;
      PRAGMA journal_mode=WAL;
      PRAGMA foreign_keys=ON;
      CREATE TABLE IF NOT EXISTS items (id TEXT PRIMARY KEY, kind TEXT NOT NULL, current INTEGER NOT NULL, public_version INTEGER);
      CREATE TABLE IF NOT EXISTS versions (
        id TEXT NOT NULL REFERENCES items(id), version INTEGER NOT NULL, status TEXT NOT NULL,
        data TEXT NOT NULL, actor TEXT NOT NULL, approved_by TEXT, note TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL, PRIMARY KEY(id, version)
      );
      CREATE TABLE IF NOT EXISTS audit (seq INTEGER PRIMARY KEY, kind TEXT NOT NULL, item TEXT NOT NULL, action TEXT NOT NULL, actor TEXT NOT NULL, source TEXT NOT NULL, detail TEXT NOT NULL, time TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS inventory (id TEXT PRIMARY KEY REFERENCES items(id), stock INTEGER NOT NULL CHECK(stock >= 0));
      CREATE TABLE IF NOT EXISTS catalog_keys (id TEXT PRIMARY KEY REFERENCES items(id), sku TEXT UNIQUE NOT NULL);
      CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, role TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, actor TEXT NOT NULL, expiry INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS revoked (hash TEXT PRIMARY KEY, actor TEXT NOT NULL, time TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY, tracking TEXT UNIQUE NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL, address TEXT NOT NULL,
        area TEXT NOT NULL, status TEXT NOT NULL, payment TEXT NOT NULL, shipment TEXT NOT NULL, waybill TEXT NOT NULL,
        fee INTEGER NOT NULL, total INTEGER NOT NULL, data TEXT NOT NULL, rev INTEGER NOT NULL, created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS contacts (
        birth_date TEXT,
        id TEXT PRIMARY KEY, kind TEXT NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL, message TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open', assigned TEXT NOT NULL DEFAULT '', tags TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '', rev INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS requests (kind TEXT NOT NULL, request TEXT NOT NULL, fingerprint TEXT NOT NULL, result TEXT NOT NULL, PRIMARY KEY(kind, request));
      CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS media (
        id TEXT PRIMARY KEY, kind TEXT NOT NULL, mime TEXT NOT NULL, bytes BLOB NOT NULL, created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS outbox (
        id TEXT NOT NULL, version INTEGER NOT NULL, channel TEXT NOT NULL, state TEXT NOT NULL,
        updated_at TEXT NOT NULL, PRIMARY KEY(id, version, channel)
      );
    `

export class Store {
  private readonly db: StoreDatabase

  constructor(path: string | StoreDatabase) {
    this.db = typeof path === 'string' ? new SqliteStoreDatabase(path, sqliteSchema, database => {
      const columns = database.prepare('PRAGMA table_info(contacts)').all()
      if (!columns.some(column => column.name === 'birth_date')) {
        database.exec('ALTER TABLE contacts ADD COLUMN birth_date TEXT')
      }
    }) : path
  }

  private async record(actor: Actor, kind: string, id: string, action: string, detail = '') {
    await this.db.prepare('INSERT INTO audit(kind,item,action,actor,source,detail,time) VALUES(?,?,?,?,?,?,?)')
      .run(kind, id, action, actor.id, actor.source, detail, now())
  }
  async seed(legacy: Legacy[], sampleCommerce: boolean) {
    await this.db.transaction(async () => {
      if (await this.db.prepare("SELECT 1 FROM settings WHERE key='demo_seed'").get()) return
      let demoIndex = 0
      const seen = new Set<string>()
      for (const product of legacy) {
        const sku = product.sku || product.id.toUpperCase()
        if (seen.has(sku)) continue
        seen.add(sku)
        const trial = sampleCommerce && demoIndex < demoPrice.length && product.image?.startsWith('https://')
        const price = trial ? demoPrice[demoIndex++] : null
        const data = clean('product', {
          title: product.name, sku, slug: slugify(product.id), category: product.cat,
          summary: product.spec, body: product.details,
          compatibility: product.colors?.length ? 'Màu: ' + product.colors.map(color => color.name).join(', ') : '',
          image: localPhotos[sku] ? '/media/' + localPhotos[sku]
            : product.image?.match(/^assets\/products\/[a-z0-9-]+\.svg$/i) ? '/media/legacy/' + product.image.split('/').at(-1)!.toLowerCase().replace(/\.svg$/, '.webp')
            : product.image?.startsWith('https://') ? product.image : '',
          price,
        })
        await this.db.prepare("INSERT INTO items VALUES(?, 'product', 1, 1)").run(product.id)
        await this.db.prepare("INSERT INTO versions VALUES(?,1,'published',?,'demo-fixture','demo-fixture','Dữ liệu thử từ danh mục cũ',?)")
          .run(product.id, JSON.stringify(data), now())
        await this.db.prepare('INSERT INTO inventory VALUES(?,?)').run(product.id, trial ? 12 : 0)
        await this.db.prepare('INSERT INTO catalog_keys VALUES(?,?)').run(product.id, sku)
      }
      await this.db.prepare("INSERT INTO settings VALUES('demo_seed','1')").run()
    })
  }
  private async revision(id: string, pointer: 'current' | 'public_version' = 'current', version?: number) {
    const row = await this.db.prepare(`SELECT i.kind,v.* FROM items i JOIN versions v ON i.id=v.id AND v.version=${version === undefined ? 'i.' + pointer : '?'} WHERE i.id=?`)
      .get(...(version === undefined ? [id] : [version, id])) as RevisionRow | undefined
    if (!row) throw new StoreError('Không tìm thấy phiên bản.', 404)
    return decode(row)
  }
  async publicItems(kind: Kind): Promise<Version[]> {
    if (kind === 'banner' && isReadOnlyPreview()) return previewBanners as Version[]
    return (await this.db.prepare('SELECT i.kind,v.* FROM items i JOIN versions v ON i.id=v.id AND i.public_version=v.version WHERE i.kind=? ORDER BY i.rowid').all(kind) as RevisionRow[]).map(decode)
  }
  async redirectFor(kind: Kind, slug: string) {
    const row = await this.db.prepare(`SELECT json_extract(current.data,'$.slug') AS slug
      FROM items i JOIN versions previous ON i.id=previous.id
      JOIN versions current ON i.id=current.id AND i.public_version=current.version
      WHERE i.kind=? AND previous.status='published' AND json_extract(previous.data,'$.slug')=?
      ORDER BY previous.updated_at DESC LIMIT 1`).get(kind, slug)
    return typeof row?.slug === 'string' && row.slug !== slug ? row.slug : undefined
  }
  async upload(actor: Actor, kind: Kind, mime: string, bytes: Uint8Array) {
    this.canEdit(actor, kind)
    const id = randomUUID()
    await this.db.transaction(async () => {
      await this.db.prepare('INSERT INTO media VALUES(?,?,?,?,?)').run(id, kind, mime, bytes, now())
      await this.record(actor, 'media', id, 'upload', kind)
    })
    return '/api/media/' + id
  }
  async mediaFor(actor: Actor, kind: Kind): Promise<string[]> {
    this.canEdit(actor, kind)
    return (await this.db.prepare('SELECT id FROM media WHERE kind=? ORDER BY created_at DESC LIMIT 100').all(kind)).map(row => '/api/media/' + String(row.id))
  }
  async media(id: string, actor: Actor | null) {
    if (!/^[a-f0-9-]{36}$/.test(id)) return undefined
    const row = await this.db.prepare('SELECT kind,mime,bytes FROM media WHERE id=?').get(id)
    if (!row) return undefined
    const published = await this.includesAsset('/api/media/' + id)
    if (!published && (!actor || !kindRights[actor.role].includes(row.kind as Kind))) return undefined
    return { mime: String(row.mime), bytes: row.bytes as Uint8Array, published }
  }
  async includesAsset(url: string) {
    const cover = await this.db.prepare(`SELECT 1 FROM items i JOIN versions v ON i.id=v.id AND i.public_version=v.version
      WHERE i.kind NOT IN ('response','social') AND COALESCE(CAST(json_extract(v.data,'$.archived') AS TEXT),'0') NOT IN ('1','true')
      AND (json_extract(v.data,'$.image')=? OR (i.kind='banner' AND json_extract(v.data,'$.slug')='trang-chu'
        AND COALESCE(json_extract(v.data,'$.image'),'')<>'' AND json_extract(v.data,'$.mobileImage')=?)) LIMIT 1`).get(url, url)
    if (cover) return true
    // A body image becomes public only through a published article version.
    const articles = await this.db.prepare(`SELECT v.data FROM items i JOIN versions v ON i.id=v.id AND i.public_version=v.version
      WHERE i.kind='article'`).all()
    return articles.some(row => {
      const value = JSON.parse(String(row.data))
      return typeof value.body === 'string' && articleImageUrls(value.body).includes(url)
    })
  }
  async products(includeArchived = false): Promise<Product[]> {
    return (await this.db.prepare(`SELECT i.kind,v.*,COALESCE(inv.stock,0) stock FROM items i JOIN versions v ON i.id=v.id AND i.public_version=v.version
      LEFT JOIN inventory inv ON i.id=inv.id WHERE i.kind='product' AND (?=1 OR COALESCE(CAST(json_extract(v.data,'$.archived') AS TEXT),'0') NOT IN ('1','true')) ORDER BY i.rowid`).all(Number(includeArchived)) as (RevisionRow & { stock: number })[])
      .map(row => ({ ...decode(row), wholesale: null, stock: row.stock }))
  }
  async drafts(actor: Actor) {
    return (await this.db.prepare('SELECT i.kind,v.* FROM items i JOIN versions v ON i.id=v.id AND i.current=v.version ORDER BY v.updated_at DESC').all() as RevisionRow[])
      .filter(row => kindRights[actor.role].includes(row.kind)).map(decode)
  }
  async history(actor: Actor, id: string) {
    const row = await this.revision(id)
    this.canEdit(actor, row.kind)
    return (await this.db.prepare('SELECT i.kind,v.* FROM versions v JOIN items i ON i.id=v.id WHERE i.id=? ORDER BY v.version DESC').all(id) as RevisionRow[]).map(decode)
  }
  private canEdit(actor: Actor, kind: Kind) {
    if (!kindRights[actor.role].includes(kind)) throw new StoreError('Bạn không có quyền với loại nội dung này.', 403)
  }
  async save(actor: Actor, kind: Kind, value: Record<string, unknown>, id?: string, expected?: number) {
    if (!kinds.includes(kind)) throw new StoreError('Loại nội dung không hợp lệ.')
    this.canEdit(actor, kind)
    const data = clean(kind, value)
    return this.db.transaction(async () => {
      const item = id || randomUUID()
      const previous = id ? await this.revision(id) : null
      if (kind === 'shipping' && !previous && await this.db.prepare("SELECT 1 FROM items WHERE kind='shipping'").get()) {
        throw new StoreError('Hãy mở phiên bản phí giao hàng hiện có để chỉnh sửa.', 409)
      }
      if (previous && (previous.kind !== kind || previous.version !== expected)) throw new StoreError('Phiên bản đã thay đổi. Tải lại trước khi lưu.', 409)
      if (kind === 'article') {
        if (previous?.planId && data.planId && data.planId !== previous.planId) throw new StoreError('Không đổi mã Content Plan của bài hiện có.', 409)
        data.planId ||= previous?.planId || ''
        const collision = (await this.drafts({ id: actor.id, role: 'owner', source: actor.source }))
          .find(row => row.kind === 'article' && row.id !== item && (row.slug === data.slug || (data.planId && row.planId === data.planId)))
        if (collision || (await this.publicItems('article')).some(row => row.id !== item && (row.slug === data.slug || (data.planId && row.planId === data.planId))))
          throw new StoreError('Slug hoặc mã Content Plan đã được sử dụng. Hãy mở bản nháp hiện có.', 409)
      }
      if (kind === 'product') {
        const existing = await this.db.prepare('SELECT id FROM catalog_keys WHERE sku=?').get(data.sku)
        if (existing && existing.id !== item) throw new StoreError('SKU đã được sử dụng.', 409)
        const pending = (await this.drafts({ id: actor.id, role: 'owner', source: actor.source }))
          .find(row => row.kind === 'product' && row.id !== item && row.sku === data.sku)
        if (pending) throw new StoreError('SKU đã có trong bản nháp khác.', 409)
      }
      const version = (previous?.version ?? 0) + 1
      if (previous) {
        const pendingDelivery = await this.db.prepare("SELECT 1 FROM outbox WHERE id=? AND version=? AND state='sending'").get(item, previous.version)
        if (pendingDelivery) throw new StoreError('Phiên bản này đang được gửi.', 409)
        await this.db.prepare("UPDATE outbox SET state='superseded',updated_at=? WHERE id=? AND version=? AND state='manual'").run(now(), item, previous.version)
        await this.db.prepare('UPDATE items SET current=? WHERE id=?').run(version, item)
      } else await this.db.prepare('INSERT INTO items VALUES(?,?,?,NULL)').run(item, kind, version)
      await this.db.prepare("INSERT INTO versions VALUES(?,?,'draft',?,?,NULL,'',?)").run(item, version, JSON.stringify(data), actor.id, now())
      await this.record(actor, kind, item, 'save', String(version))
      return await this.revision(item)
    })
  }
  async review(actor: Actor, id: string, expected: number, action: string, note = '') {
    return this.db.transaction(async () => {
      const row = await this.revision(id)
      if (row.version !== expected) throw new StoreError('Phiên bản đã thay đổi.', 409)
      return this.applyReview(actor, row, action, note)
    })
  }

  async publishPendingProducts(actor: Actor, selection: unknown) {
    if (actor.role !== 'owner' || actor.source !== 'web') {
      throw new StoreError('Chỉ chủ cửa hàng được duyệt và xuất bản sản phẩm trong quản trị web.', 403)
    }
    if (!Array.isArray(selection) || selection.length < 1 || selection.length > 100) {
      throw new StoreError('Chọn từ 1 đến 100 sản phẩm.')
    }
    const ids = new Set<string>()
    for (const item of selection) {
      if (!item || typeof item.id !== 'string' || !item.id.trim() || ids.has(item.id) ||
          !Number.isSafeInteger(item.version) || item.version < 1) {
        throw new StoreError('Danh sách sản phẩm hoặc phiên bản không hợp lệ.')
      }
      ids.add(item.id)
    }
    return this.db.transaction(async () => {
      const rows: Version[] = []
      for (const { id, version } of selection) {
        const row = await this.revision(id)
        if (row.kind !== 'product' || row.status !== 'pending' || row.version !== version) {
          throw new StoreError('Danh sách đã thay đổi. Tải lại trang và chọn lại sản phẩm.', 409)
        }
        const { reason } = productReviewInfo(row)
        if (reason) throw new StoreError(row.sku + ': ' + reason, 409)
        rows.push(row)
      }
      for (const row of rows) {
        const approved = await this.applyReview(actor, row, 'approve')
        await this.applyReview(actor, approved, 'publish')
      }
      return { count: rows.length }
    })
  }

  private async applyReview(actor: Actor, row: Version, action: string, note = '') {
    const { id, version: expected } = row
    this.canEdit(actor, row.kind)
    const ownerWeb = actor.role === 'owner' && actor.source === 'web'
    const choices: Record<string, { from: string; to: string }> = {
      submit: { from: 'draft', to: 'pending' }, approve: { from: 'pending', to: 'approved' },
      changes: { from: 'pending', to: 'changes' }, publish: { from: 'approved', to: 'published' },
    }
    const choice = choices[action]
    if (!choice || (action !== 'submit' && !ownerWeb)) throw new StoreError('Chỉ chủ cửa hàng được thực hiện thao tác này trong quản trị web.', 403)
    if (row.status !== choice.from) throw new StoreError('Trạng thái phiên bản đã thay đổi.', 409)
    if (action === 'changes' && !note.trim()) throw new StoreError('Hãy nhập nội dung cần sửa.')
    if (action === 'publish') return await this.publish(row, actor)
    await this.db.prepare('UPDATE versions SET status=?, approved_by=?, note=?, updated_at=? WHERE id=? AND version=?')
      .run(choice.to, action === 'approve' ? actor.id : null, text(note, 1200), now(), id, expected)
    await this.record(actor, row.kind, id, action, String(expected))
    return await this.revision(id)
  }
  private async publish(row: Version, actor: Actor) {
    if (row.status !== 'approved' || !row.approved_by) throw new StoreError('Phiên bản cần được chủ cửa hàng duyệt.', 409)
    if (row.scheduledAt && row.scheduledAt > now()) throw new StoreError('Chưa đến giờ xuất bản.', 409)
    if (row.kind === 'social') {
      const queued = await this.db.prepare("INSERT INTO outbox VALUES(?,?,?,'manual',?) ON CONFLICT DO NOTHING").run(row.id, row.version, row.target, now())
      if (queued.changes) await this.record(actor, row.kind, row.id, 'queue-manual', String(row.version))
      return await this.revision(row.id)
    }
    if (row.kind !== 'response' && (await this.publicItems(row.kind)).some(item => item.id !== row.id && item.slug === row.slug)) {
      throw new StoreError('Slug công khai đã tồn tại.', 409)
    }
    if (row.kind === 'product') {
      const existing = await this.db.prepare('SELECT id FROM catalog_keys WHERE sku=?').get(row.sku)
      if (existing && existing.id !== row.id) throw new StoreError('SKU công khai đã tồn tại.', 409)
      await this.db.prepare('INSERT INTO catalog_keys VALUES(?,?) ON CONFLICT(id) DO UPDATE SET sku=excluded.sku').run(row.id, row.sku)
      await this.db.prepare('INSERT INTO inventory VALUES(?,0) ON CONFLICT DO NOTHING').run(row.id)
    }
    if (row.kind !== 'response') await this.db.prepare('UPDATE items SET public_version=? WHERE id=?').run(row.version, row.id)
    await this.db.prepare("UPDATE versions SET status='published',updated_at=? WHERE id=? AND version=?").run(now(), row.id, row.version)
    await this.record(actor, row.kind, row.id, 'publish', String(row.version))
    return await this.revision(row.id)
  }
  async runDue() {
    const due = (await this.drafts({ id: 'scheduler', role: 'owner', source: 'web' }))
      .filter(row => row.status === 'approved' && row.scheduledAt && row.scheduledAt <= now())
    return Promise.all(due.map(async row => {
      try {
        return this.db.transaction(async () => {
          const current = await this.revision(row.id)
          if (current.version !== row.version) throw new StoreError('Phiên bản đã đổi.', 409)
          if (current.kind === 'social' && await this.db.prepare('SELECT 1 FROM outbox WHERE id=? AND version=?').get(row.id, row.version)) return { id: row.id, status: 'queued' }
          return { id: row.id, status: (await this.publish(current, { id: 'scheduler', role: 'owner', source: 'web' })).status }
        })
      } catch (error) { return { id: row.id, status: 'error', message: error instanceof StoreError ? error.message : 'Không thể xuất bản.' } }
    }))
  }
  async manualSocial(actor: Actor, id: string, version: number) {
    this.require(actor, ['owner'])
    if (actor.source !== 'web') throw new StoreError('Hãy xác nhận trong quản trị web.', 403)
    return this.db.transaction(async () => {
      const row = await this.revision(id)
      if (row.version !== version || row.kind !== 'social' || !row.approved_by) throw new StoreError('Phiên bản duyệt đã thay đổi.', 409)
      if (row.status === 'published') return row
      const result = await this.db.prepare("UPDATE outbox SET state='sent_manual',updated_at=? WHERE id=? AND version=? AND channel=? AND state='manual'").run(now(), id, version, row.target)
      if (result.changes !== 1 || row.status !== 'approved') throw new StoreError('Cần đưa bản đã duyệt vào hàng chờ đăng thủ công.', 409)
      await this.db.prepare("UPDATE versions SET status='published',updated_at=? WHERE id=? AND version=?").run(now(), id, version)
      await this.record(actor, 'social', id, 'confirm-manual', String(version))
      return await this.revision(id)
    })
  }
  async stock(actor: Actor, id: string, before: number, after: number) {
    this.require(actor, ['owner', 'shipping'])
    if (!Number.isSafeInteger(after) || after < 0 || after > 1_000_000) throw new StoreError('Tồn kho phải là số nguyên không âm.')
    return this.db.transaction(async () => {
      const result = await this.db.prepare('UPDATE inventory SET stock=? WHERE id=? AND stock=?').run(after, id, before)
      if (result.changes !== 1) throw new StoreError('Tồn đã thay đổi. Tải lại trước khi cập nhật.', 409)
      await this.record(actor, 'inventory', id, 'adjust', `${before} → ${after}`)
    })
  }
  async areas(): Promise<Record<string, number>> {
    const published = (await this.publicItems('shipping'))[0]
    if (published) return shippingFees(published.body)
    const row = await this.db.prepare("SELECT value FROM settings WHERE key='areas'").get()
    if (row) return JSON.parse(String(row.value))
    return process.env.PK665_DEMO === '1' ? { 'Nội thành (thử nghiệm)': 25000, 'Ngoại thành (thử nghiệm)': 35000 } : {}
  }
  async ownerSetting(actor: Actor, key: string, input: unknown) {
    this.require(actor, ['owner'])
    if (actor.source !== 'web') throw new StoreError('Cấu hình yêu cầu quản trị web.', 403)
    if (key === 'channels') {
      if (!input || typeof input !== 'object' || Array.isArray(input)) throw new StoreError('Cấu hình kênh không hợp lệ.')
      for (const [name, url] of Object.entries(input)) {
        if (!['zalo', 'facebook', 'instagram', 'tiktok'].includes(name) || typeof url !== 'string' || !url.startsWith('https://')) throw new StoreError('Kênh phải dùng liên kết HTTPS.')
      }
    } else throw new StoreError('Không tìm thấy cấu hình.', 404)
    await this.db.transaction(async () => {
      await this.db.prepare('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key, JSON.stringify(input))
      await this.record(actor, 'settings', key, 'update')
    })
  }
  async zaloChat(): Promise<string> {
    const row = await this.db.prepare("SELECT value FROM settings WHERE key='zalo_chat'").get()
    const value = row ? JSON.parse(String(row.value)) : ''
    return typeof value === 'string' && /^[A-Za-z0-9._:-]{1,200}$/.test(value) ? value : ''
  }
  async setZaloChat(actor: Actor, chatId: string) {
    this.require(actor, ['owner'])
    if (actor.source !== 'web') throw new StoreError('Cấu hình yêu cầu quản trị web.', 403)
    if (chatId && !/^[A-Za-z0-9._:-]{1,200}$/.test(chatId)) throw new StoreError('Tài khoản Zalo không hợp lệ.')
    await this.db.transaction(async () => {
      await this.db.prepare('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run('zalo_chat', JSON.stringify(chatId))
      await this.record(actor, 'settings', 'zalo_chat', chatId ? 'connect' : 'disconnect')
    })
  }
  async recordZaloNotice(id: string, status: 'sent' | 'failed') {
    await this.record({ id: 'zalo-bot', role: 'support', source: 'web' }, 'contact', id, 'zalo-' + status)
  }
  async channels(): Promise<Record<string, string>> {
    const row = await this.db.prepare("SELECT value FROM settings WHERE key='channels'").get()
    return row ? JSON.parse(String(row.value)) : {}
  }
  private async replay<T>(kind: string, key: string, fingerprint: string, fn: () => Promise<T>): Promise<T> {
    if (!/^[a-zA-Z0-9-]{22,100}$/.test(key)) throw new StoreError('Mã yêu cầu không hợp lệ.')
    const previous = await this.db.prepare('SELECT fingerprint,result FROM requests WHERE kind=? AND request=?').get(kind, key)
    if (previous) {
      if (previous.fingerprint !== fingerprint) throw new StoreError('Mã yêu cầu đã dùng với dữ liệu khác.', 409)
      return JSON.parse(String(previous.result))
    }
    const result = await fn()
    await this.db.prepare('INSERT INTO requests VALUES(?,?,?,?)').run(kind, key, fingerprint, JSON.stringify(result))
    return result
  }
  private async cartLines(input: unknown): Promise<OrderLine[]> {
    if (!Array.isArray(input) || !input.length || input.length > 60) throw new StoreError('Giỏ hàng trống hoặc có quá nhiều dòng.')
    const errors: string[] = []
    const ids = new Set<string>()
    const products = new Map((await this.products()).map(product => [product.id, product]))
    const lines: OrderLine[] = []
    for (const line of input) {
      const product = products.get(line?.id)
      const quantity = line?.quantity
      if (!product || ids.has(product.id)) { errors.push('Có sản phẩm không còn bán hoặc bị lặp.'); continue }
      ids.add(product.id)
      if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99 || quantity > product.stock) {
        errors.push(`${product.title}: còn ${product.stock} sản phẩm.`)
      } else if (product.price === null || product.price !== line.price) {
        errors.push(`${product.title}: giá đã thay đổi. Cập nhật giá trong giỏ.`)
      } else lines.push({ id: product.id, sku: product.sku, name: product.title, price: product.price, quantity })
    }
    if (errors.length) throw new StoreError('Cần cập nhật giỏ hàng.', 409, errors)
    return lines
  }
  async checkout(input: Record<string, unknown>) {
    const name = text(input.name, 120), phone = text(input.phone, 30), address = text(input.address, 300), area = text(input.area, 100)
    if (!name || !/^[+\d ()-]{8,24}$/.test(phone) || !address) throw new StoreError('Hãy kiểm tra tên, số điện thoại và địa chỉ.')
    return this.db.transaction(async () => await this.replay('checkout', text(input.key, 100), digest(JSON.stringify([name, phone, address, area, input.lines, input.fee])), async () => {
      const fee = Object.entries(await this.areas()).find(([key]) => key === area)?.[1]
      if (fee === undefined || fee !== input.fee) throw new StoreError('Khu vực hoặc phí giao hàng đã thay đổi.', 409)
      const lines = await this.cartLines(input.lines)
      for (const line of lines) {
        const result = await this.db.prepare('UPDATE inventory SET stock=stock-? WHERE id=? AND stock>=?').run(line.quantity, line.id, line.quantity)
        if (result.changes !== 1) throw new StoreError('Tồn đã thay đổi.', 409)
      }
      const id = 'PK' + randomBytes(6).toString('hex').toUpperCase()
      const tracking = randomBytes(24).toString('base64url')
      const total = fee + lines.reduce((sum, line) => sum + line.price * line.quantity, 0)
      await this.db.prepare("INSERT INTO orders VALUES(?,?,?,?,?,?,'pending','unpaid','unassigned','',?,?,?,1,?)")
        .run(id, tracking, name, phone, address, area, fee, total, JSON.stringify(lines), now())
      await this.record({ id: 'guest', role: 'sales', source: 'web' }, 'order', id, 'checkout')
      return { id, tracking }
    }))
  }
  async tracking(token: string) {
    if (!/^[A-Za-z0-9_-]{32}$/.test(token)) return undefined
    return await this.db.prepare('SELECT id,status,payment,shipment,waybill,created_at FROM orders WHERE tracking=?').get(token)
  }
  async orders(actor: Actor, query = ''): Promise<Order[]> {
    this.require(actor, ['owner', 'sales', 'shipping', 'support'])
    return (await this.db.prepare('SELECT * FROM orders WHERE instr(upper(id),upper(?)) > 0 ORDER BY created_at DESC LIMIT 100').all(query) as (Omit<Order, 'lines'> & { data: string })[])
      .map(({ data, ...row }) => ({ ...row, total: Number(row.total), lines: JSON.parse(data), tracking: '' }))
  }
  async updateOrder(actor: Actor, id: string, rev: number, input: Record<string, unknown>) {
    this.require(actor, ['owner', 'sales', 'shipping'])
    const state = text(input.status, 30)
    const waybill = text(input.waybill, 100)
    const note = text(input.note, 1200)
    return this.db.transaction(async () => {
      const row = await this.db.prepare('SELECT * FROM orders WHERE id=?').get(id)
      if (!row) throw new StoreError('Đơn hàng không tồn tại.', 404)
      if (row.rev !== rev) throw new StoreError('Đơn hàng vừa được cập nhật.', 409)
      const old = String(row.status)
      if (state && state !== old) {
        if (!transitions[old].includes(state)) throw new StoreError('Không thể chuyển sang trạng thái này.')
        if (actor.role === 'shipping' && !['packing', 'handed_off', 'delivered'].includes(state)) throw new StoreError('Vai trò kho không có quyền thực hiện thay đổi này.', 403)
        if (['cancelled', 'returned'].includes(state) && input.confirm !== true) throw new StoreError('Cần xác nhận việc hoàn tồn.')
        if (['cancelled', 'returned'].includes(state)) {
          for (const line of JSON.parse(String(row.data)) as OrderLine[]) {
            await this.db.prepare('UPDATE inventory SET stock=stock+? WHERE id=?').run(line.quantity, line.id)
          }
        }
      }
      const next = state || old
      const payment = text(input.payment, 30) || String(row.payment)
      const paymentTransitions: Record<string, string[]> = { unpaid: ['collected'], collected: ['reconciled', 'refunded'], reconciled: ['refunded'], refunded: [] }
      if (payment !== row.payment && (!paymentTransitions[String(row.payment)]?.includes(payment) || actor.role === 'shipping')) throw new StoreError('Trạng thái thu tiền không hợp lệ.')
      const shipment = next === 'delivered' ? 'delivered' : next === 'handed_off' ? 'in_transit' : ['cancelled', 'returned'].includes(next) ? next : waybill || row.waybill ? 'prepared' : 'unassigned'
      await this.db.prepare('UPDATE orders SET status=?,payment=?,shipment=?,waybill=?,rev=rev+1 WHERE id=?').run(next, payment, shipment, waybill || String(row.waybill), id)
      await this.record(actor, 'order', id, 'update', [`${old} → ${next}`, note].filter(Boolean).join(' · '))
    })
  }
  async contact(input: Record<string, unknown>, onCreated?: (notice: { id: string; name: string; phone: string; message: string; kind: 'wholesale' | 'support' }) => void) {
    const name = text(input.name, 120), phone = text(input.phone, 30)
    const kind = input.kind === 'wholesale' ? 'wholesale' : 'support'
    // A wholesale lead needs only a valid name and phone; optional details may be added later.
    const message = text(input.message, 2000) || (kind === 'wholesale' ? 'Khách muốn được liên hệ báo giá, chưa chọn sản phẩm hoặc ghi chú.' : '')
    if (!name || !/^[+\d ()-]{8,24}$/.test(phone) || !message) throw new StoreError('Hãy kiểm tra tên, số điện thoại và nội dung.')
    const birthday = kind === 'wholesale' ? birthDate(input.birthDate) : null
    const fields = [name, phone, message, kind]
    if (birthday) fields.push(birthday)
    let created = false
    const result = await this.db.transaction(async () => await this.replay('contact', text(input.key, 100), digest(JSON.stringify(fields)), async () => {
      const id = randomUUID()
      await this.db.prepare('INSERT INTO contacts(id,kind,name,phone,message,created_at,birth_date) VALUES(?,?,?,?,?,?,?)')
        .run(id, kind, name, phone, message, now(), birthday)
      await this.record({ id: 'guest', role: 'support', source: 'web' }, 'contact', id, 'create')
      created = true
      return { id }
    }))
    if (created) onCreated?.({ id: result.id, name, phone, message, kind })
    return result
  }
  async contacts(actor: Actor): Promise<Contact[]> {
    this.require(actor, ['owner', 'support', 'sales'])
    return await this.db.prepare(`SELECT * FROM contacts WHERE (? = 0 OR kind = 'wholesale')
      ORDER BY created_at DESC, id DESC LIMIT 100`).all(Number(actor.role === 'sales')) as Contact[]
  }
  async upcomingBirthdays(actor: Actor, today = todayInVietnam()) {
    this.require(actor, ['owner', 'sales', 'support'])
    const rows = await this.db.prepare(`SELECT name, phone, birth_date FROM contacts
      WHERE kind = 'wholesale' AND birth_date IS NOT NULL ORDER BY created_at DESC, id DESC`)
      .all() as { name: string; phone: string; birth_date: string }[]
    const customers = new Map<string, typeof rows[number]>()
    for (const row of rows) {
      const phone = customerPhone(row.phone)
      if (!customers.has(phone)) customers.set(phone, row)
    }
    return [...customers.values()]
      .map(row => ({ ...row, ...nextBirthday(row.birth_date, today) }))
      .filter(row => row.days >= 0 && row.days <= birthdayWindow)
      .sort((a, b) => a.days - b.days || a.name.localeCompare(b.name, 'vi'))
  }
  async contactById(actor: Actor, id: string): Promise<Contact> {
    this.require(actor, ['owner', 'support', 'sales'])
    const row = await this.db.prepare(`SELECT * FROM contacts WHERE id = ? AND (? = 0 OR kind = 'wholesale')`)
      .get(id, Number(actor.role === 'sales')) as Contact | undefined
    if (!row) throw new StoreError('Không tìm thấy yêu cầu.', 404)
    return row
  }
  async relatedOrders(actor: Actor, contact: Contact) {
    this.require(actor, ['owner', 'support', 'sales'])
    if (actor.role === 'sales' && contact.kind !== 'wholesale') return []
    return (await this.orders(actor)).filter(order => customerPhone(order.phone) === customerPhone(contact.phone))
      .map(({ id, status }) => ({ id, status }))
  }
  async recentCustomers(actor: Actor, search: string) {
    this.require(actor, ['owner', 'sales', 'support'])
    const customers = new Map<string, { name: string; phone: string; orders: { id: string; status: string }[] }>()
    const query = normalize(search.trim())
    for (const order of await this.orders(actor)) {
      const phone = customerPhone(order.phone)
      const customer = customers.get(phone) ?? { name: order.name, phone: order.phone, orders: [] }
      customer.orders.push({ id: order.id, status: order.status })
      customers.set(phone, customer)
    }
    return [...customers.values()].filter(customer => !query || normalize(customer.name + ' ' + customer.phone + ' ' + customerPhone(customer.phone)).includes(query))
  }
  async updateContact(actor: Actor, id: string, rev: number, input: Record<string, unknown>) {
    this.require(actor, ['owner', 'support', 'sales'])
    const status = text(input.status, 20), assigned = text(input.assigned, 120)
    if (!['open', 'working', 'closed'].includes(status)) throw new StoreError('Trạng thái yêu cầu không hợp lệ.')
    await this.db.transaction(async () => {
      const row = await this.db.prepare('SELECT kind,rev FROM contacts WHERE id=?').get(id)
      if (!row || (actor.role === 'sales' && row.kind !== 'wholesale')) throw new StoreError('Không tìm thấy yêu cầu.', 404)
      if (row.rev !== rev) throw new StoreError('Yêu cầu vừa được cập nhật.', 409)
      await this.db.prepare('UPDATE contacts SET status=?,assigned=?,tags=?,notes=?,rev=rev+1 WHERE id=?')
        .run(status, assigned, text(input.tags, 200), text(input.notes, 2000), id)
      await this.record(actor, 'contact', id, 'update', status)
    })
  }
  async audit(actor: Actor, item?: string) {
    if (item) {
      this.require(actor, ['owner', 'sales', 'shipping', 'support'])
      if (!await this.db.prepare('SELECT id FROM orders WHERE id=?').get(item)) return []
      return await this.db.prepare("SELECT * FROM audit WHERE item=? AND kind='order' ORDER BY seq DESC LIMIT 100").all(item)
    }
    this.require(actor, ['owner'])
    return await this.db.prepare('SELECT * FROM audit ORDER BY seq DESC LIMIT 200').all()
  }
  async auditMcp(actor: Actor, tool: string, result: 'ok' | 'error') {
    await this.record(actor, 'mcp', tool, result)
  }
  private require(actor: Actor, allowed: Role[]) {
    if (!allowed.includes(actor.role)) throw new StoreError('Bạn không có quyền thao tác.', 403)
  }
  async role(id: string): Promise<Role | undefined> {
    if (id === process.env.PK665_OWNER_ID || (id === 'local-owner' && process.env.PK665_DEMO === '1')) return 'owner'
    return (await this.db.prepare('SELECT role FROM users WHERE id=?').get(id))?.role as Role | undefined
  }
  async setRole(actor: Actor, id: string, role: Role | '') {
    this.require(actor, ['owner'])
    if (actor.source !== 'web' || !/^[0-9a-z-]{4,100}$/i.test(id) || id === process.env.PK665_OWNER_ID || id === 'local-owner' || role === 'owner' || (role && !roles.includes(role))) throw new StoreError('Tài khoản hoặc vai trò không hợp lệ.')
    await this.db.transaction(async () => {
      if (role) await this.db.prepare('INSERT INTO users VALUES(?,?) ON CONFLICT(id) DO UPDATE SET role=excluded.role').run(id, role)
      else await this.db.prepare('DELETE FROM users WHERE id=?').run(id)
      await this.db.prepare('DELETE FROM sessions WHERE actor=?').run(id)
      await this.record(actor, 'user', id, 'role', role)
    })
  }
  async users(actor: Actor) {
    this.require(actor, ['owner'])
    return await this.db.prepare('SELECT * FROM users ORDER BY id').all()
  }
  async session(id: string) {
    if (!await this.role(id)) throw new StoreError('Tài khoản chưa được cấp quyền.', 403)
    const token = randomBytes(32).toString('base64url')
    await this.db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(token), id, Date.now() + 8 * 3600_000)
    return token
  }
  async actor(token: string): Promise<Actor | null> {
    const row = await this.db.prepare('SELECT actor FROM sessions WHERE hash=? AND expiry>?').get(digest(token), Date.now())
    const id = String(row?.actor ?? '')
    const role = await this.role(id)
    return role ? { id, role, source: 'web' } : null
  }
  async logout(token: string) { await this.db.prepare('DELETE FROM sessions WHERE hash=?').run(digest(token)) }
  async revoke(actor: Actor, hash: string) {
    this.require(actor, ['owner'])
    if (actor.source !== 'web' || !/^[a-f0-9]{64}$/.test(hash)) throw new StoreError('Mã kết nối không hợp lệ.')
    await this.db.prepare('INSERT INTO revoked VALUES(?,?,?) ON CONFLICT DO NOTHING').run(hash, actor.id, now())
    await this.record(actor, 'oauth', hash.slice(0, 12), 'revoke')
  }
  async revoked(hash: string) { return Boolean(await this.db.prepare('SELECT 1 FROM revoked WHERE hash=?').get(hash)) }
  async connection(actor: Actor, hash: string, client: string) {
    await this.db.prepare(`INSERT INTO audit(kind,item,action,actor,source,detail,time)
      SELECT 'oauth',?,'connect',?,?,?,? WHERE NOT EXISTS
      (SELECT 1 FROM audit WHERE kind='oauth' AND item=? AND action='connect')`)
      .run(hash, actor.id, actor.source, client, now(), hash)
  }
  async connections(actor: Actor) {
    this.require(actor, ['owner'])
    return await this.db.prepare(`SELECT a.item,a.actor,a.detail,a.time,CASE WHEN r.hash IS NULL THEN 0 ELSE 1 END revoked
      FROM audit a LEFT JOIN revoked r ON a.item=r.hash
      WHERE a.kind='oauth' AND a.action='connect' ORDER BY a.seq DESC LIMIT 200`).all() as {
      item: string; actor: string; detail: string; time: string; revoked: number
    }[]
  }
}
const databaseUrl = () => process.env.PK665_DATABASE_URL || (process.env.PK665_USE_VERCEL_DATABASE === '1' ? process.env.POSTGRES_URL : undefined)
export const isReadOnlyPreview = () => process.env.VERCEL === '1' && process.env.VERCEL_ENV === 'preview' && !databaseUrl()

let instance: Promise<Store> | undefined
export function store(legacy: Legacy[] = []) {
  instance ??= openStore(legacy).catch(error => {
    instance = undefined
    throw error
  })
  return instance
}
async function openStore(legacy: Legacy[]) {
  const url = databaseUrl()
  if (url) return new Store(new PostgresStoreDatabase(url))
  if (isReadOnlyPreview()) {
    const preview = new Store(':memory:')
    await preview.seed(legacy, false)
    return preview
  }
  if (process.env.VERCEL || process.env.PK665_ENV === 'production') throw new StoreError('Cần cấu hình kho dữ liệu dùng chung trước khi phát hành.', 503)
  const demo = process.env.PK665_DEMO === '1'
  const local = new Store(resolve(process.env.PK665_DB || (demo ? 'var/demo.sqlite' : 'var/store.sqlite')))
  if (demo) await local.seed(legacy, true)
  return local
}
