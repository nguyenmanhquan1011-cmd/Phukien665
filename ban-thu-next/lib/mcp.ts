import { mcpActor, mcpMetadata } from './auth.ts'
import { store, siteOrigin } from './runtime.ts'
import { StoreError } from './store.ts'
import { kindRights, kinds } from './model.ts'
import type { Actor, Kind } from './model.ts'

const tools = [
  { name: 'catalog', description: 'Tra danh mục đang công khai và tồn kho.', scope: 'store:read', schema: { query: { type: 'string' } }, required: [] },
  { name: 'orders', description: 'Tra cứu đơn và vận đơn theo mã, đã ẩn thông tin cá nhân.', scope: 'store:read', schema: { query: { type: 'string' } }, required: ['query'] },
  { name: 'contacts', description: 'Tra mã, nhóm và trạng thái yêu cầu liên hệ, đã ẩn thông tin cá nhân.', scope: 'store:read', schema: {}, required: [] },
  { name: 'seo_issues', description: 'Kiểm tra thiếu SEO trên các trang được công khai.', scope: 'store:read', schema: {}, required: [] },
  { name: 'save_draft', description: 'Tạo hoặc lưu phiên bản nháp. Cập nhật cần id và version hiện tại.', scope: 'store:drafts', schema: { kind: { type: 'string', enum: kinds }, id: { type: 'string' }, version: { type: 'integer' }, content: { type: 'object' } }, required: ['kind', 'content'] },
  { name: 'submit_draft', description: 'Chuyển đúng phiên bản nháp sang hàng chờ chủ cửa hàng duyệt qua web.', scope: 'store:drafts', schema: { id: { type: 'string' }, version: { type: 'integer' } }, required: ['id', 'version'] },
  { name: 'order_note', description: 'Thêm ghi chú nội bộ cho đơn theo phiên bản hiện tại.', scope: 'store:operations', schema: { id: { type: 'string' }, version: { type: 'integer' }, note: { type: 'string' } }, required: ['id', 'version', 'note'] },
  { name: 'assign_contact', description: 'Gán người xử lý một yêu cầu theo phiên bản hiện tại.', scope: 'store:operations', schema: { id: { type: 'string' }, version: { type: 'integer' }, assigned: { type: 'string' } }, required: ['id', 'version', 'assigned'] },
]
function execute(actor: Actor, name: string, args: Record<string, unknown>): unknown {
  const data = store()
  switch (name) {
    case 'catalog': {
      const query = String(args.query ?? '').toLowerCase()
      return data.products().filter(product => (product.title + ' ' + product.sku + ' ' + product.compatibility).toLowerCase().includes(query)).slice(0, 50)
        .map(({ title, sku, stock, price, slug }) => ({ title, sku, stock, price, slug }))
    }
    case 'orders': {
      if (!/^PK[0-9a-f]{12}$/i.test(String(args.query))) throw new StoreError('Cần mã đơn đầy đủ.')
      return data.orders(actor, String(args.query)).map(({ id, status, shipment, payment, waybill, rev }) => ({ id, status, shipment, payment, waybill, rev }))
    }
    case 'contacts':
      return data.contacts(actor).map(({ id, kind, status, rev }) => ({ id, kind, status, rev }))
    case 'seo_issues':
      return [...data.products(), ...data.publicItems('article'), ...data.publicItems('page')]
        .filter(item => !item.seoTitle || !item.seoDescription).map(({ id, slug, kind }) => ({ id, slug, kind, issue: 'missing_metadata' }))
    case 'save_draft':
    case 'submit_draft': {
      const id = typeof args.id === 'string' ? args.id : undefined
      if (name === 'submit_draft' && !id) throw new StoreError('Thiếu mã nháp.')
      if (name === 'save_draft' && (!args.content || typeof args.content !== 'object' || Array.isArray(args.content))) throw new StoreError('Nội dung phải là một đối tượng.')
      const draft = name === 'save_draft'
        ? data.save(actor, args.kind as Kind, args.content as Record<string, unknown>, id, Number(args.version))
        : data.review(actor, id!, Number(args.version), 'submit')
      return { id: draft.id, version: draft.version, kind: draft.kind, target: draft.target, status: draft.status, preview: siteOrigin() + '/admin/nhap/' + draft.id + '?v=' + draft.version }
    }
    case 'order_note':
      if (typeof args.note !== 'string' || !args.note.trim()) throw new StoreError('Thiếu ghi chú.')
      data.updateOrder(actor, String(args.id), Number(args.version), { note: args.note })
      return { success: true }
    case 'assign_contact': {
      const contact = data.contacts(actor).find(row => row.id === args.id)
      if (!contact) throw new StoreError('Không tìm thấy yêu cầu.', 404)
      data.updateContact(actor, contact.id, Number(args.version), { ...contact, assigned: args.assigned, status: 'working' })
      return { success: true }
    }
    default: throw new StoreError('Công cụ không hợp lệ.', 404)
  }
}

export async function mcp(request: Request, input: Record<string, unknown>) {
  const origin = request.headers.get('origin')
  if (origin && origin !== siteOrigin()) throw new StoreError('Nguồn yêu cầu không hợp lệ.', 403)
  const { actor, scopes } = await mcpActor(request)
  const id = input.id
  const headers = { 'Cache-Control': 'no-store' }
  const respond = (result: object) => Response.json({ jsonrpc: '2.0', id: id ?? null, ...result }, { headers })
  if (input.jsonrpc !== '2.0' || typeof input.method !== 'string') return respond({ error: { code: -32600, message: 'Invalid Request' } })
  if (id === undefined) return new Response(null, { status: 202, headers })
  const params = (input.params ?? {}) as Record<string, unknown>
  if (input.method === 'initialize') {
    const supported = ['2025-11-25', '2025-06-18', '2025-03-26']
    const protocolVersion = supported.includes(String(params.protocolVersion)) ? params.protocolVersion : supported[0]
    return respond({ result: { protocolVersion, capabilities: { tools: {} }, serverInfo: { name: 'phukien665', version: '0.1.0' } } })
  }
  if (input.method === 'ping') return respond({ result: {} })
  if (input.method === 'tools/list') {
    return respond({ result: { tools: tools.filter(tool => scopes.has(tool.scope) && (tool.scope !== 'store:drafts' || kindRights[actor.role].length))
      .map(({ name, description, schema, required }) => ({ name, description, inputSchema: { type: 'object', properties: schema, required } })) } })
  }
  if (input.method !== 'tools/call') return respond({ error: { code: -32601, message: 'Method not found' } })
  const tool = tools.find(entry => entry.name === params.name)
  if (!tool || !scopes.has(tool.scope)) return respond({ error: { code: -32602, message: 'Công cụ không thuộc quyền đã cấp.' } })
  try {
    const value = execute(actor, tool.name, (params.arguments ?? {}) as Record<string, unknown>)
    store().auditMcp(actor, tool.name, 'ok')
    return respond({ result: { content: [{ type: 'text', text: JSON.stringify(value) }] } })
  } catch (error) {
    if (!(error instanceof StoreError)) throw error
    store().auditMcp(actor, tool.name, 'error')
    return respond({ result: { isError: true, content: [{ type: 'text', text: error.message }] } })
  }
}
export const authChallenge = () => 'Bearer resource_metadata="' + siteOrigin() + '/.well-known/oauth-protected-resource/api/mcp", scope="' + mcpMetadata().scopes_supported.join(' ') + '"'
