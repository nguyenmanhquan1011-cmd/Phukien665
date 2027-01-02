'use client'

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import type { FormEvent, MouseEvent, ReactNode } from 'react'
import Link, { useLinkStatus } from 'next/link'
import Form from 'next/form'
import type { ComponentProps } from 'react'
import { useRouter } from 'next/navigation'
import { money, todayInVietnam } from '../lib/model'
import type { Product } from '../lib/store'
import type { ColorOption } from '../lib/product-colors'
import { matchesSearch, searchRank } from '../lib/product-ui'
import type { SearchEntry, Spec } from '../lib/product-ui'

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
function NavigationHint() {
  const { pending } = useLinkStatus()
  return pending ? <span className="route-pending" role="status" aria-label="Đang mở trang" /> : null
}
// Only warm a public destination when the shopper actually shows interest in it.
export function IntentLink({ children, href, ...props }: ComponentProps<typeof Link>) {
  const [intent, setIntent] = useState(false)
  const safe = typeof href === 'string' && /^\/(?:san-pham(?:[/?#]|$)|$)/.test(href)
  return <Link {...props} href={href} prefetch={safe && intent} onMouseEnter={e=>{props.onMouseEnter?.(e);setIntent(true)}} onFocus={e=>{props.onFocus?.(e);setIntent(true)}}>{children}<NavigationHint /></Link>
}
export function CartNav() {
  const cart = useCart()
  const count = cart.reduce((sum, line) => sum + line.quantity, 0)
  return <IntentLink className="cart-nav" href="/gio-hang">
    <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 3h3l3 13h11l3-9H6" />
      <circle cx="9" cy="20" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="18" cy="20" r="1.5" fill="currentColor" stroke="none" />
    </svg>
    Giỏ hàng <b>{count}</b>
  </IntentLink>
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
export function SmartSearch({ entries, query = '' }: { entries: SearchEntry[]; query?: string }) {
  const [value,setValue]=useState(query)
  const [focused,setFocused]=useState(false)
  const [active,setActive]=useState(-1)
  const router=useRouter()
  const results=useMemo(()=>focused&&value.trim().length>=2 ? entries.map(item=>({item,score:searchRank(item,value)})).filter(x=>x.score>=0).sort((a,b)=>b.score-a.score).slice(0,6).map(x=>x.item) : [],[entries,value,focused])
  const show=focused&&value.trim().length>=2
  return <Form prefetch={false} className="search compact smart-search" action="/san-pham" role="search" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setFocused(false)}} onSubmit={e=>{if(show&&active>=0&&results[active]){e.preventDefault();setFocused(false);router.push(results[active].href)}else setFocused(false)}}>
    <label className="sr-only" htmlFor="search-top">Tìm phụ kiện</label>
    <input id="search-top" name="q" type="search" autoComplete="off" value={value} placeholder="Tìm sản phẩm, SKU, công suất…" aria-expanded={show} aria-controls={show?'smart-results':undefined} onFocus={()=>setFocused(true)} onChange={e=>{setValue(e.target.value);setActive(-1);setFocused(true)}} onKeyDown={e=>{if(e.key==='Escape'){setFocused(false);setActive(-1)}else if(e.key==='ArrowDown'&&results.length){e.preventDefault();setFocused(true);setActive(i=>(i+1)%results.length)}else if(e.key==='ArrowUp'&&results.length){e.preventDefault();setActive(i=>(i<=0?results.length-1:i-1))}}}/>
    <button aria-label="Tìm kiếm" type="submit"><span className="search-icon" aria-hidden="true"/></button>
    {show&&<div className="smart-results" id="smart-results"><div className="smart-heading">Gợi ý sản phẩm</div>{results.length?results.map((item,i)=><IntentLink key={item.sku} className={'smart-result'+(active===i?' active':'')} href={item.href} onClick={()=>setFocused(false)}>{item.image&&<img src={item.image} alt="" width="48" height="48" decoding="async"/>}<span><b>{item.title}</b><small>{item.sku} · {item.category}</small></span></IntentLink>):<p>Chưa có kết quả phù hợp. Thử tên hoặc mã sản phẩm khác.</p>}<IntentLink className="smart-all" href={'/san-pham?q='+encodeURIComponent(value)} onClick={()=>setFocused(false)}>Xem tất cả kết quả →</IntentLink></div>}
  </Form>
}
export function ProductGallery({ photos, title, emptyLabel }: { photos: {src:string;label:string}[]; title:string; emptyLabel?:string }) {
  const [active,setActive]=useState(0)
  const item=photos[active]||photos[0]
  return <div className="detail-gallery"><div className="detail-photo">{item?<img src={item.src} alt={title+' – '+item.label} width="760" height="650" fetchPriority="high" decoding="async"/>:<span className="missing-image" role="status">{emptyLabel || "Đang cập nhật ảnh"}</span>}</div>{photos.length>1&&<div className="gallery-thumbs" aria-label="Ảnh sản phẩm">{photos.map((photo,i)=><button key={photo.src} type="button" aria-pressed={active===i} onClick={()=>setActive(i)}><img src={photo.src} alt="" width="64" height="64" loading="lazy" decoding="async"/><span>{photo.label}</span></button>)}</div>}</div>
}
export function PartFinder({ categories }: { categories:string[] }) {
  const [group,setGroup]=useState(categories[0]||'')
  const [model,setModel]=useState('')
  const router=useRouter()
  return <form className="panel parts-finder form-grid" onSubmit={e=>{e.preventDefault();router.push('/lien-he?noi-dung='+encodeURIComponent('Tôi cần tư vấn '+group+' cho dòng máy: '+model.trim()))}}><label>Loại linh kiện<select value={group} onChange={e=>setGroup(e.target.value)}>{categories.map(name=><option key={name}>{name}</option>)}</select></label><label>Dòng máy<input value={model} onChange={e=>setModel(e.target.value)} required placeholder="Ví dụ: iPhone 13 Pro Max"/></label><button className="button primary">Tìm linh kiện & hỏi giá</button></form>
}

export function FilterDisclosure({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return <div className={'filter-disclosure' + (open ? ' is-open' : '')}><button className="button secondary mobile-filter-toggle" type="button" aria-expanded={open} aria-controls="catalog-filter-panel" onClick={() => setOpen(value => !value)}>{open ? 'Ẩn bộ lọc' : 'Lọc sản phẩm'} <span aria-hidden="true">{open ? '−' : '+'}</span></button><div id="catalog-filter-panel">{children}</div></div>
}
type CompareItem = Pick<Product,'title'|'sku'|'slug'|'category'|'price'|'summary'|'compatibility'|'image'> & { colors:ColorOption[]; specs:Spec[] }
export function CatalogCompare({ products }: { products: CompareItem[] }) {
  const [open,setOpen]=useState(false)
  const [first,setFirst]=useState('')
  const [second,setSecond]=useState('')
  const [differences,setDifferences]=useState(false)
  if(products.length<2)return null
  const one=products.find(p=>p.slug===first),two=products.find(p=>p.slug===second)
  const value=(p:CompareItem,label:string)=>p.specs.find(s=>s.label===label)?.value||'Chưa có thông tin'
  const rows=one&&two?[
    ['Nhóm',one.category,two.category],['Mã sản phẩm',one.sku,two.sku],
    ...[...new Set([...one.specs.map(s=>s.label),...two.specs.map(s=>s.label)])].map(label=>[label,value(one,label),value(two,label)]),
    ['Màu sắc',one.colors.map(c=>c.name).join(', '),two.colors.map(c=>c.name).join(', ')],
    ['Tóm tắt',one.summary,two.summary],['Giá',one.price===null?'Liên hệ':money(one.price),two.price===null?'Liên hệ':money(two.price)]
  ]:[]
  return <section className="compare-panel panel" aria-label="So sánh sản phẩm">
    <div className="compare-header"><div><b>So sánh để chọn đúng mẫu</b><p>Đối chiếu thông số, màu sắc và giá của hai sản phẩm.</p></div><button type="button" className="button secondary" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?'Đóng so sánh':'So sánh sản phẩm'}</button></div>
    {open&&<div className="compare-body"><div className="compare-selects"><label>Sản phẩm 1<select value={first} onChange={e=>{setFirst(e.target.value);if(e.target.value===second)setSecond('')}}><option value="">Chọn mẫu</option>{products.map(p=><option key={p.slug} value={p.slug}>{p.title}</option>)}</select></label><label>Sản phẩm 2<select value={second} onChange={e=>setSecond(e.target.value)}><option value="">Chọn mẫu</option>{products.filter(p=>p.slug!==first).map(p=><option key={p.slug} value={p.slug}>{p.title}</option>)}</select></label></div>
      {one&&two&&<><div className="compare-guide"><p>Ô được tô nền là thông số khác nhau. Chọn theo công suất, kết nối và nhu cầu của anh/chị; giá và tồn kho cần được cửa hàng xác nhận nếu chưa niêm yết.</p><label className="check"><input type="checkbox" checked={differences} onChange={e=>setDifferences(e.target.checked)}/> Chỉ hiện điểm khác biệt</label></div><div className="compare-table-wrap"><table className="compare-table"><thead><tr><th>Tiêu chí</th>{[one,two].map(p=><th key={p.slug}>{p.image&&<img src={p.image} alt="" width="100" height="100"/>}{p.title}</th>)}</tr></thead><tbody>{rows.filter(([,a,b])=>!differences||a!==b).map(([label,a,b])=><tr key={label} className={a!==b?'compare-diff':undefined}><th scope="row">{label}</th><td>{a||'Chưa có thông tin'}</td><td>{b||'Chưa có thông tin'}</td></tr>)}<tr><th>Chi tiết</th>{[one,two].map(p=><td key={p.slug}><Link className="text-link" href={'/san-pham/'+p.slug}>Xem mẫu →</Link></td>)}</tr></tbody></table></div></>}
    </div>}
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
type QuoteProduct = { sku: string; title: string; slug: string; colors: ColorOption[]; image: string }
type QuoteLine = QuoteProduct & { quantity: number; color?: string }
export function ContactForm({ wholesale, inquiry, preview = false, products = [], initialSku, initialColor }: { wholesale: boolean; inquiry?: string; preview?: boolean; products?: QuoteProduct[]; initialSku?: string; initialColor?: string }) {
  const [key, setKey] = useState('')
  const [result, setResult] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [search, setSearch] = useState('')
  const [choice, setChoice] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [chosenColor,setChosenColor]=useState('')
  const [lines, setLines] = useState<QuoteLine[]>(() => {
    const found = products.find(item => item.sku === initialSku)
    return wholesale && found ? [{ ...found, quantity: 1, color: initialColor }] : []
  })
  const normalized = (value: string) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd')
  const choices = products.filter(item => normalized(item.title + ' ' + item.sku).split(/\s+/).length>0 && matchesSearch(normalized(item.title+' '+item.sku),search)).sort((a,b)=>a.title.localeCompare(b.title,'vi'))
  const picked=products.find(item=>item.sku===choice)
  const colorLabel=(product:QuoteProduct,key:string)=>product.colors.find(color=>color.key===key)?.name
  function add() {
    const product = products.find(item => item.sku === choice)
    if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 9999) return
    setLines(previous => {
      const exists = previous.find(item => item.sku === product.sku && (item.color||'') === chosenColor)
      return exists ? previous.map(item => item === exists ? { ...item, quantity: Math.min(9999, item.quantity + quantity) } : item) : [...previous, { ...product, quantity, color:chosenColor }]
    })
    setChoice(''); setChosenColor(''); setQuantity(1); setKey('')
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    const notes = String(fields.message ?? '').trim()
    const message = wholesale && lines.length ? lines.map(line => line.sku + ' — ' + line.title + (colorLabel(line,line.color||'') ? ' – màu '+colorLabel(line,line.color||'') : '') + ' × ' + line.quantity).join('\n') + (notes ? '\nGhi chú: ' + notes : '') : notes
    if (!wholesale && !message.trim()) { setError('Vui lòng nhập nội dung tư vấn.'); return }
    if (message.length > 2000) { setError('Danh sách quá dài. Vui lòng chia thành nhiều yêu cầu báo giá.'); return }
    if(preview){setResult('MÔ PHỎNG');return}
    const requestKey = key || crypto.randomUUID()
    setKey(requestKey)
    setBusy(true)
    setError('')
    try {
      const response = await post('contact', { ...fields, message, kind: wholesale ? 'wholesale' : 'support', key: requestKey })
      setResult(response.id)
    } catch (problem) { setError((problem as Error).message) } finally { setBusy(false) }
  }
  if (result) return <div className="notice" role="status"><b>{preview?'Kiểm thử hoàn tất – chưa gửi yêu cầu thật.':'Đã tiếp nhận yêu cầu.'}</b>{!preview&&<><br/>Mã liên hệ: {result}</>}<div className="actions"><Link className="button secondary" href="/san-pham">Tiếp tục xem sản phẩm</Link>{preview&&<button type="button" className="button secondary" onClick={()=>setResult('')}>Quay lại biểu mẫu</button>}</div></div>
  return <form id={wholesale ? "yeu-cau-bao-gia" : undefined} className="panel form-grid" onSubmit={submit} onChange={() => setKey('')}>
    <label>Họ tên<input required name="name" maxLength={120} autoComplete="name" placeholder="Tên người liên hệ" /></label>
    <label>Số điện thoại<input required name="phone" type="tel" minLength={8} maxLength={24} autoComplete="tel" placeholder="Số điện thoại hoặc Zalo" /></label>
    {wholesale && <div className="form-grid"><p className="filter-note">Chỉ cần họ tên và số điện thoại, cửa hàng sẽ liên hệ báo giá. Bạn có thể chọn sản phẩm bên dưới nếu muốn.</p><button className="button primary" disabled={busy}>{busy ? 'Đang gửi…' : preview ? 'Kiểm thử gửi yêu cầu ngay' : 'Gửi yêu cầu ngay'}</button></div>}
    {wholesale && products.length > 0 && <div className="quote-builder"><h2>Chọn sản phẩm cần báo giá (không bắt buộc)</h2>
      <label>Tìm tên, mã hàng<input type="search" value={search} onChange={e => { setSearch(e.target.value); setChoice('');setChosenColor('') }} placeholder="Ví dụ: Lensmate hoặc SLM-PB10-02" /></label>
      <div className="quote-pick"><label>Sản phẩm<select value={choice} onChange={e => {setChoice(e.target.value);setChosenColor('')}}><option value="">Chọn sản phẩm</option>{choices.map(p => <option value={p.sku} key={p.sku}>{p.title} ({p.sku})</option>)}</select></label>{!!picked?.colors.length&&<label>Màu sắc<select value={chosenColor} onChange={e=>setChosenColor(e.target.value)}><option value="">Chưa chọn / tư vấn</option>{picked.colors.map(color=><option key={color.key} value={color.key}>{color.name}</option>)}</select></label>}<label>Số lượng<input type="number" min="1" max="9999" value={quantity} onChange={e => setQuantity(Number(e.target.value))} /></label><button type="button" className="button primary" onClick={add} disabled={!choice || quantity < 1 || quantity > 9999 || !Number.isInteger(quantity)}>Thêm</button></div>
      {lines.length > 0 && <ul className="quote-lines">{lines.map((line,index) => <li key={line.sku + ':' + index}><div className="quote-line-product">{line.image&&<img src={line.image} alt="" width="54" height="54"/>}<div><strong>{line.title}</strong><small>{line.sku}</small>{line.colors.length>0&&<label className="quote-line-color"><span>Màu sắc</span><select aria-label={'Màu sắc '+line.title+' '+(index+1)} value={line.color||''} onChange={e=>setLines(prev=>prev.map((v,i)=>i===index?{...v,color:e.target.value}:v))}><option value="">Chưa chọn</option>{line.colors.map(color=><option key={color.key} value={color.key}>{color.name}</option>)}</select></label>}</div></div><label><span className="sr-only">Số lượng {line.title}</span><input type="number" min="1" max="9999" value={line.quantity} onChange={e => { const n = Number(e.target.value); if (Number.isInteger(n) && n >= 1 && n <= 9999) setLines(prev => prev.map((v,i) => i === index ? { ...v, quantity: n } : v)) }} /></label><button type="button" className="button secondary" aria-label={'Xóa ' + line.title} onClick={() => {setLines(prev => prev.filter((_,i) => i !== index)); setKey('')}}>Xóa</button></li>)}</ul>}
      <p className="quote-count" role="status">{lines.length} mẫu · {lines.reduce((sum,line) => sum + line.quantity,0)} sản phẩm</p>
    </div>}
    <label>{wholesale ? 'Ghi chú / mã hàng khác (không bắt buộc)' : 'Bạn cần hỗ trợ gì?'}<textarea required={!wholesale} name="message" rows={5} maxLength={2000} defaultValue={wholesale && lines.length ? '' : inquiry} placeholder={wholesale ? 'Yêu cầu thêm về màu, số lượng hoặc giao hàng...' : 'Mô tả sản phẩm hoặc dòng máy cần tư vấn'} /></label>
    {wholesale && <details className="birth-option"><summary>Thông tin nhận quà sinh nhật (không bắt buộc)</summary><label>Ngày sinh<input type="date" name="birthDate" autoComplete="bday" min="0001-01-01" max={todayInVietnam()} /></label></details>}
    {error && <p className="error" role="alert">{error}</p>}
    <p className="filter-note">Khi gửi yêu cầu, họ tên, số điện thoại và nội dung {wholesale ? 'báo giá' : 'tư vấn'} được chuyển đến cửa hàng (có thể qua Zalo nội bộ) để hỗ trợ bạn.</p>
    {preview && <p className="notice">Bản xem trước: nút gửi chỉ mô phỏng, không gửi dữ liệu đến cửa hàng.</p>}
    <button className="button primary" disabled={busy}>{busy ? 'Đang gửi…' : preview ? 'Kiểm thử gửi yêu cầu' : wholesale ? 'Gửi yêu cầu báo giá' : 'Gửi yêu cầu tư vấn'}</button>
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

type DetailPhoto = { src: string; label: string }
export type FastDetailRecord = {
  product: Pick<Product, 'id' | 'sku' | 'slug' | 'title' | 'price' | 'stock' | 'category' | 'variant'>
  variantKey: string
  summary: string
  compatibility: string
  keySpecs: Spec[]
  specs: Spec[]
  defaultPhotos: DetailPhoto[]
  colorPhotos: Record<string, string>
}

function resolveDetail(records: FastDetailRecord[], slug: string, color: string) {
  const route = records.find(entry => entry.product.slug === slug) || records[0]
  // A published SKU carrying this color is authoritative. Never substitute another color.
  const record = color ? records.find(entry => entry.variantKey === color) || route : route
  return { record, color: color || record.variantKey }
}

export function FastProductDetail({ records, colors, initialSlug, initialColor, preview }: {
  records: FastDetailRecord[]; colors: ColorOption[]; initialSlug: string; initialColor: string; preview: boolean
}) {
  const [selection, setSelection] = useState({ slug: initialSlug, color: initialColor })
  const [galleryIndex, setGalleryIndex] = useState(0)
  const [warm, setWarm] = useState(false)
  const [loaded, setLoaded] = useState<Record<string, boolean>>({})
  const [failed, setFailed] = useState<Record<string, boolean>>({})
  const { record, color } = resolveDetail(records, selection.slug, selection.color)
  const { product, keySpecs, specs } = record
  const selected = colors.find(option => option.key === color)
  const exact = selected ? record.colorPhotos[selected.key] : undefined
  const photos = selected ? exact ? [{ src: exact, label: 'Màu ' + selected.name }] : [] : record.defaultPhotos
  const activePhoto = photos[galleryIndex] || photos[0]
  const initial = resolveDetail(records, initialSlug, initialColor)
  const initialImage = colors.some(option => option.key === initial.color) ? initial.record.colorPhotos[initial.color] : initial.record.defaultPhotos[0]?.src
  const pool = [...new Set(records.flatMap(entry => [...entry.defaultPhotos.map(photo => photo.src), ...Object.values(entry.colorPhotos)]).filter(Boolean))]
  // Keep these image elements mounted. A color switch only toggles visibility, including no-store CMS images.
  const sources = [...new Set([activePhoto?.src, initialImage, ...(warm ? pool.slice(0, 12) : [])].filter((src): src is string => Boolean(src)))]
  const title = selected && !product.title.toLocaleLowerCase('vi').endsWith(selected.name.toLocaleLowerCase('vi'))
    ? product.title + ' màu ' + selected.name.toLocaleLowerCase('vi') : product.title
  const colorQuery = selected ? '&mau=' + encodeURIComponent(selected.key) : ''
  const inquiryHref = '/lien-he?san-pham=' + encodeURIComponent(product.slug) + colorQuery
  const wholesaleHref = '/ban-si?san-pham=' + encodeURIComponent(product.slug) + colorQuery
  useEffect(() => {
    // Start warming after hydration; the primary image retains high priority.
    setWarm(true)
    function restore() {
      const slug = decodeURIComponent(window.location.pathname.split('/').filter(Boolean).at(-1) || '')
      if (!records.some(entry => entry.product.slug === slug)) return
      const key = new URLSearchParams(window.location.search).get('mau') || ''
      setSelection({ slug, color: colors.some(option => option.key === key) ? key : '' })
      setGalleryIndex(0)
    }
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [records, colors])
  useEffect(() => { document.title = title + ' | Phụ Kiện 665' }, [title])

  function choose(event: MouseEvent<HTMLAnchorElement>, slug: string, key: string) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    const href = '/san-pham/' + encodeURIComponent(slug) + (key ? '?mau=' + encodeURIComponent(key) : '')
    setSelection({ slug, color: key })
    setGalleryIndex(0)
    if (window.location.pathname + window.location.search !== href) window.history.pushState(null, '', href)
  }
  return <>
    <div className="detail-grid">
      <div className="detail-gallery">
        <div className="detail-photo" aria-busy={Boolean(activePhoto && !loaded[activePhoto.src] && !failed[activePhoto.src])}>
          {sources.map(src => {
            const active = src === activePhoto?.src
            return <img key={src} src={src} alt={active ? title + ' – ' + (activePhoto?.label || '') : ''} width="760" height="650"
              fetchPriority={active ? 'high' : 'low'} loading="eager" decoding="async"
              ref={element => { if (element?.complete && element.naturalWidth) setLoaded(old => old[src] ? old : { ...old, [src]: true }) }}
              onLoad={() => setLoaded(old => old[src] ? old : { ...old, [src]: true })}
              onError={() => setFailed(old => old[src] ? old : { ...old, [src]: true })}
              style={{ display: active && !failed[src] ? undefined : 'none' }} aria-hidden={!active} />
          })}
          {!activePhoto || failed[activePhoto.src] ? <span className="missing-image" role="status">{selected ? 'Chưa có ảnh thực tế màu ' + selected.name : 'Đang cập nhật ảnh'}</span>
            : selection.slug !== initialSlug || selection.color !== initialColor ? !loaded[activePhoto.src] && <span className="missing-image" role="status">Đang tải ảnh {selected ? 'màu ' + selected.name : 'sản phẩm'}…</span> : null}
        </div>
        {photos.length > 1 && <div className="gallery-thumbs" aria-label="Ảnh sản phẩm">{photos.map((photo, i) => <button key={photo.src} type="button" aria-pressed={galleryIndex === i} onClick={() => setGalleryIndex(i)}><img src={photo.src} alt="" width="64" height="64" loading="lazy" decoding="async"/><span>{photo.label}</span></button>)}</div>}
      </div>
      <div className="detail-info">
        <span className="eyebrow">{product.category} · {product.sku}</span>
        <h1>{title}</h1><p className="detail-summary">{record.summary}</p>
        {keySpecs.length > 0 && <div className="detail-key-specs">{keySpecs.slice(0, 3).map(spec => <div key={spec.label}><small>{spec.label}</small><b>{spec.value}</b></div>)}</div>}
        {records.length > 1 && <div className="compatibility"><b>Chọn biến thể</b><nav className="variant-list" aria-label="Biến thể sản phẩm">{records.map(entry =>
          <a className="button secondary" key={entry.product.id} href={'/san-pham/' + entry.product.slug} aria-current={entry.product.id === product.id ? 'page' : undefined}
            onClick={event => choose(event, entry.product.slug, '')}>{entry.product.variant || entry.product.sku}</a>)}</nav></div>}
        {colors.length > 0 && <div className="compatibility color-select"><b>Chọn màu sắc{selected ? ': ' + selected.name : ''}</b><nav className="variant-list" aria-label="Màu sắc">{colors.map(option => {
          const target = records.find(entry => entry.variantKey === option.key)?.product.slug || selection.slug
          return <a className="button secondary" key={option.key} href={'/san-pham/' + target + '?mau=' + encodeURIComponent(option.key)} aria-current={selected?.key === option.key ? 'page' : undefined}
            onClick={event => choose(event, target, option.key)}><span className="swatch" style={{ background: option.swatch }} aria-hidden="true"/>{option.name}</a>
        })}</nav>{selected && !exact && <p className="color-photo-note">Chưa có ảnh thực tế của màu này. Liên hệ để xác nhận ảnh và tồn kho.</p>}</div>}
        <strong className="detail-price">{product.price === null ? 'Liên hệ để nhận giá' : money(product.price)}</strong>
        {product.price !== null && <p className="stock">{product.stock ? 'Còn ' + product.stock + ' sản phẩm' : 'Tạm hết hàng'}</p>}
        <div className="compatibility"><b>Tương thích và phân loại</b>{colors.length > 0 && <p>Màu catalogue: {colors.map(option => option.name).join(', ')}{selected ? ' · Đã chọn: ' + selected.name : ''}</p>}<p>{record.compatibility || 'Kiểm tra chuẩn kết nối và dòng thiết bị của bạn trước khi đặt.'}</p><Link prefetch={false} href={inquiryHref}>Hỏi về dòng máy <span aria-hidden="true">↗</span></Link></div>
        <div className="detail-actions">{product.price === null || selection.color ? <Link prefetch={false} className="button primary" href={inquiryHref}>{product.price === null ? 'Tư vấn & báo giá' : 'Tư vấn màu đã chọn'}</Link> : <AddToCart key={product.id} product={product} preview={preview}/>}<Link prefetch={false} className="button secondary" href={wholesaleHref}>Báo giá sỉ</Link></div>
        <div className="detail-assurance"><b>Hỗ trợ trực tiếp tại Phụ Kiện 665</b><div className="assurance-links"><Link prefetch={false} href={inquiryHref}>Tư vấn tương thích</Link><Link prefetch={false} href={inquiryHref}>Hỏi chính sách bảo hành</Link><Link prefetch={false} href="/tra-cuu">Tra cứu đơn hàng</Link></div><p>Giá, tồn kho, vận chuyển và bảo hành cần được xác nhận theo từng mẫu.</p></div>
      </div>
    </div>
    {specs.length > 0 && <article className="panel description"><h2>Thông tin sản phẩm</h2><dl className="spec-table">{specs.map((row,index) => <div key={index}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}</dl></article>}
  </>
}
