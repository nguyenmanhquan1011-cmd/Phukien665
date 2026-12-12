import Link from 'next/link'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import { AddToCart, Cart, CartNav, ContactForm, LegacyNavigation } from './shop-client'
import { demo, isReadOnlyPreview, siteOrigin, store } from '../lib/runtime'
import { money, normalize, orderLabel } from '../lib/model'
import type { Version } from '../lib/model'
import type { Product } from '../lib/store'
import { sectionNames } from '../lib/public-site'

export type Query = Record<string, string | string[] | undefined>
export const param = (query: Query, name: string) => typeof query[name] === 'string' ? query[name] : undefined
const categoryImages: Record<string, string> = {
  'Củ sạc': '/media/slm-pd65-01.jpg',
  'Cáp sạc': '/media/slm-pscl-06.jpg',
  'Tai nghe': '/media/slm-ep-edgas.jpg',
  'Sạc dự phòng': '/media/slm-pb10l-05.jpg',
  'Kính cường lực': '/media/kinh-cuong-luc.jpg',
  'Quạt cầm tay': '/media/slm-hf-cf03.jpg',
}
function categoryLink(category: string) { return '/san-pham?loai=' + encodeURIComponent(category) }
export function Brand() {
  return <Link className="brand" href="/" aria-label="Phụ Kiện 665, trang chủ">
    <Image src="/media/logo-665.png" alt="" width={105} height={70} className="brand-logo" />
  </Link>
}
export function Search({ query = '', compact = false }: { query?: string; compact?: boolean }) {
  return <form action="/san-pham" className={'search' + (compact ? ' compact' : '')} role="search">
    <label className="sr-only" htmlFor={compact ? 'search-top' : 'search-main'}>Tìm phụ kiện</label>
    <input name="q" id={compact ? 'search-top' : 'search-main'} type="search" defaultValue={query} placeholder="Tìm tên phụ kiện, SKU, dòng máy…" />
    <button aria-label="Tìm kiếm" type="submit"><span aria-hidden="true" className="search-icon" /></button>
  </form>
}
export function ShopFrame({ children }: { children: React.ReactNode }) {
  const approvedMenu = store().publicItems('menu').flatMap(item => {
    try {
      const url = new URL(item.body, siteOrigin())
      return url.origin === siteOrigin() && item.body.startsWith('/') ? [{ label: item.title, href: item.body }] : []
    } catch { return [] }
  })
  return <>
    <LegacyNavigation />
    <header className="shop-header">
      <div className="topline"><div className="wrap"><span>Phụ kiện điện thoại · Bán lẻ & bán sỉ</span><div><Link href="/lien-he">Hỗ trợ</Link><Link href="/tra-cuu">Tra cứu đơn</Link></div></div></div>
      <div className="head-main wrap"><Brand /><Search compact />{isReadOnlyPreview() ? <a className="cart-nav" href="https://phukien665.vercel.app">Cửa hàng hiện tại ↗</a> : <CartNav />}</div>
      <div className="nav-border"><nav className="navigation wrap" aria-label="Điều hướng cửa hàng">
        <Link href="/">Trang chủ</Link><Link href="/san-pham" className="nav-feature">Tất cả phụ kiện</Link>
        <Link href="/#danh-muc">Danh mục</Link><Link href="/khuyen-mai">Ưu đãi</Link><Link href="/linh-kien">Linh kiện</Link><Link href="/ban-si">Bán sỉ</Link><Link href="/lien-he">Liên hệ</Link>
        {approvedMenu.map(item => <Link key={item.href + item.label} href={item.href}>{item.label}</Link>)}
      </nav></div>
    </header>
    {isReadOnlyPreview() && <div className="demo-strip"><div className="wrap">Bản xem trước · Duyệt giao diện và danh mục</div></div>}
    {demo() && !isReadOnlyPreview() && <div className="demo-strip"><div className="wrap">Bản thử nghiệm · Giá, tồn kho, phí giao và đơn hàng là dữ liệu thử</div></div>}
    <main id="main">{children}</main>
    <footer className="shop-footer"><div className="wrap footer-grid">
      <div><Brand /><p>Phụ kiện công nghệ và linh kiện điện thoại.</p></div>
      <div><b>Mua sắm</b><Link href="/san-pham">Danh mục phụ kiện</Link><Link href="/khuyen-mai">Ưu đãi</Link><Link href="/bai-viet">Bài viết</Link></div>
      <div><b>Hỗ trợ</b><Link href="/lien-he">Liên hệ tư vấn</Link><Link href="/ban-si">Yêu cầu báo giá sỉ</Link><Link href="/tra-cuu">Tra cứu đơn hàng</Link></div>
      <div><b>Phụ Kiện 665</b>{!isReadOnlyPreview() && <Link href="/admin">Quản trị</Link>}</div>
    </div></footer>
  </>
}
export function Crumbs({ title, listing }: { title: string; listing?: boolean }) {
  return <nav className="crumbs" aria-label="Đường dẫn trang"><Link href="/">Trang chủ</Link><span aria-hidden="true">›</span>{listing && <><Link href="/san-pham">Phụ kiện</Link><span aria-hidden="true">›</span></>}<span aria-current="page">{title}</span></nav>
}
function ProductCard({ product }: { product: Product }) {
  return <article className="product-card"><Link className="product-media" href={'/san-pham/' + product.slug} tabIndex={-1} aria-hidden="true">
    {product.image ? <img src={product.image} alt="" width="320" height="260" loading="lazy" /> : <span className="missing-image">Đang cập nhật ảnh</span>}
  </Link><div className="product-text"><span className="eyebrow muted">{product.category}</span><h3><Link href={'/san-pham/' + product.slug}>{product.title}</Link></h3><small>{product.sku}</small>
    <div className="card-end"><strong>{product.price === null ? 'Liên hệ để nhận giá' : money(product.price)}</strong><Link aria-label={'Xem ' + product.title} tabIndex={-1} href={'/san-pham/' + product.slug}>↗</Link></div></div></article>
}
const showcases = ['slm-pd65g-01', 'slm-ep-edgas', 'slm-pscl-06', 'slm-pd65-01', 'slm-pb10l-05', 'slm-hf-cf03']
export function Home() {
  const products = store().products()
  const featured = showcases.flatMap(id => products.filter(product => product.id === id))
  const approved = store().publicItems('banner')
  const hero = approved.find(item => item.slug === 'trang-chu')
  const categories = [...new Set(products.map(product => product.category))]
    .sort((a, b) => Number(Boolean(categoryImages[b])) - Number(Boolean(categoryImages[a])))
    .slice(0, 6)
  const promo = approved.find(item => item.slug === 'uu-dai-trang-chu')
  return <>
    <section className="hero">
      <div className="hero-art"><img src={hero?.image || '/media/gold.jpg'} alt="" width="1450" height="816" fetchPriority="high" /></div>
      <div className="wrap hero-content">
        <span className="hero-kicker"><i />PHỤ KIỆN ĐIỆN THOẠI</span>
        <h1>{hero ? hero.title : <>Phụ kiện cho<br /><em>thiết bị của bạn.</em></>}</h1>
        <p>{hero?.summary || 'Tìm củ sạc, cáp, tai nghe và pin dự phòng theo dòng máy hoặc mã sản phẩm.'}</p>
        <Link className="button primary hero-button" href="/san-pham">Mua ngay <span aria-hidden="true">→</span></Link>
      </div>
    </section>
    <section className="shop-perks"><div className="wrap perk-grid">
      <Link href="/san-pham"><span aria-hidden="true">◎</span><b>Tìm theo mã SKU</b><small>Đối chiếu đúng mẫu</small></Link>
      <Link href="/tra-cuu"><span aria-hidden="true">⇢</span><b>Theo dõi đơn hàng</b><small>Tra cứu bằng liên kết riêng</small></Link>
      <Link href="/lien-he"><span aria-hidden="true">◇</span><b>Tư vấn tương thích</b><small>Hỗ trợ chọn theo dòng máy</small></Link>
      <Link href="/ban-si"><span aria-hidden="true">▦</span><b>Báo giá bán sỉ</b><small>Gửi yêu cầu theo số lượng</small></Link>
    </div></section>
    {categories.length > 0 && <section className="wrap home-categories" id="danh-muc">
      <div className="section-head"><h2>Khám phá danh mục</h2></div>
      <div className="category-grid">{categories.map(category => <Link className="category-card" key={category} href={categoryLink(category)}>
        {(() => {
          const image = categoryImages[category] || products.find(product => product.category === category && product.image)?.image
          return image ? <img src={image} alt="" width="190" height="132" loading="lazy" /> : <span className="missing-image">Đang cập nhật ảnh</span>
        })()}<strong>{category}</strong>
      </Link>)}</div>
    </section>}
    <div className="wrap"><Link className="promo" href={promo ? '/khuyen-mai/' + promo.slug : '/ban-si'}>
      {promo?.image && <img src={promo.image} width="230" height="115" alt="" loading="lazy" />}
      <div><span className="eyebrow">{promo ? 'ƯU ĐÃI' : 'DÀNH CHO CỬA HÀNG & ĐẠI LÝ'}</span><h2>{promo?.title || 'Phụ kiện cho đơn hàng sỉ'}</h2></div>
        <span className="button light">{promo ? 'Xem ưu đãi' : 'Yêu cầu báo giá'} <span aria-hidden="true">→</span></span>
    </Link></div>
    <section className="wrap home-products">
      <div className="section-head"><h2>Phụ kiện nổi bật</h2><Link className="text-link" href="/san-pham">Xem danh mục <span aria-hidden="true">→</span></Link></div>
      <div className="product-grid">{[...featured, ...products.filter(product => !showcases.includes(product.id))].slice(0, 6).map(product => <ProductCard product={product} key={product.id} />)}</div>
      {!products.length && <p>Danh mục đang được cập nhật.</p>}
    </section>
  </>
}
export function Catalog({ query }: { query: Query }) {
  const products = store().products()
  const q = param(query, 'q') ?? ''
  const cat = param(query, 'loai') ?? ''
  const device = param(query, 'may') ?? ''
  const max = param(query, 'gia') ?? ''
  const stock = param(query, 'ton') === '1'
  const sort = param(query, 'xep') ?? ''
  const raw = normalize(q.trim())
  const categories = [...new Set(products.map(product => product.category))].sort((a, b) => a.localeCompare(b, 'vi'))
  const shown = products.filter(product =>
    (!cat || product.category === cat) && (!device || normalize([product.title, product.compatibility, product.summary, product.body].join(' ')).includes(normalize(device))) &&
    (!stock || product.stock > 0) && (!max || (product.price !== null && product.price <= Number(max))) &&
    (!raw || raw.split(/\s+/).every(word => normalize([product.title, product.sku, product.compatibility, product.summary, product.body].join(' ')).includes(word))))
  if (sort === 'asc') shown.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity))
  if (sort === 'desc') shown.sort((a, b) => (b.price ?? -1) - (a.price ?? -1))
  return <div className="wrap inner"><Crumbs title="Phụ kiện" /><div className="page-heading"><h1>{cat || 'Tất cả phụ kiện'}</h1><p>{shown.length} sản phẩm{q ? ' cho “' + q + '”' : ''}</p></div>
    <div className="catalog-layout">
      <form className="filter panel" action="/san-pham">
        <h2>Bộ lọc</h2>
        <label>Tìm phụ kiện<input name="q" type="search" defaultValue={q} placeholder="Tên, SKU, dòng máy" /></label>
        <label>Loại phụ kiện<select name="loai" defaultValue={cat}><option value="">Tất cả</option>{categories.map(item => <option key={item}>{item}</option>)}</select></label>
        <label>Dòng máy<input name="may" placeholder="Ví dụ iPhone" defaultValue={device} /></label>
        <label>Giá tối đa<select name="gia" defaultValue={max}><option value="">Tất cả</option><option value="200000">200.000 ₫</option><option value="400000">400.000 ₫</option><option value="600000">600.000 ₫</option></select></label>
        <label>Sắp xếp<select name="xep" defaultValue={sort}><option value="">Mặc định</option><option value="asc">Giá thấp đến cao</option><option value="desc">Giá cao đến thấp</option></select></label>
        <label className="check"><input type="checkbox" name="ton" value="1" defaultChecked={stock} /> Chỉ hiện còn hàng</label>
        <button className="button primary">Áp dụng</button><Link href="/san-pham">Xóa bộ lọc</Link>
      </form>
      {shown.length ? <div className="product-grid">{shown.map(product => <ProductCard product={product} key={product.id} />)}</div> : <div className="empty"><h2>Chưa tìm thấy phụ kiện phù hợp</h2><p>Thử mã SKU hoặc bỏ bớt điều kiện lọc.</p><Link className="button secondary" href="/san-pham">Xem tất cả</Link></div>}
    </div></div>
}
function schema(data: object) { return JSON.stringify(data).replace(/</g, '\\u003c') }
export function ProductDetail({ product }: { product: Product }) {
  const currentUrl = siteOrigin() + '/san-pham/' + product.slug
  const variants = product.family ? store().products().filter(item => item.family === product.family) : []
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'Product', name: product.title, sku: product.sku,
    ...(product.summary && { description: product.summary }),
    ...(product.image && { image: new URL(product.image, siteOrigin()).toString() }),
    ...(!demo() && product.price !== null && { offers: { '@type': 'Offer', url: currentUrl, price: product.price, priceCurrency: 'VND', availability: 'https://schema.org/' + (product.stock ? 'InStock' : 'OutOfStock') } }),
  }
  return <div className="wrap inner"><Crumbs title={product.title} listing /><div className="detail-grid">
    <div className="detail-photo">{product.image ? <img src={product.image} alt={product.title} width="760" height="650" /> : <span className="missing-image">Đang cập nhật ảnh</span>}</div>
    <div className="detail-info"><span className="eyebrow">{product.category} · {product.sku}</span><h1>{product.title}</h1><p>{product.summary}</p>
      {variants.length > 1 && <div className="compatibility"><b>Chọn biến thể</b><nav className="variant-list" aria-label="Biến thể sản phẩm">{variants.map(item =>
        <Link className="button secondary" aria-current={item.id === product.id ? 'page' : undefined} key={item.id} href={'/san-pham/' + item.slug}>{item.variant || item.sku}</Link>)}</nav></div>}
      <strong className="detail-price">{product.price === null ? 'Liên hệ để nhận giá' : money(product.price)}</strong>
      {product.price !== null && <p className="stock">{product.stock ? 'Còn ' + product.stock + ' sản phẩm' : 'Tạm hết hàng'}</p>}
      <div className="compatibility"><b>Tương thích và phân loại</b><p>{product.compatibility || 'Kiểm tra chuẩn kết nối và dòng thiết bị của bạn trước khi đặt.'}</p><Link href="/lien-he">Hỏi về dòng máy <span aria-hidden="true">↗</span></Link></div>
      <AddToCart product={product} />
      <Link className="text-link" href="/ban-si">Yêu cầu báo giá sỉ</Link>
    </div>
  </div>
  {product.body && <article className="panel description"><h2>Thông tin sản phẩm</h2><p>{product.body}</p></article>}
  <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: schema(jsonLd) }} />
  <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: schema({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Trang chủ', item: siteOrigin() }, { '@type': 'ListItem', position: 2, name: 'Phụ kiện', item: siteOrigin() + '/san-pham' }, { '@type': 'ListItem', position: 3, name: product.title, item: currentUrl }] }) }} />
  </div>
}
export function PublicContent({ item }: { item: Version }) {
  return <div className="wrap inner"><Crumbs title={item.title} /><article className="long-content"><h1>{item.title}</h1>
    {item.summary && <p className="lede">{item.summary}</p>}{item.image && <img width="760" height="420" src={item.image} alt="" />}
    <p className="prose">{item.body}</p></article>
    {item.kind === 'article' && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: schema({ '@context': 'https://schema.org', '@type': 'Article', headline: item.title, description: item.summary, ...(item.image && { image: new URL(item.image, siteOrigin()).toString() }) }) }} />}
  </div>
}
export function PublicSection({ path, query }: { path: string[]; query: Query }) {
  const [section, token] = path
  const title = sectionNames[section]
  if (!title) notFound()
  const data = store()
  let content: React.ReactNode
  let heading = title
  if (isReadOnlyPreview() && ['gio-hang','thanh-toan','tra-cuu','ban-si','lien-he'].includes(section)) {
    content = <div className="panel"><p>Liên hệ và giao dịch tại cửa hàng đang hoạt động.</p><a className="button primary" href="https://phukien665.vercel.app">Mở cửa hàng ↗</a></div>
  } else if (section === 'gio-hang' || section === 'thanh-toan') content = <Cart areas={data.areas()} checkout={section === 'thanh-toan'} />
  else if (section === 'lien-he' || section === 'ban-si') content = <div className="contact-grid"><ContactForm wholesale={section === 'ban-si'} /><aside className="panel"><h2>{section === 'ban-si' ? 'Đặt theo số lượng' : 'Tra đúng phụ kiện'}</h2><p>{section === 'ban-si' ? 'Gửi danh sách mã hàng và số lượng. Nhân viên có thể tiếp nhận và phản hồi theo yêu cầu.' : 'Thêm mã phụ kiện hoặc dòng máy để cửa hàng xác định sản phẩm bạn đang tìm.'}</p></aside></div>
  else if (section === 'linh-kien') content = <div className="panel"><h2>Tìm linh kiện theo đời máy</h2><p>Gửi đời máy và mã linh kiện, nếu có, để được tư vấn.</p><Link className="button primary" href="/lien-he">Hỏi về linh kiện</Link></div>
  else if (section === 'tra-cuu') {
    const order = token ? data.tracking(token) : undefined
    if (token && !order) notFound()
    if (order) {
      if (param(query, 'dat') === '1') heading = 'Đã ghi nhận đơn hàng'
      content = <div className="panel tracking"><p>Giữ liên kết trang này để theo dõi đơn.</p><dl><dt>Mã đơn</dt><dd>{String(order.id)}</dd><dt>Trạng thái</dt><dd>{orderLabel[String(order.status)]}</dd><dt>Mã vận đơn</dt><dd>{String(order.waybill || 'Đang cập nhật')}</dd></dl><Link className="button secondary" href="/san-pham">Tiếp tục mua sắm</Link></div>
    } else content = <div className="panel"><h2>Dùng liên kết tra cứu riêng</h2><p>Liên kết xuất hiện trên trang xác nhận sau khi bạn đặt hàng.</p><Link className="text-link" href="/lien-he">Liên hệ nếu cần trợ giúp</Link></div>
  } else {
    const items = data.publicItems(section === 'bai-viet' ? 'article' : 'banner').filter(item => item.slug !== 'trang-chu')
    content = items.length ? <div className="article-grid">{items.map(item => <article className="panel" key={item.id}>{item.image && <img src={item.image} alt="" width="320" height="200" loading="lazy" />}<h2><Link href={'/' + section + '/' + item.slug}>{item.title}</Link></h2><p>{item.summary}</p></article>)}</div> : <div className="empty"><h2>{section === 'bai-viet' ? 'Bài viết đang được cập nhật' : 'Chưa có ưu đãi đang công khai'}</h2><Link className="button secondary" href="/san-pham">Xem phụ kiện</Link></div>
  }
  return <div className="wrap inner"><Crumbs title={title} /><div className="page-heading"><h1>{heading}</h1></div>{content}</div>
}
