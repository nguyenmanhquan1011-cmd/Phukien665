import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import test from 'node:test'
import { seoPluginActor, seoPluginRequest } from '../lib/seo-plugin.ts'
import { digest, Store, StoreError } from '../lib/store.ts'
import type { Actor } from '../lib/model.ts'

const actor: Actor = { id: 'seo-content-plugin', role: 'editor', source: 'mcp' }
const owner: Actor = { id: 'owner-test', role: 'owner', source: 'web' }
const forbidden = (error: unknown) => error instanceof StoreError && error.status >= 400 && error.status < 500

test('SEO plugin token is scoped, rejects duplicates and cannot approve or publish', async () => {
  process.env.PK665_ORIGIN = 'https://example.com'
  const token = randomBytes(32).toString('hex')
  process.env.PK665_SEO_PLUGIN_TOKEN_HASH = digest(token)
  const auth = (value: string) => new Request('https://example.com/api/seo-plugin', { headers: { Authorization: `Bearer ${value}` } })
  assert.deepEqual(seoPluginActor(auth(token)), actor)
  assert.throws(() => seoPluginActor(auth('x'.repeat(64))), forbidden)
  delete process.env.PK665_SEO_PLUGIN_TOKEN_HASH

  const store = new Store(':memory:')
  const bytes = Buffer.from('RIFF0000WEBPtest')
  const cover = await store.upload(actor, 'article', 'image/webp', bytes)
  const inline = await store.upload(actor, 'article', 'image/webp', bytes)
  const content = {
    title: 'So sánh sạc dự phòng', slug: 'so-sanh-sac-du-phong', summary: 'So sánh theo nhu cầu.',
    seoTitle: 'So sánh pin dự phòng', seoDescription: 'Hướng dẫn chọn theo nhu cầu.', image: cover, imageAlt: 'Hai mẫu pin dự phòng',
    body: `## Nhu cầu\n\n[Danh mục](/san-pham)\n\n## Chọn dung lượng\n\n![Pin dự phòng](<${inline}>)\n\n[Nguồn](https://usb.org/usb-charger-pd)`,
  }
  const input = { action: 'save', planId: 'PK665-002', slug: content.slug, content }
  const saved = await seoPluginRequest(actor, input, store) as { id: string; version: number; status: string }
  assert.equal(saved.status, 'draft')
  assert.equal(saved.version, 1)
  assert.equal(await store.includesAsset(inline), false)
  await assert.rejects(() => seoPluginRequest(actor, input, store), forbidden)
  await assert.rejects(() => seoPluginRequest(actor, { ...input, planId: 'PK665-003', id: saved.id, version: 1 }, store), forbidden)
  await assert.rejects(() => seoPluginRequest(actor, { action: 'publish', planId: 'PK665-002', id: saved.id, version: 1 }, store), forbidden)
  const edited = await store.save(owner, 'article', content, saved.id, 1)
  assert.equal(edited.planId, 'PK665-002')
  assert.equal((await seoPluginRequest(actor, { action: 'submit', planId: 'PK665-002', id: saved.id, version: 2 }, store) as { status: string }).status, 'pending')
  assert.equal((await store.publicItems('article')).length, 0)
  await store.review(owner, saved.id, 2, 'approve')
  await store.review(owner, saved.id, 2, 'publish')
  assert.equal(await store.includesAsset(inline), true)
})
