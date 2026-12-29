'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import type { FormEvent, ReactNode } from 'react'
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
    <div className="ticker-window"><div className="ticker-track">
      <div className="ticker-entry"><span>{address}</span>{hotline && <><span aria-hidden="true">·</span><span className="contact-hotline">{hotlineParts.map((part, index) => index % 2 === 0 ? part : <a key={index} href={'tel:' + part.replace(/\D/g, '')}>{part}</a>)}</span></>}</div>
      <div className="ticker-entry" aria-hidden="true"><span>{address}</span>{hotline && <><span>·</span><span className="contact-hotline">{hotline}</span></>}</div>
    </div></div>
    <button type="button" className="ticker-toggle" aria-label={paused ? 'Chạy dòng thông tin liên hệ' : 'Tạm dừng dòng thông tin liên hệ'} onClick={() => setPaused(value => !value)}>{paused ? '▶' : 'Ⅱ'}</button>
  </div>
}
export function FilterDisclosure({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return <div className={'filter-disclosure' + (open ? ' is-open' : '')}><button className="button secondary mobile-filter-toggle" type="button" aria-expanded={open} aria-controls="catalog-filter-panel" onClick={() => setOpen(value => !value)}>{open ? 'Ẩn bộ lọc' : 'Lọc sản phẩm'} <span aria-hidden="true">{open ? '−' : '+'}</span></button><div id="catalog-filter-panel">{children}</div></div>
}
type CompareItem = Pick<Product, 'title' | 'sku' | 'slug' | 'category' | 'price' | 'summary' | 'compatibility'>
export function CatalogCompare({ products }: { products: CompareItem[] }) {
  const [open, setOpen] = useState(false)
  const [first, setFirst] = useState('')
  const [second, setSecond] = useState('')
  if (products.length < 2) return null
  const one = products.find(p => p.slug === first)
  const two = products.find(p => p.slug === second)
  return <section className="compare-panel panel" aria-label="So sánh sản phẩm">
    <div className="compare-header"><div><b>Chọn đúng sản phẩm</b><p>Đối chiếu thông số của 2 mẫu.</p></div><button type="button" className="button secondary" aria-expanded={open} onClick={() => setOpen(v => !v)}>{open ? 'Đóng so sánh' : 'So sánh sản phẩm'}</button></div>
    {open && <div className="compare-body"><div className="compare-selects"><label>Sản phẩm 1<select value={first} onChange={e => { setFirst(e.target.value); if (e.target.value === second) setSecond('') }}><option value="">Chọn mẫu</option>{products.map(p => <option key={p.slug} value={p.slug}>{p.title}</option>)}</select></label><label>Sản phẩm 2<select value={second} onChange={e => setSecond(e.target.value)}><option value="">Chọn mẫu</option>{products.filter(p => p.slug !== first).map(p => <option key={p.slug} value={p.slug}>{p.title}</option>)}</select></label></div>
    {one && two && <div className="compare-table-wrap"><table className="compare-table"><thead><tr><th>Tiêu chí</th><th>{one.title}</th><th>{two.title}</th></tr></thead><tbody>{[['Nhóm',one.category,two.category],['Thông số',one.summary,two.summary],['Tương thích',one.compatibility,two.compatibility],['Giá',one.price === null ? 'Liên hệ' : money(one.price),two.price === null ? 'Liên hệ' : money(two.price)]].map(([label,a,b]) => <tr key={label}><th scope="row">{label}</th><td>{a || 'Đang cập nhật'}</td><td>{b || 'Đang cập nhật'}</td></tr>)}<tr><th>Chi tiết</th><td><Link className="text-link" href={'/san-pham/' + one.slug}>Xem mẫu →</Link></td><td><Link className="text-link" href={'/san-pham/' + two.slug}>Xem mẫu →</Link></td></tr></tbody></table></div>}</div>}
  </section>
}
export function AddToCart({ product, preview = false }: { product: Pick<Product, 'id' | 'sku' | 'slug' | 'title' | 'price' | 'stock'>; preview?: boolean }) {
  const [message, setMessage] = useState('')
  if (product.price === null) return <Link className="button primary" href={'/lien-he?san-pham=' + encodeURIComponent(product.slug)}>Hỏi giá sản phẩm</Link>
  return <div className="buy-action"><button className="button primary" disabled={product.stock < 1} onClick={() => {
    const cart = linesFrom(cartSnapshot())
    const existing = cart.find(line => line.id === product.id)
    if (existing && existing.quantity >= product.stock) { setMessage('Giỏ đã đạt số lượng còn hàng.'); return }
    const line = { id: product.id, sku: product.sku, slug: product.slug, name: product.title, price: product.price!, quantity: (existing?.quantity ?? 0) + 1 }
    updateCart([...cart.filter(item => item.id !== product.id), line])
    setMessage(preview ? 'Đã thêm vào giỏ bản nháp.' : 'Đã thêm vào giỏ hàng.')
  }}>{product.stock > 0 ? 'Thêm vào giỏ' : 'Tạm hết hàng'} <span aria-hidden="true">＋</span></button><span role="status">{message}</span></div>
}
export function Cart({ areas, checkout, preview = false }: { areas: Record<string, number>; checkout: boolean; preview?: boolean }) {
  const lines = useCart()
  const [area, setArea] = useState(Object.keys(areas)[0] ?? '')
  const [errors, setErrors] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [key, setKey] = useState('')
  const router = useRouter()
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0)
  const fee = areas[area] ?? 0
  if (!lines.length) return <div className="empty cart-empty"><div className="empty-cart-icon" aria-hidden="true">＋</div><h2>Giỏ hàng đang trống</h2><p>Chọn phụ kiện có giá niêm yết hoặc yêu cầu báo giá nếu sản phẩm chưa công khai giá.</p><div className="actions"><Link className="button primary" href="/san-pham">Khám phá phụ kiện</Link><Link className="button secondary" href="/ban-si">Yêu cầu báo giá</Link></div></div>
  async function place(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || preview) return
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
      {checkout ? <button className="button primary" disabled={busy} type="submit">{busy ? 'Đang xác nhận…' : 'Xác nhận đặt hàng'}</button> : preview ? <p className="notice">Bản nháp chỉ kiểm tra giỏ hàng, không tạo đơn.</p> : <Link className="button primary" href="/thanh-toan">Tiến hành thanh toán</Link>}
    </aside>
  </form>
}
type QuoteProduct = { sku: string; title: string; slug: string }
type QuoteLine = QuoteProduct & { quantity: number; color?: string }
export function ContactForm({ wholesale, inquiry, preview = false, products = [], initialSku, initialColor }: { wholesale: boolean; inquiry?: string; preview?: boolean; products?: QuoteProduct[]; initialSku?: string; initialColor?: string }) {
  const [key, setKey] = useState('')
  const [result, setResult] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [search, setSearch] = useState('')
  const [choice, setChoice] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [lines, setLines] = useState<QuoteLine[]>(() => {
    const found = products.find(item => item.sku === initialSku)
    return wholesale && found ? [{ ...found, quantity: 1, color: initialColor }] : []
  })
  const normalized = (value: string) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd')
  const choices = products.filter(item => normalized(item.title + ' ' + item.sku).includes(normalized(search)))
  function add() {
    const product = products.find(item => item.sku === choice)
    if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 9999) return
    setLines(previous => {
      const exists = previous.find(item => item.sku === product.sku && !item.color)
      return exists ? previous.map(item => item === exists ? { ...item, quantity: Math.min(9999, item.quantity + quantity) } : item) : [...previous, { ...product, quantity }]
    })
    setChoice(''); setQuantity(1); setKey('')
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (preview || busy) return
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    const notes = String(fields.message ?? '').trim()
    const message = wholesale && lines.length ? lines.map(line => line.sku + ' — ' + line.title + (line.color || '') + ' × ' + line.quantity).join('\n') + (notes ? '\nGhi chú: ' + notes : '') : notes
    if (!message.trim()) { setError('Vui lòng chọn sản phẩm hoặc nhập yêu cầu.'); return }
    if (message.length > 2000) { setError('Danh sách quá dài. Vui lòng chia thành nhiều yêu cầu báo giá.'); return }
    const requestKey = key || crypto.randomUUID()
    setKey(requestKey)
    setBusy(true)
    setError('')
    try {
      const response = await post('contact', { ...fields, message, kind: wholesale ? 'wholesale' : 'support', key: requestKey })
      setResult(response.id)
    } catch (problem) { setError((problem as Error).message) } finally { setBusy(false) }
  }
  if (result) return <div className="notice" role="status"><b>Đã tiếp nhận yêu cầu.</b><br />Mã liên hệ: {result}</div>
  return <form className="panel form-grid" onSubmit={submit} onChange={() => setKey('')}>
    <label>Họ tên<input required name="name" maxLength={120} autoComplete="name" placeholder="Tên người liên hệ" /></label>
    <label>Số điện thoại<input required name="phone" type="tel" minLength={8} maxLength={24} autoComplete="tel" placeholder="Số điện thoại hoặc Zalo" /></label>
    {wholesale && products.length > 0 && <div className="quote-builder"><h2>Chọn sản phẩm cần báo giá</h2>
      <label>Tìm tên, mã hàng<input type="search" value={search} onChange={e => { setSearch(e.target.value); setChoice('') }} placeholder="Ví dụ: Lensmate hoặc SLM-PB10-02" /></label>
      <div className="quote-pick"><label>Sản phẩm<select value={choice} onChange={e => setChoice(e.target.value)}><option value="">Chọn sản phẩm</option>{choices.map(p => <option value={p.sku} key={p.sku}>{p.title} ({p.sku})</option>)}</select></label><label>Số lượng<input type="number" min="1" max="9999" value={quantity} onChange={e => setQuantity(Number(e.target.value))} /></label><button type="button" className="button primary" onClick={add} disabled={!choice || quantity < 1 || quantity > 9999 || !Number.isInteger(quantity)}>Thêm</button></div>
      {lines.length > 0 && <ul className="quote-lines">{lines.map((line,index) => <li key={line.sku + ':' + index}><div><strong>{line.title}{line.color}</strong><small>{line.sku}</small></div><label><span className="sr-only">Số lượng {line.title}</span><input type="number" min="1" max="9999" value={line.quantity} onChange={e => { const n = Number(e.target.value); if (Number.isInteger(n) && n >= 1 && n <= 9999) setLines(prev => prev.map((v,i) => i === index ? { ...v, quantity: n } : v)) }} /></label><button type="button" className="button secondary" aria-label={'Xóa ' + line.title} onClick={() => {setLines(prev => prev.filter((_,i) => i !== index)); setKey('')}}>Xóa</button></li>)}</ul>}
      <p className="quote-count" role="status">{lines.length} mẫu · {lines.reduce((sum,line) => sum + line.quantity,0)} sản phẩm</p>
    </div>}
    <label>{wholesale ? 'Ghi chú / mã hàng khác' : 'Bạn cần hỗ trợ gì?'}<textarea required={!wholesale || !lines.length} name="message" rows={5} maxLength={2000} defaultValue={wholesale && lines.length ? '' : inquiry} placeholder={wholesale ? 'Yêu cầu thêm về màu, số lượng hoặc giao hàng...' : 'Mô tả sản phẩm hoặc dòng máy cần tư vấn'} /></label>
    {wholesale && <details className="birth-option"><summary>Thông tin nhận quà sinh nhật (không bắt buộc)</summary><label>Ngày sinh<input type="date" name="birthDate" autoComplete="bday" min="0001-01-01" max={todayInVietnam()} /></label></details>}
    {error && <p className="error" role="alert">{error}</p>}
    {preview && <p className="notice">Đây là bản xem trước. Dữ liệu thử không được gửi đến cửa hàng.</p>}
    <button className="button primary" disabled={busy || preview}>{busy ? 'Đang gửi…' : wholesale ? 'Gửi yêu cầu báo giá' : 'Gửi yêu cầu tư vấn'}</button>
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
