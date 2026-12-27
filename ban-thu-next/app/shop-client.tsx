'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import type { FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { money, todayInVietnam } from '../lib/model'
import type { Product } from '../lib/store'

type CartLine = Pick<Product, 'id' | 'sku' | 'slug'> & { name: string; price: number; quantity: number }
const cartEvent = 'pk665-cart-change'
const cartKey = 'pk665-cart-v1'
const empty = '[]'
function cartSnapshot() {
  try { return localStorage.getItem(cartKey) ?? empty } catch { return empty }
}
function subscribe(listener: () => void) {
  window.addEventListener('storage', listener)
  window.addEventListener(cartEvent, listener)
  return () => {
    window.removeEventListener('storage', listener)
    window.removeEventListener(cartEvent, listener)
  }
}
function linesFrom(snapshot: string): CartLine[] {
  try {
    const value = JSON.parse(snapshot)
    return Array.isArray(value) ? value : []
  } catch { return [] }
}
function updateCart(lines: CartLine[]) {
  localStorage.setItem(cartKey, JSON.stringify(lines))
  window.dispatchEvent(new Event(cartEvent))
}
function useCart() {
  return linesFrom(useSyncExternalStore(subscribe, cartSnapshot, () => empty))
}
export async function post(path: string, body: Record<string, unknown>) {
  const response = await fetch('/api/' + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  const value = await response.json()
  if (!response.ok) throw Object.assign(new Error(value.message || 'Yêu cầu chưa được xử lý.'), { lines: value.lines })
  return value
}
export function CartNav() {
  const cart = useCart()
  const count = cart.reduce((sum, line) => sum + line.quantity, 0)
  return <Link className="cart-nav" href="/gio-hang">
    <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 3h3l3 13h11l3-9H6" />
      <circle cx="9" cy="20" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="18" cy="20" r="1.5" fill="currentColor" stroke="none" />
    </svg>
    Giỏ hàng <b>{count}</b>
  </Link>
}
export function ContactTicker({ address, hotline }: { address: string; hotline: string }) {
  const [paused, setPaused] = useState(false)
  const hotlineParts = hotline.split(/(\b0(?:[ .]?\d){9}\b)/g)
  return <div className={'contact-ticker' + (paused ? ' paused' : '')}>
    <button className="ticker-toggle" type="button" aria-label={paused ? 'Cho thanh thông tin chạy tiếp' : 'Tạm dừng thanh thông tin'} onClick={() => setPaused(value => !value)}>
      <span aria-hidden="true">{paused ? '▶' : 'Ⅱ'}</span>
    </button>
    <div className="ticker-window"><div className="ticker-track">
      {[false, true].map(copy => <div className="ticker-entry" key={String(copy)} aria-hidden={copy || undefined}>
        <span>{address}</span>{hotline && <>
          <span aria-hidden="true" className="ticker-dot">·</span>
          <span>{hotlineParts.map((part, index) => index % 2 === 0 ? part : <a key={index} tabIndex={copy ? -1 : undefined} href={'tel:' + part.replace(/\D/g, '')}>{part}</a>)}</span>
        </>}
      </div>)}
    </div></div>
  </div>
}
export function AddToCart({ product }: { product: Pick<Product, 'id' | 'sku' | 'slug' | 'title' | 'price' | 'stock'> }) {
  const [message, setMessage] = useState('')
  if (product.price === null) return <Link className="button primary" href={'/lien-he?san-pham=' + encodeURIComponent(product.slug)}>Hỏi giá sản phẩm</Link>
  return <div className="buy-action"><button className="button primary" disabled={product.stock < 1} onClick={() => {
    const cart = linesFrom(cartSnapshot())
    const existing = cart.find(line => line.id === product.id)
    if (existing && existing.quantity >= product.stock) { setMessage('Giỏ đã đạt số lượng còn hàng.'); return }
    const line = { id: product.id, sku: product.sku, slug: product.slug, name: product.title, price: product.price!, quantity: (existing?.quantity ?? 0) + 1 }
    updateCart([...cart.filter(item => item.id !== product.id), line])
    setMessage('Đã thêm vào giỏ hàng.')
  }}>{product.stock > 0 ? 'Thêm vào giỏ' : 'Tạm hết hàng'} <span aria-hidden="true">＋</span></button><span role="status">{message}</span></div>
}
export function Cart({ areas, checkout }: { areas: Record<string, number>; checkout: boolean }) {
  const lines = useCart()
  const [area, setArea] = useState(Object.keys(areas)[0] ?? '')
  const [errors, setErrors] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [key, setKey] = useState('')
  const router = useRouter()
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0)
  const fee = areas[area] ?? 0
  if (!lines.length) return <div className="empty"><h2>Giỏ hàng đang trống</h2><Link className="button primary" href="/san-pham">Chọn phụ kiện</Link></div>
  async function place(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = Object.fromEntries(new FormData(event.currentTarget))
    const requestKey = key || crypto.randomUUID()
    setKey(requestKey)
    setBusy(true)
    setErrors([])
    try {
      const result = await post('checkout', { ...form, area, fee, lines, key: requestKey })
      updateCart([])
      router.push('/tra-cuu/' + result.tracking + '?dat=1')
    } catch (error) {
      const problem = error as Error & { lines?: string[] }
      setErrors(problem.lines?.length ? problem.lines : [problem.message])
    } finally { setBusy(false) }
  }
  async function refresh() {
    setBusy(true)
    try {
      const response = await fetch('/api/products')
      if (!response.ok) throw new Error('Chưa tải được danh mục.')
      const fresh = await response.json() as { id: string; price: number | null; stock: number }[]
      updateCart(lines.flatMap(line => {
        const next = fresh.find(item => item.id === line.id)
        return next && next.price !== null && next.stock > 0 ? [{ ...line, price: next.price, quantity: Math.min(line.quantity, next.stock) }] : []
      }))
      setKey('')
      setErrors([])
    } catch (error) { setErrors([(error as Error).message]) } finally { setBusy(false) }
  }
  return <form className="checkout-grid" onSubmit={place} onChange={() => setKey('')}>
    <div>
      {errors.length > 0 && <div className="error" role="alert"><ul>{errors.map(error => <li key={error}>{error}</li>)}</ul><button type="button" className="button secondary" onClick={refresh} disabled={busy}>Cập nhật giá và tồn</button></div>}
      {checkout && <div className="panel form-grid">
        <h2>Thông tin nhận hàng</h2>
        <label>Họ tên<input name="name" required maxLength={120} autoComplete="name" /></label>
        <label>Số điện thoại<input name="phone" required type="tel" autoComplete="tel" minLength={8} maxLength={24} /></label>
        <label>Địa chỉ<input name="address" required maxLength={300} autoComplete="street-address" /></label>
        <label>Khu vực<select name="area" value={area} onChange={event => setArea(event.target.value)}>{Object.keys(areas).map(item => <option key={item}>{item}</option>)}</select></label>
        <div className="notice">Thanh toán khi nhận hàng · COD thử nghiệm</div>
      </div>}
      <div className="panel cart-lines">
        <h2>Sản phẩm</h2>
        {lines.map(line => <div className="cart-line" key={line.id}>
          <div><Link href={'/san-pham/' + line.slug}>{line.name}</Link><small>{line.sku} · {money(line.price)}</small>{errors.filter(error => error.startsWith(line.name + ':')).map(error => <small className="error" key={error}>{error.slice(line.name.length + 2)}</small>)}</div>
          <label className="sr-only" htmlFor={'qty-' + line.id}>Số lượng {line.name}</label><input aria-label={'Số lượng ' + line.name} id={'qty-' + line.id} type="number" min={1} max={99} value={line.quantity} disabled={busy} onChange={event => {
            const quantity = Number(event.target.value)
            if (quantity >= 1 && quantity <= 99) updateCart(lines.map(item => item.id === line.id ? { ...item, quantity } : item))
          }} />
          <button aria-label={'Xóa ' + line.name} className="button secondary" type="button" disabled={busy} onClick={() => { updateCart(lines.filter(item => item.id !== line.id)); setKey('') }}>Xóa</button>
        </div>)}
      </div>
    </div>
    <aside className="panel total">
      <h2>Tóm tắt đơn hàng</h2><p><span>Tạm tính</span><strong>{money(subtotal)}</strong></p>
      <p><span>Phí giao</span><strong>{checkout ? money(fee) : 'Tính khi thanh toán'}</strong></p>
      <p className="total-line"><span>{checkout ? 'Tổng thanh toán' : 'Tổng tạm tính'}</span><strong>{money(subtotal + (checkout ? fee : 0))}</strong></p>
      {checkout ? <button className="button primary" disabled={busy} type="submit">{busy ? 'Đang xác nhận…' : 'Xác nhận đặt hàng'}</button> : <Link className="button primary" href="/thanh-toan">Tiến hành thanh toán</Link>}
    </aside>
  </form>
}
export function ContactForm({ wholesale, inquiry }: { wholesale: boolean; inquiry?: string }) {
  const [key, setKey] = useState('')
  const [result, setResult] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    const requestKey = key || crypto.randomUUID()
    setKey(requestKey)
    setBusy(true)
    setError('')
    try {
      const response = await post('contact', { ...fields, kind: wholesale ? 'wholesale' : 'support', key: requestKey })
      setResult(response.id)
    } catch (problem) { setError((problem as Error).message) } finally { setBusy(false) }
  }
  if (result) return <div className="notice" role="status"><b>Đã tiếp nhận yêu cầu.</b><br />Mã liên hệ: {result}</div>
  return <form className="panel form-grid" onSubmit={submit} onChange={() => setKey('')}>
    <label>Họ tên<input required name="name" maxLength={120} autoComplete="name" /></label>
    <label>Số điện thoại<input required name="phone" type="tel" minLength={8} maxLength={24} autoComplete="tel" /></label>
    {wholesale && <label>Ngày sinh (không bắt buộc)
      <input type="date" name="birthDate" autoComplete="bday" min="0001-01-01" max={todayInVietnam()} />
      <small>Nhập ngày, tháng, năm sinh để nhận quà sinh nhật từ Phụ Kiện 665.</small>
    </label>}
    <label>{wholesale ? 'Mã sản phẩm và số lượng cần báo giá' : 'Bạn cần hỗ trợ gì?'}<textarea required name="message" rows={5} maxLength={2000} defaultValue={inquiry} /></label>
    {error && <p className="error" role="alert">{error}</p>}
    <button className="button primary" disabled={busy}>{busy ? 'Đang gửi…' : wholesale ? 'Gửi yêu cầu báo giá' : 'Gửi yêu cầu tư vấn'}</button>
  </form>
}
export function LegacyNavigation() {
  const router = useRouter()
  useEffect(() => {
    const paths: Record<string, string> = { products: '/san-pham', salaman: '/san-pham', parts: '/linh-kien', wholesale: '/ban-si', dealer: '/ban-si', contact: '/lien-he', consult: '/lien-he', admin: '/admin' }
    const path = paths[window.location.hash.slice(1)]
    if (path && (window.location.pathname === '/' || window.location.pathname.startsWith('/demo-ban-moi'))) router.replace(path)
  }, [router])
  return null
}
