import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import { Store, StoreError } from '../lib/store.ts'
import { importCsv, parseCsv } from '../lib/csv.ts'
import type { Actor } from '../lib/model.ts'

const owner: Actor = { id: 'owner-test', role: 'owner', source: 'web' }
const mcp: Actor = { ...owner, source: 'mcp' }
const editor: Actor = { id: 'editor-test', role: 'editor', source: 'web' }
const values = { title: 'Bộ sạc thử', sku: 'AC-TEST', category: 'Củ sạc', slug: 'bo-sac-thu', price: 99000 }

function published(store: Store, data = values) {
  const row = store.save(owner, 'product', data)
  store.review(owner, row.id, row.version, 'submit')
  store.review(owner, row.id, row.version, 'approve')
  return store.review(owner, row.id, row.version, 'publish')
}
const status = (code: number) => (error: unknown) => error instanceof StoreError && error.status === code

test('MCP can draft and submit but only web owner can approve and publish exact version', () => {
  const store = new Store(':memory:')
  const product = store.save(mcp, 'product', values)
  const social = store.save(mcp, 'social', { title: 'Bài thử', slug: 'bai-thu', target: 'zalo' })
  assert.equal(store.products().length, 0)
  store.review(mcp, product.id, 1, 'submit')
  store.review(mcp, social.id, 1, 'submit')
  assert.throws(() => store.review(mcp, product.id, 1, 'approve'), status(403))
  assert.throws(() => store.review(editor, social.id, 1, 'approve'), status(403))
  store.review(owner, product.id, 1, 'approve')
  assert.throws(() => store.review(mcp, product.id, 1, 'publish'), status(403))
  store.review(owner, product.id, 1, 'publish')
  store.review(owner, social.id, 1, 'changes', 'Sửa theo kênh đã chọn')
  const revised = store.save(mcp, 'social', { ...social, target: 'facebook' }, social.id, 1)
  assert.throws(() => store.review(owner, revised.id, 1, 'approve'), status(409))
  store.review(mcp, revised.id, 2, 'submit')
  store.review(owner, revised.id, 2, 'approve')
  assert.equal(store.review(owner, revised.id, 2, 'publish').status, 'approved')
  assert.equal(store.publicItems('social').length, 0)
  assert.throws(() => store.manualSocial(mcp, revised.id, 2), status(403))
  assert.equal(store.manualSocial(owner, revised.id, 2).status, 'published')
  assert.equal(store.manualSocial(owner, revised.id, 2).status, 'published')
  assert.equal(store.audit(owner).filter(row => row.action === 'confirm-manual').length, 1)
})

test('approved scheduled edit is superseded and previous version stays public', () => {
  const store = new Store(':memory:')
  const row = published(store)
  const due = { ...values, title: 'Phiên bản 2', scheduledAt: '2024-01-01T00:00:00.000Z' }
  store.save(owner, 'product', due, row.id, 1)
  store.review(owner, row.id, 2, 'submit')
  store.review(owner, row.id, 2, 'approve')
  store.save(owner, 'product', { ...due, title: 'Phiên bản 3', slug: 'phien-ban-moi' }, row.id, 2)
  assert.deepEqual(store.runDue(), [])
  assert.equal(store.products()[0].title, values.title)
  assert.throws(() => store.review(owner, row.id, 2, 'publish'), status(409))
  store.review(owner, row.id, 3, 'submit')
  store.review(owner, row.id, 3, 'approve')
  assert.equal(store.runDue()[0].status, 'published')
  assert.equal(store.products()[0].title, 'Phiên bản 3')
  assert.equal(store.redirectFor('product', values.slug), 'phien-ban-moi')
  assert.deepEqual(store.runDue(), [])
})

test('checkout reserves the final unit, retries once, and order revision guards cancellation', () => {
  const store = new Store(':memory:')
  const row = published(store)
  store.stock(owner, row.id, 0, 1)
  const oldFees = store.areas()
  const fees = store.save(mcp, 'shipping', { title: 'Phí giao hàng', body: JSON.stringify({ 'Khu thử': 25000 }) })
  assert.deepEqual(store.areas(), oldFees)
  store.review(mcp, fees.id, 1, 'submit')
  assert.throws(() => store.review(mcp, fees.id, 1, 'approve'), status(403))
  store.review(owner, fees.id, 1, 'approve')
  assert.deepEqual(store.areas(), oldFees)
  store.review(owner, fees.id, 1, 'publish')
  const [area, fee] = Object.entries(store.areas())[0]
  const request = { name: 'Khách thử', phone: '0900000000', address: 'Địa chỉ thử', area, fee, key: randomUUID(), lines: [{ id: row.id, price: values.price, quantity: 1 }] }
  const order = store.checkout(request)
  assert.deepEqual(store.checkout(request), order)
  assert.throws(() => store.checkout({ ...request, key: randomUUID() }), status(409))
  assert.throws(() => store.checkout({ ...request, name: 'Tên khác' }), status(409))
  assert.equal(store.tracking(order.tracking)?.id, order.id)
  assert.equal(Object.hasOwn(store.tracking(order.tracking)!, 'phone'), false)
  store.updateOrder(owner, order.id, 1, { status: 'confirmed' })
  assert.throws(() => store.updateOrder(owner, order.id, 1, { status: 'cancelled', confirm: true }), status(409))
  assert.throws(() => store.updateOrder(owner, order.id, 2, { status: 'cancelled' }), status(400))
  store.updateOrder(owner, order.id, 2, { status: 'cancelled', confirm: true })
  assert.equal(store.products()[0].stock, 1)
  assert.deepEqual(store.orders(owner)[0].lines[0], { id: row.id, sku: values.sku, name: values.title, price: values.price, quantity: 1 })
})

test('contact retries do not duplicate and sales is restricted to wholesale', () => {
  const store = new Store(':memory:')
  const request = { name: 'Khách thử', phone: '0900000000', message: 'Cần tìm cáp', key: randomUUID() }
  assert.deepEqual(store.contact(request), store.contact(request))
  assert.equal(store.contacts(owner).length, 1)
  const sales: Actor = { id: 'sales-test', role: 'sales', source: 'web' }
  assert.equal(store.contacts(sales).length, 0)
  const result = store.contact({ ...request, kind: 'wholesale', key: randomUUID() })
  store.updateContact(sales, result.id, 1, { status: 'working', assigned: sales.id })
  assert.equal(store.contacts(sales)[0].assigned, sales.id)
  assert.throws(() => store.updateContact(sales, result.id, 1, { status: 'closed' }), status(409))
})

test('CSV preview catches duplicate SKU and invalid stock; repeat imports keep the draft', () => {
  const store = new Store(':memory:')
  assert.deepEqual(parseCsv('sku,title\r\n1,"a,b"\r\n2,"c""d"'), [['sku', 'title'], ['1', 'a,b'], ['2', 'c"d']])
  const broken = 'sku,title,category,stock\nAC1,A,Cáp,-2\nAC1,B,Củ sạc,2'
  const preview = importCsv(store, owner, broken, true)
  assert.match(preview[0].error, /Tồn/)
  assert.match(preview[1].error, /lặp/)
  assert.equal(store.drafts(owner).length, 0)
  const valid = 'sku,title,category,price\nAC1,A,Cáp,30000'
  assert.equal(importCsv(store, owner, valid, true)[0].status, 'saved')
  assert.equal(importCsv(store, owner, valid, true)[0].status, 'unchanged')
  assert.equal(store.drafts(owner)[0].version, 1)
})

test('web role revocation invalidates issued sessions immediately', () => {
  const store = new Store(':memory:')
  store.setRole(owner, 'worker-1', 'editor')
  const token = store.session('worker-1')
  assert.equal(store.actor(token)?.role, 'editor')
  store.setRole(owner, 'worker-1', '')
  assert.equal(store.actor(token), null)
})

test('variants share a group while each SKU keeps its own price and stock', () => {
  const store = new Store(':memory:')
  const first = published(store, { ...values, family: 'sac', variant: 'Cam' } as typeof values)
  const second = published(store, { ...values, sku: 'AC-TEST-2', slug: 'den', family: 'sac', variant: 'Đen', price: 120000 } as typeof values)
  store.stock(owner, first.id, 0, 7)
  assert.deepEqual(store.products().map(item => [item.family, item.variant, item.stock, item.price]), [
    ['sac', 'Cam', 7, 99000], ['sac', 'Đen', 0, 120000],
  ])
  store.save(owner, 'product', { ...second, archived: true }, second.id, 1)
  store.review(owner, second.id, 2, 'submit')
  store.review(owner, second.id, 2, 'approve')
  assert.equal(store.products().length, 2)
  store.review(owner, second.id, 2, 'publish')
  assert.equal(store.products().length, 1)
  assert.equal(store.products(true).length, 2)
})

test('uploaded draft images first become public when their exact version is published', () => {
  const store = new Store(':memory:')
  const image = store.upload(editor, 'article', 'image/png', new Uint8Array([1, 2, 3]))
  const id = image.split('/').at(-1)!
  const row = store.save(editor, 'article', { title: 'Bài có ảnh', image })
  assert.equal(store.media(id, null), undefined)
  assert.equal(store.media(id, { ...editor, role: 'shipping' }), undefined)
  assert.equal(store.media(id, editor)?.mime, 'image/png')
  store.review(editor, row.id, 1, 'submit')
  store.review(owner, row.id, 1, 'approve')
  assert.equal(store.media(id, null), undefined)
  store.review(owner, row.id, 1, 'publish')
  assert.equal(store.media(id, null)?.published, true)
})

test('the desktop and mobile banner images publish together for the approved home version', () => {
  const store = new Store(':memory:')
  const upload = () => store.upload(editor, 'banner', 'image/jpeg', new Uint8Array([1, 2, 3]))
  const image = upload()
  const mobileImage = upload()
  const row = store.save(editor, 'banner', { title: 'Banner', slug: 'trang-chu', image, mobileImage })
  store.review(editor, row.id, 1, 'submit')
  store.review(owner, row.id, 1, 'approve')
  assert.equal(store.includesAsset(image), false)
  assert.equal(store.includesAsset(mobileImage), false)
  store.review(owner, row.id, 1, 'publish')
  assert.equal(store.includesAsset(image), true)
  assert.equal(store.includesAsset(mobileImage), true)
  const replacement = upload()
  store.save(editor, 'banner', { ...row, mobileImage: replacement }, row.id, 1)
  assert.equal(store.includesAsset(replacement), false)
  assert.equal(store.includesAsset(mobileImage), true)
})
