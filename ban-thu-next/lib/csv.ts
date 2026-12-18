import { StoreError } from './store.ts'
import type { Store } from './store.ts'
import type { Actor } from './model.ts'
const header = ['sku', 'title', 'category', 'price', 'wholesale', 'image', 'summary', 'compatibility'] as const
export function parseCsv(source: string) {
  const rows: string[][] = []
  let row: string[] = [], field = '', quoted = false, closed = false
  const value = source.replace(/^\uFEFF/, '')
  for (let index = 0; index < value.length; index++) {
    const c = value[index]
    if (quoted) {
      if (c === '"' && value[index + 1] === '"') { field += '"'; index++ }
      else if (c === '"') { quoted = false; closed = true }
      else field += c
    } else if (c === '"' && !field && !closed) quoted = true
    else if (c === ',') { row.push(field); field = ''; closed = false }
    else if (c === '\r' || c === '\n') {
      if (c === '\r' && value[index + 1] === '\n') index++
      row.push(field)
      if (row.some(x => x.trim())) rows.push(row)
      row = []; field = ''; closed = false
    } else {
      if (closed || c === '"') throw new StoreError('Dấu ngoặc kép CSV không hợp lệ.')
      field += c
    }
  }
  if (quoted) throw new StoreError('CSV có ô chưa đóng dấu ngoặc kép.')
  row.push(field)
  if (row.some(x => x.trim())) rows.push(row)
  return rows
}
export async function importCsv(store: Store, actor: Actor, source: string, apply: boolean) {
  if (!['owner', 'sales'].includes(actor.role)) throw new StoreError('Bạn không có quyền nhập sản phẩm.', 403)
  const [columns, ...rows] = parseCsv(source)
  if (!columns || rows.length > 100 || !['sku', 'title', 'category'].every(key => columns.includes(key)) || new Set(columns).size !== columns.length) {
    throw new StoreError('Tệp cần có các cột sku, title, category và tối đa 100 dòng.')
  }
  const found = new Map((await store.drafts(actor)).filter(item => item.kind === 'product').map(item => [item.sku, item]))
  const seen = new Set<string>()
  const results = rows.map((cells, index) => {
    const values = Object.fromEntries(columns.map((key, i) => [key, (cells[i] ?? '').trim()]))
    const sku = values.sku.toUpperCase()
    let error = ''
    if (!sku || !values.title || !values.category || sku.length > 80) error = 'Thiếu SKU, tiêu đề hoặc danh mục hợp lệ.'
    else if (cells.length !== columns.length) error = 'Số cột không khớp với tiêu đề.'
    else if (['price', 'wholesale'].some(key => values[key] && (!/^\d+$/.test(values[key]) || Number(values[key]) > 100_000_000))) error = 'Giá phải là số nguyên hợp lệ.'
    else if (values.stock && (!/^\d+$/.test(values.stock) || Number(values.stock) > 1_000_000)) error = 'Tồn kho phải là số nguyên không âm.'
    else if (values.stock) error = 'Dùng mục Sản phẩm để cập nhật tồn kho sau khi duyệt.'
    else if (values.image && !/^(https:\/\/[^\s/]+|\/(?!\/)[\w/.-]+)$/.test(values.image) && !/^https:\/\/[^\s]+$/.test(values.image)) error = 'Đường dẫn ảnh không hợp lệ.'
    if (seen.has(sku)) error = 'SKU bị lặp trong tệp.'
    seen.add(sku)
    const previous = found.get(sku)
    const content: Record<string, unknown> = { ...previous, ...Object.fromEntries(header.filter(key => key in values).map(key => [key, values[key]])), sku }
    for (const key of ['price', 'wholesale']) {
      if (key in values) content[key] = values[key] === '' ? null : Number(values[key])
    }
    const same = previous && header.every(key => content[key] === previous[key])
    return { row: index + 2, sku, error, previous, content, status: same ? 'unchanged' : previous ? 'update' : 'new' }
  })
  const hasErrors = results.some(row => row.error)
  const output: { row: number; sku: string; error: string; status: string; id?: string; version?: number }[] = []
  for (const { previous, content, ...row } of results) {
    if (apply && !hasErrors && row.status !== 'unchanged') {
      try {
        const saved = await store.save(actor, 'product', content, previous?.id, previous?.version)
        output.push({ ...row, status: 'saved', id: saved.id, version: saved.version })
      } catch (error) {
        if (!(error instanceof StoreError)) throw error
        output.push({ ...row, error: error.message })
      }
    } else output.push(row)
  }
  return output
}
export async function exportCsv(store: Store, actor: Actor) {
  if (!['owner', 'sales'].includes(actor.role)) throw new StoreError('Bạn không có quyền xuất sản phẩm.', 403)
  const escape = (input: unknown) => {
    let value = String(input ?? '')
    if (/^[=+\-@\t\r]/.test(value)) value = "'" + value
    return '"' + value.replaceAll('"', '""') + '"'
  }
  return '\uFEFF' + [header.join(','), ...(await store.drafts(actor)).filter(item => item.kind === 'product')
    .map(item => header.map(key => escape(item[key])).join(','))].join('\r\n')
}
