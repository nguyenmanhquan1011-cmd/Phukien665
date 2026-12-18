import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { mcp } from '../lib/mcp.ts'
import { store } from '../lib/runtime.ts'
import { digest, StoreError } from '../lib/store.ts'

test('OAuth MCP drafts stay private, need a web owner, and reject expired or revoked grants', async context => {
  const dir = await mkdtemp(join(tmpdir(), 'pk665-oauth-test-'))
  Object.assign(process.env, {
    PK665_DB: join(dir, 'store.sqlite'), PK665_DEMO: '0', PK665_ORIGIN: 'https://store.example',
    PK665_OWNER_ID: 'owner-mcp-test', PK665_OAUTH_ISSUER: 'https://identity.example',
    PK665_OAUTH_INTROSPECTION_URL: 'https://identity.example/introspect',
    PK665_OAUTH_INTROSPECTION_CLIENT: 'fixture', PK665_OAUTH_INTROSPECTION_SECRET: 'fixture',
  })
  const token = 'synthetic-test-token'
  const audience = 'https://store.example/api/mcp'
  const info = {
    active: true, sub: 'owner-mcp-test', iss: 'https://identity.example', aud: audience,
    scope: 'store:read store:drafts', exp: Math.floor(Date.now() / 1000) + 300,
    client_id: 'test-client', token_type: 'Bearer',
  }
  context.mock.method(globalThis, 'fetch', async (url: string, input: RequestInit) => {
    assert.equal(url, 'https://identity.example/introspect')
    assert.equal(input.redirect, 'error')
    assert.equal((input.body as URLSearchParams).get('token'), token)
    return Response.json(info)
  })
  const request = new Request(audience, { method: 'POST', headers: { Authorization: 'Bearer ' + token } })
  const call = async (method: string, params: object = {}) => (await mcp(request, { jsonrpc: '2.0', id: 1, method, params })).json()
  const tool = async (name: string, args: object) => {
    const reply = await call('tools/call', { name, arguments: args })
    return JSON.parse(reply.result.content[0].text)
  }
  const owner = { id: info.sub, role: 'owner', source: 'web' } as const
  const listed = await call('tools/list')
  assert.equal(listed.result.tools.some((entry: { name: string }) => entry.name === 'save_draft'), true)
  assert.equal(listed.result.tools.some((entry: { name: string }) => entry.name.includes('publish')), false)
  const supportContact = await (await store()).contact({ name: 'Khách thử', phone: '0901234567', message: 'Cần tư vấn dây sạc. Gọi 090 123 4567 hoặc gửi khach@example.test.', key: randomUUID() })
  const wholesaleContact = await (await store()).contact({ kind: 'wholesale', name: 'Khách sỉ thử', phone: '0907654321', message: 'Cần báo giá sỉ.', key: randomUUID() })
  assert.equal(listed.result.tools.some((entry: { name: string }) => entry.name === 'contact_message'), false)
  assert.equal((await call('tools/call', { name: 'contact_message', arguments: { id: supportContact.id } })).error.code, -32602)
  info.scope += ' store:messages'
  const message = await tool('contact_message', { id: supportContact.id })
  assert.deepEqual(message, {
    id: supportContact.id, kind: 'support', status: 'open', rev: 1, source: 'website',
    message: 'Cần tư vấn dây sạc. Gọi [số điện thoại đã ẩn] hoặc gửi [email đã ẩn].',
  })
  await (await store()).setRole(owner, 'mcp-sales', 'sales')
  info.sub = 'mcp-sales'
  const denied = await call('tools/call', { name: 'contact_message', arguments: { id: supportContact.id } })
  assert.equal(denied.result.isError, true)
  assert.equal((await tool('contact_message', { id: wholesaleContact.id })).message, 'Cần báo giá sỉ.')
  info.sub = owner.id
  const product = await tool('save_draft', { kind: 'product', content: { title: 'Sản phẩm thử', sku: 'ST-1', category: 'Cáp sạc' } })
  const social = await tool('save_draft', { kind: 'social', content: { title: 'Bài Zalo thử', target: 'zalo' } })
  await tool('submit_draft', { id: product.id, version: product.version })
  await tool('submit_draft', { id: social.id, version: social.version })
  assert.deepEqual((await tool('list_drafts', { kind: 'social', status: 'pending' })).map((row: { id: string }) => row.id), [social.id])
  assert.equal((await tool('get_draft', { id: social.id, version: 1 })).title, 'Bài Zalo thử')
  info.sub = 'mcp-sales'
  assert.deepEqual(await tool('list_drafts', { kind: 'social' }), [])
  assert.equal((await call('tools/call', { name: 'get_draft', arguments: { id: social.id } })).result.isError, true)
  info.sub = owner.id
  assert.deepEqual(await (await store()).products(), [])
  assert.deepEqual(await (await store()).publicItems('social'), [])
  assert.match(product.preview, /^https:\/\/store.example\/admin\/nhap\//)
  assert.equal((await call('tools/call', { name: 'approve', arguments: {} })).error.code, -32602)
  await (await store()).review(owner, product.id, product.version, 'approve')
  await (await store()).review(owner, product.id, product.version, 'publish')
  assert.equal((await (await store()).products())[0].title, 'Sản phẩm thử')
  await (await store()).review(owner, social.id, social.version, 'changes', 'Đổi sang Facebook')
  const revised = await tool('save_draft', {
    id: social.id, version: social.version, kind: 'social', content: { title: 'Bài Facebook thử', target: 'facebook' },
  })
  await tool('submit_draft', { id: revised.id, version: revised.version })
  await assert.rejects(async () => (await store()).review(owner, social.id, social.version, 'approve'), { status: 409 })
  await (await store()).review(owner, revised.id, revised.version, 'approve')
  info.aud = 'https://other.example/api/mcp'
  await assert.rejects(() => call('tools/list'), { status: 401 })
  info.aud = audience
  const validExpiration = info.exp
  info.exp = 1
  await assert.rejects(() => call('tools/list'), { status: 401 })
  info.exp = validExpiration
  info.sub = 'unknown-user'
  await assert.rejects(() => call('tools/list'), { status: 403 })
  info.sub = owner.id
  await (await store()).revoke(owner, digest(token))
  await assert.rejects(() => call('tools/list'), (error: unknown) => error instanceof StoreError && error.status === 401)
})
