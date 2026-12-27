'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { money } from '../lib/model'
import type { Version } from '../lib/model'
import { productReviewInfo } from '../lib/product-review'
import { post } from './shop-client'

type Row = Pick<Version, 'id' | 'version' | 'title' | 'sku' | 'image' | 'price' | 'actor' | 'archived' | 'scheduledAt'>

export function ProductReview({ rows }: { rows: Row[] }) {
  const router = useRouter()
  const [selected, setSelected] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const items = rows.map(row => ({ ...row, ...productReviewInfo(row) }))
  const eligible = items.filter(row => !row.reason)
  const salaman = eligible.filter(row => row.salaman)
  const separate = items.filter(row => row.reason)
  const chosen = eligible.filter(row => selected.includes(row.id))

  async function publish() {
    if (busy || !chosen.length) return
    const versions = chosen.map(({ id, version }) => ({ id, version }))
    const list = chosen.map(row => row.sku + ' · v' + row.version).join('\n')
    if (!window.confirm('Duyệt và xuất bản ngay ' + chosen.length + ' sản phẩm?\n\n' + list)) return
    setBusy(true)
    setError('')
    try {
      await post('admin/publish-products', { products: versions })
      setSelected([])
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kiểm tra lại danh sách chờ duyệt.')
    } finally {
      setBusy(false)
    }
  }

  return <section className="panel product-review">
    <div className="actions">
      {salaman.length > 0 && <button type="button" className="button secondary" disabled={busy}
        onClick={() => setSelected(salaman.map(row => row.id))}>Chọn {salaman.length} mẫu Salaman</button>}
      {eligible.length > salaman.length && <button type="button" className="button secondary" disabled={busy}
        onClick={() => setSelected(eligible.map(row => row.id))}>Chọn tất cả đủ điều kiện</button>}
      <button type="button" className="button secondary" disabled={busy || !chosen.length}
        onClick={() => setSelected([])}>Bỏ chọn</button>
      <button type="button" className="button primary" disabled={busy || !chosen.length || chosen.length > 100}
        onClick={() => void publish()}>{busy ? 'Đang xuất bản…' : 'Duyệt và xuất bản hàng loạt (' + chosen.length + ')'}</button>
    </div>
    <p role="status">Đã chọn {chosen.length}/{eligible.length} sản phẩm. {chosen.length > 100 && 'Chọn tối đa 100 sản phẩm mỗi lượt.'}</p>
    {error && <p className="error" role="alert">{error}</p>}
    {separate.length > 0 && <div className="notice">
      <strong>{separate.length} sản phẩm cần kiểm tra riêng</strong>
      {separate.map(row => <p key={row.id}>
        <Link href={'/admin/nhap/' + row.id + '?v=' + row.version}>{row.title} ({row.sku}) · v{row.version}</Link>
        {' — ' + row.reason}
      </p>)}
    </div>}
    {eligible.length > 0 && <div className="table-shell"><table>
      <thead><tr><th>Chọn</th><th>Sản phẩm</th><th>Giá bán</th><th>Phiên bản</th></tr></thead>
      <tbody>{eligible.map(row => <tr key={row.id}>
        <td><label className="check"><input type="checkbox" checked={selected.includes(row.id)} disabled={busy}
          aria-label={'Chọn ' + row.sku + ' phiên bản ' + row.version}
          onChange={event => setSelected(event.target.checked ? [...selected, row.id] : selected.filter(id => id !== row.id))} /></label></td>
        <td><div className="product-review-item">
          {row.image && <img src={row.image} alt="" width="48" height="48" loading="lazy" />}
          <div><Link href={'/admin/nhap/' + row.id + '?v=' + row.version}>{row.title}</Link><small>{row.sku}</small></div>
        </div></td>
        <td>{row.price === null ? 'Liên hệ' : money(row.price)}</td>
        <td>v{row.version}</td>
      </tr>)}</tbody>
    </table></div>}
  </section>
}
