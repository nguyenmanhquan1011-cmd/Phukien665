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

async function published(store: Store, data = values) {
  const row = await store.save(owner, 'product', data)
  await store.review(owner, row.id, row.version, 'submit')
  await store.review(owner, row.id, row.version, 'approve')
  return await store.review(owner, row.id, row.version, 'publish')
}
const status = (code: number) => (error: unknown) => error instanceof StoreError && error.status === code

test('MCP can draft and submit but only web owner can approve and publish exact version', async () => {
  const store = new Store(':memory:')
  const product = await store.save(mcp, 'product', values)
  const social = await store.save(mcp, 'social', { title: 'Bài thử', slug: 'bai-thu', target: 'zalo' })
  assert.equal((await store.products()).length, 0)
  await store.review(mcp, product.id, 1, 'submit')
  await store.review(mcp, social.id, 1, 'submit')
  await assert.rejects(() => store.review(mcp, product.id, 1, 'approve'), status(403))
  await assert.rejects(() => store.review(editor, social.id, 1, 'approve'), status(403))
  await store.review(owner, product.id, 1, 'approve')
  await assert.rejects(() => store.review(mcp, product.id, 1, 'publish'), status(403))
  await store.review(owner, product.id, 1, 'publish')
  await store.review(owner, social.id, 1, 'changes', 'Sửa theo kênh đã chọn')
  const revised = await store.save(mcp, 'social', { ...social, target: 'facebook' }, social.id, 1)
  await assert.rejects(() => store.review(owner, revised.id, 1, 'approve'), status(409))
  await store.review(mcp, revised.id, 2, 'submit')
  await store.review(owner, revised.id, 2, 'approve')
  assert.equal((await store.review(owner, revised.id, 2, 'publish')).status, 'approved')
  assert.equal((await store.publicItems('social')).length, 0)
  await assert.rejects(() => store.manualSocial(mcp, revised.id, 2), status(403))
  assert.equal((await store.manualSocial(owner, revised.id, 2)).status, 'published')
  assert.equal((await store.manualSocial(owner, revised.id, 2)).status, 'published')
  assert.equal((await store.audit(owner)).filter(row => row.action === 'confirm-manual').length, 1)
})

test('approved scheduled edit is superseded and previous version stays public', async () => {
  const store = new Store(':memory:')
  const row = await published(store)
  const due = { ...values, title: 'Phiên bản 2', scheduledAt: '2024-01-01T00:00:00.000Z' }
  await store.save(owner, 'product', due, row.id, 1)
  await store.review(owner, row.id, 2, 'submit')
  await store.review(owner, row.id, 2, 'approve')
  await store.save(owner, 'product', { ...due, title: 'Phiên bản 3', slug: 'phien-ban-moi' }, row.id, 2)
  assert.deepEqual(await store.runDue(), [])
  assert.equal((await store.products())[0].title, values.title)
  await assert.rejects(() => store.review(owner, row.id, 2, 'publish'), status(409))
  await store.review(owner, row.id, 3, 'submit')
  await store.review(owner, row.id, 3, 'approve')
  assert.equal((await store.runDue())[0].status, 'published')
  assert.equal((await store.products())[0].title, 'Phiên bản 3')
  assert.equal(await store.redirectFor('product', values.slug), 'phien-ban-moi')
  assert.deepEqual(await store.runDue(), [])
})

test('checkout reserves the final unit, retries once, and order revision guards cancellation', async () => {
  const store = new Store(':memory:')
  const row = await published(store)
  await store.stock(owner, row.id, 0, 1)
  const oldFees = await store.areas()
  const fees = await store.save(mcp, 'shipping', { title: 'Phí giao hàng', body: JSON.stringify({ 'Khu thử': 25000 }) })
  assert.deepEqual(await store.areas(), oldFees)
  await store.review(mcp, fees.id, 1, 'submit')
  await assert.rejects(() => store.review(mcp, fees.id, 1, 'approve'), status(403))
  await store.review(owner, fees.id, 1, 'approve')
  assert.deepEqual(await store.areas(), oldFees)
  await store.review(owner, fees.id, 1, 'publish')
  const [area, fee] = Object.entries(await store.areas())[0]
  const request = { name: 'Khách thử', phone: '0900000000', address: 'Địa chỉ thử', area, fee, key: randomUUID(), lines: [{ id: row.id, price: values.price, quantity: 1 }] }
  const order = await store.checkout(request)
  assert.deepEqual(await store.checkout(request), order)
  await assert.rejects(() => store.checkout({ ...request, key: randomUUID() }), status(409))
  await assert.rejects(() => store.checkout({ ...request, name: 'Tên khác' }), status(409))
  assert.equal((await store.tracking(order.tracking))?.id, order.id)
  assert.equal(Object.hasOwn((await store.tracking(order.tracking))!, 'phone'), false)
  await store.updateOrder(owner, order.id, 1, { status: 'confirmed' })
  await assert.rejects(() => store.updateOrder(owner, order.id, 1, { status: 'cancelled', confirm: true }), status(409))
  await assert.rejects(() => store.updateOrder(owner, order.id, 2, { status: 'cancelled' }), status(400))
  await store.updateOrder(owner, order.id, 2, { status: 'cancelled', confirm: true })
  assert.equal((await store.products())[0].stock, 1)
  assert.deepEqual((await store.orders(owner))[0].lines[0], { id: row.id, sku: values.sku, name: values.title, price: values.price, quantity: 1 })
})

test('contact retries do not duplicate and sales is restricted to wholesale', async () => {
  const store = new Store(':memory:')
  const request = { name: 'Khách thử', phone: '0900000000', message: 'Cần tìm cáp', key: randomUUID() }
  assert.deepEqual(await store.contact(request), await store.contact(request))
  assert.equal((await store.contacts(owner)).length, 1)
  const sales: Actor = { id: 'sales-test', role: 'sales', source: 'web' }
  assert.equal((await store.contacts(sales)).length, 0)
  const result = await store.contact({ ...request, kind: 'wholesale', key: randomUUID() })
  await store.updateContact(sales, result.id, 1, { status: 'working', assigned: sales.id })
  assert.equal((await store.contacts(sales))[0].assigned, sales.id)
  await assert.rejects(() => store.updateContact(sales, result.id, 1, { status: 'closed' }), status(409))
})

test('only wholesale contacts can save an optional, valid birth date', async () => {
  const store = new Store(':memory:')
  const request = { kind: 'wholesale', name: 'Khách thử', phone: '0900000000', message: 'Cần báo giá', key: randomUUID() }
  const { id } = await store.contact({ ...request, birthDate: '2000-02-29' })
  assert.equal((await store.contactById(owner, id)).birth_date, '2000-02-29')
  await assert.rejects(() => store.contact({ ...request, birthDate: '2000-02-28' }), status(409))
  for (const birthDate of ['2001-02-29', '2999-01-01', '01/03/2000']) {
    await assert.rejects(() => store.contact({ ...request, birthDate }), status(400))
  }
  const support = await store.contact({ ...request, kind: 'support', key: randomUUID(), birthDate: '2000-02-29' })
  assert.equal((await store.contactById(owner, support.id)).birth_date, null)
})

test('upcoming birthdays use the latest registered date per phone and include the next 30 days', async () => {
  const store = new Store(':memory:')
  const register = (phone: string, birthDate: string) => store.contact({
    name: 'Khách thử', phone, birthDate, kind: 'wholesale', message: 'Báo giá', key: randomUUID(),
  })
  await register('0900000001', '1990-01-25')
  await register('0900000002', '1991-12-26')
  await register('0900000003', '1992-12-27')
  await register('0900000004', '2000-02-29')
  await register('0900000005', '')
  await register('+84 900 000 002', '1991-12-26')
  const birthdays = await store.upcomingBirthdays(owner, '2026-12-26')
  assert.deepEqual(birthdays.map(row => [row.date, row.days]), [
    ['2026-12-26', 0], ['2026-12-27', 1], ['2027-01-25', 30],
  ])
  assert.equal((await store.upcomingBirthdays(owner, '2026-12-25')).length, 2)
  assert.equal((await store.upcomingBirthdays(owner, '2027-02-28'))[0].date, '2027-02-28')
  assert.equal((await store.upcomingBirthdays(owner, '2028-02-28'))[0].date, '2028-02-29')
  await assert.rejects(() => store.upcomingBirthdays(editor), status(403))
})

test('CSV preview catches duplicate SKU and invalid stock; repeat imports keep the draft', async () => {
  const store = new Store(':memory:')
  assert.deepEqual(parseCsv('sku,title\r\n1,"a,b"\r\n2,"c""d"'), [['sku', 'title'], ['1', 'a,b'], ['2', 'c"d']])
  const broken = 'sku,title,category,stock\nAC1,A,Cáp,-2\nAC1,B,Củ sạc,2'
  const preview = await importCsv(store, owner, broken, true)
  assert.match(preview[0].error, /Tồn/)
  assert.match(preview[1].error, /lặp/)
  assert.equal((await store.drafts(owner)).length, 0)
  const valid = 'sku,title,category,price\nAC1,A,Cáp,30000'
  assert.equal((await importCsv(store, owner, valid, true))[0].status, 'saved')
  assert.equal((await importCsv(store, owner, valid, true))[0].status, 'unchanged')
  assert.equal((await store.drafts(owner))[0].version, 1)
})

test('web role revocation invalidates issued sessions immediately', async () => {
  const store = new Store(':memory:')
  await store.setRole(owner, 'worker-1', 'editor')
  const token = await store.session('worker-1')
  assert.equal((await store.actor(token))?.role, 'editor')
  await store.setRole(owner, 'worker-1', '')
  assert.equal(await store.actor(token), null)
})

test('variants share a group while each SKU keeps its own price and stock', async () => {
  const store = new Store(':memory:')
  const first = await published(store, { ...values, family: 'sac', variant: 'Cam' } as typeof values)
  const second = await published(store, { ...values, sku: 'AC-TEST-2', slug: 'den', family: 'sac', variant: 'Đen', price: 120000 } as typeof values)
  await store.stock(owner, first.id, 0, 7)
  assert.deepEqual((await store.products()).map(item => [item.family, item.variant, item.stock, item.price]), [
    ['sac', 'Cam', 7, 99000], ['sac', 'Đen', 0, 120000],
  ])
  await store.save(owner, 'product', { ...second, archived: true }, second.id, 1)
  await store.review(owner, second.id, 2, 'submit')
  await store.review(owner, second.id, 2, 'approve')
  assert.equal((await store.products()).length, 2)
  await store.review(owner, second.id, 2, 'publish')
  assert.equal((await store.products()).length, 1)
  assert.equal((await store.products(true)).length, 2)
})

test('uploaded draft images first become public when their exact version is published', async () => {
  const store = new Store(':memory:')
  const image = await store.upload(editor, 'article', 'image/png', new Uint8Array([1, 2, 3]))
  const id = image.split('/').at(-1)!
  const row = await store.save(editor, 'article', { title: 'Bài có ảnh', image })
  assert.equal(await store.media(id, null), undefined)
  assert.equal(await store.media(id, { ...editor, role: 'shipping' }), undefined)
  assert.equal((await store.media(id, editor))?.mime, 'image/png')
  await store.review(editor, row.id, 1, 'submit')
  await store.review(owner, row.id, 1, 'approve')
  assert.equal(await store.media(id, null), undefined)
  await store.review(owner, row.id, 1, 'publish')
  assert.equal((await store.media(id, null))?.published, true)
})

test('the desktop and mobile banner images publish together for the approved home version', async () => {
  const store = new Store(':memory:')
  const upload = () => store.upload(editor, 'banner', 'image/jpeg', new Uint8Array([1, 2, 3]))
  const image = await upload()
  const mobileImage = await upload()
  const row = await store.save(editor, 'banner', { title: 'Banner', slug: 'trang-chu', image, mobileImage })
  await store.review(editor, row.id, 1, 'submit')
  await store.review(owner, row.id, 1, 'approve')
  assert.equal(await store.includesAsset(image), false)
  assert.equal(await store.includesAsset(mobileImage), false)
  await store.review(owner, row.id, 1, 'publish')
  assert.equal(await store.includesAsset(image), true)
  assert.equal(await store.includesAsset(mobileImage), true)
  const replacement = await upload()
  await store.save(editor, 'banner', { ...row, mobileImage: replacement }, row.id, 1)
  assert.equal(await store.includesAsset(replacement), false)
  assert.equal(await store.includesAsset(mobileImage), true)
})

test('bulk review publishes only selected pending versions and rolls back conflicts', async () => {
  const store = new Store(':memory:')
  const submit = async (sku: string, slug: string) => {
    const row = await store.save({ ...mcp, id: 'salaman-2026-12-26' }, 'product', { ...values, sku, slug })
    await store.review({ ...mcp, id: 'salaman-2026-12-26' }, row.id, row.version, 'submit')
    return { id: row.id, version: row.version }
  }
  const first = await submit('A-1', 'first')
  const second = await submit('A-2', 'second')
  const conflict = await submit('SLM-PD60-01', 'sk-60w')
  const duplicate = await submit('A-3', 'first')
  await assert.rejects(store.publishPendingProducts(mcp, [first]), status(403))
  await assert.rejects(store.publishPendingProducts(editor, [first]), status(403))
  await assert.rejects(store.publishPendingProducts(owner, [first, first]), status(400))
  await assert.rejects(store.publishPendingProducts(owner, [first, { ...second, version: 2 }]), status(409))
  await assert.rejects(store.publishPendingProducts(owner, [first, conflict]), status(409))
  await assert.rejects(store.publishPendingProducts(owner, [first, duplicate]), status(409))
  assert.equal((await store.products()).length, 0)
  assert.equal((await store.drafts(owner)).filter(row => row.status === 'pending').length, 4)
  assert.deepEqual(await store.publishPendingProducts(owner, [first, second]), { count: 2 })
  assert.equal((await store.products()).length, 2)
  assert.equal((await store.drafts(owner)).find(row => row.id === conflict.id)?.status, 'pending')
  const audit = await store.audit(owner)
  for (const product of [first, second]) {
    const actions = audit.filter(row => row.item === product.id && row.actor === owner.id)
    assert.deepEqual(actions.map(row => row.action).sort(), ['approve', 'publish'])
    assert.ok(actions.every(row => row.source === 'web' && row.detail === '1'))
  }
  await assert.rejects(store.publishPendingProducts(owner, [first]), status(409))
})
