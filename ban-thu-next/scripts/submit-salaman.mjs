import { readFile } from 'node:fs/promises'
import { store } from '../lib/store.ts'
import products from '../data/salaman-products.json' with { type: 'json' }

const origin = process.env.PK665_ORIGIN?.replace(/\/$/, '')
if (process.env.VERCEL_ENV !== 'production' || origin !== 'https://phukien665q10.ap.vn') {
  throw new Error('Chỉ nhập bản nháp trên phukien665q10.ap.vn')
}
if (products.length !== 55 || new Set(products.map(item => item.sku)).size !== 55) {
  throw new Error('Kiểm tra số lượng và mã hàng Salaman')
}
const actor = { id: 'salaman-2026-12-26', source: 'catalog-import', role: 'sales' }
const database = await store()
const drafts = new Map((await database.drafts(actor)).map(item => [item.sku, item]))
for (const item of products) {
  const file = await readFile(new URL('../public' + item.image, import.meta.url))
  if (file.toString('ascii', 8, 12) !== 'WEBP') throw new Error('Kiểm tra ảnh ' + item.image)
  const current = drafts.get(item.sku)
  if ((!current && !item.title) || current?.archived || (current && current.slug !== item.slug)) {
    throw new Error('Kiểm tra mã sản phẩm ' + item.sku)
  }
  if (current && current.status !== 'published' && current.actor !== actor.id) {
    throw new Error('Đã có phiên bản đang xử lý cho ' + item.sku)
  }
}
for (const item of products) {
  const current = drafts.get(item.sku)
  const matches = current && Object.entries(item).every(([field, value]) => current[field] === value)
  const draft = matches ? current : await database.save(actor, 'product', { ...current, ...item }, current?.id, current?.version)
  const pending = draft.status === 'draft' ? await database.review(actor, draft.id, draft.version, 'submit') : draft
  if (!['pending', 'approved', 'published'].includes(pending.status)) throw new Error('Kiểm tra ' + item.sku)
  console.log(item.sku, pending.status, '/admin/nhap/' + pending.id + '?v=' + pending.version)
}
console.log('Đã kiểm tra đủ 55 sản phẩm Salaman')
