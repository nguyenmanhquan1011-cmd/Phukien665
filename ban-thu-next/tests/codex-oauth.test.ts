import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { exportJWK, generateKeyPair, SignJWT } from 'jose'
import { mcp } from '../lib/mcp.ts'
import { mcpMetadata } from '../lib/auth.ts'
import { store } from '../lib/runtime.ts'
import { digest } from '../lib/store.ts'

test('Codex OAuth accepts only resource-bound owner access tokens for its registered client', async context => {
  const issuer = 'https://identity.example/auth/v1'
  const audience = 'https://store.example/api/mcp'
  const client = 'codex-client'
  const owner = 'owner-codex-test'
  Object.assign(process.env, {
    PK665_DB: join(await mkdtemp(join(tmpdir(), 'pk665-codex-')), 'store.sqlite'),
    PK665_DEMO: '0', PK665_ORIGIN: 'https://store.example', PK665_OWNER_ID: owner,
    PK665_OAUTH_ISSUER: issuer, PK665_OAUTH_CODEX_CLIENT: client,
  })
  const { publicKey, privateKey } = await generateKeyPair('ES256')
  const jwk = { ...await exportJWK(publicKey), kid: 'test-key', alg: 'ES256' }
  context.mock.method(globalThis, 'fetch', async (url: URL) => {
    assert.equal(String(url), issuer + '/.well-known/jwks.json')
    return Response.json({ keys: [jwk] })
  })
  async function token(overrides: Record<string, unknown> = {}) {
    return new SignJWT({ iss: issuer, aud: audience, sub: owner, client_id: client,
      pk665_scope: 'store:drafts', session_id: 'stable-session', ...overrides })
      .setProtectedHeader({ alg: 'ES256', kid: 'test-key' })
      .setIssuedAt().setExpirationTime('5m').sign(privateKey)
  }
  async function call(accessToken: string, method: string, params: object = {}) {
    return (await mcp(new Request(audience, { method: 'POST', headers: { Authorization: 'Bearer ' + accessToken } }),
      { jsonrpc: '2.0', id: 1, method, params })).json()
  }
  assert.deepEqual(mcpMetadata().scopes_supported, ['openid', 'offline_access'])
  const valid = await token()
  const tools = await call(valid, 'tools/list')
  assert.deepEqual(tools.result.tools.map((tool: { name: string }) => tool.name), ['list_drafts', 'get_draft', 'save_draft', 'submit_draft'])
  for (const overrides of [{ aud: 'authenticated' }, { client_id: 'other-client' }, { pk665_scope: 'other' }]) {
    await assert.rejects(() => token(overrides).then(value => call(value, 'tools/list')), { status: 401 })
  }
  await assert.rejects(() => token({ sub: 'other-user' }).then(value => call(value, 'tools/list')), { status: 403 })
  const draft = await call(valid, 'tools/call', { name: 'save_draft', arguments: { kind: 'article', content: { title: 'Kiểm tra kết nối Codex', body: 'Bản nháp thử.' } } })
  assert.equal(JSON.parse(draft.result.content[0].text).status, 'draft')
  assert.deepEqual(await (await store()).publicItems('article'), [])
  await (await store()).revoke({ id: owner, role: 'owner', source: 'web' }, digest(JSON.stringify([issuer, client, owner, 'stable-session'])))
  await assert.rejects(() => token().then(value => call(value, 'tools/list')), { status: 401 })
})
