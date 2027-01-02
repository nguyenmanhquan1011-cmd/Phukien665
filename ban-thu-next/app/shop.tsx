import Link from 'next/link'
import Form from 'next/form'
import { getImageProps } from 'next/image'
import { publicProducts, publicContent } from '../lib/storefront-data'
import { CategoryCarousel } from './category-carousel'
import type { CategoryItem } from './category-carousel'
import type { CategoryArtKind } from './category-art'
import { HomeProducts } from './home-products'
import { ProductTile } from './product-tile'
import { cleanSummary, compareSpecs, matchesSearch, normalizedSearch, searchRank, searchText, specRows } from '../lib/product-ui'
import { ArticleBody } from './article-body'
import { notFound } from 'next/navigation'
import { IntentLink, AddToCart, Cart, CartNav, ContactForm, ContactTicker, LegacyNavigation, FilterDisclosure, CatalogCompare, SmartSearch, FastProductDetail, PartFinder } from './shop-client'
import type { FastDetailRecord } from './shop-client'
import { demo, isReadOnlyPreview, siteOrigin, store } from '../lib/runtime'
import { contactBarSlug, isOfferBanner, money, orderLabel, slugify } from '../lib/model'
import type { Version } from '../lib/model'
import type { Product } from '../lib/store'
import { colorHref, colorPhoto, displayProductPhoto, productColorOptions } from '../lib/product-colors'
import { sectionNames } from '../lib/public-site'

const mobileHeroMedia = '(max-width: 860px)'

// Only optimize deployment-owned, public raster assets. CMS draft/media URLs stay untouched.
function publicImageSet(src: string, sizes: string) {
  if (!/^\/media\/(?:[\w-]+\/)*[\w.-]+\.(?:jpg|jpeg|png|webp)$/i.test(src)) return undefined
  return getImageProps({ src, alt: '', width: 2021, height: 778, sizes }).props.srcSet
}
const isDraft = () => isReadOnlyPreview() || process.env.VERCEL_ENV === 'preview'

export type Query = Record<string, string | string[] | undefined>
export const param = (query: Query, name: string) => typeof query[name] === 'string' ? query[name] : undefined
const categoryImages: Record<string, string> = {
  'Bộ sạc GaN': '/media/category-cutouts/gold.webp',
  'Bộ sạc': '/media/category-cutouts/kit.webp',
  'Củ sạc': '/media/category-cutouts/charger.webp',
  'Cáp sạc': '/media/category-cutouts/cable.webp',
  'Tai nghe': '/media/category-cutouts/earbuds.webp',
  'Sạc dự phòng': '/media/category-cutouts/powerbank.webp',
  'Kính cường lực': '/media/category-cutouts/glass.webp',
  'Quạt cầm tay': '/media/category-cutouts/fan.webp',
  'Tẩu sạc': '/media/category-cutouts/car.webp',
  'Phụ kiện khác': '/media/category-cutouts/tag.webp',
}
function categoryLink(category: string) { return '/san-pham?loai=' + encodeURIComponent(category) }
export function Brand() {
  return <IntentLink className="brand" href="/" aria-label="Phụ Kiện 665, trang chủ">
    <span className="brand-mark" aria-hidden="true">665</span><span className="brand-name">Phụ Kiện <b>665</b></span>
  </IntentLink>
}
export function Search({ query = '', compact = false }: { query?: string; compact?: boolean }) {
  return <Form prefetch={false} action="/san-pham" className={'search' + (compact ? ' compact' : '')} role="search">
    <label className="sr-only" htmlFor={compact ? 'search-top' : 'search-main'}>Tìm phụ kiện</label>
    <input name="q" id={compact ? 'search-top' : 'search-main'} type="search" defaultValue={query} placeholder="Tìm tên phụ kiện, SKU, dòng máy…" />
    <button aria-label="Tìm kiếm" type="submit"><span aria-hidden="true" className="search-icon" /></button>
  </Form>
}
export async function ShopFrame({ children, section = '', contactPreview }: { children: React.ReactNode; section?: string; contactPreview?: Version }) {
  const [banners, publishedProducts, menu] = await Promise.all([
    contactPreview ? Promise.resolve([contactPreview]) : publicContent('banner'), publicProducts(), publicContent('menu'),
  ])
  const contact = contactPreview ?? banners.find(item => item.slug === contactBarSlug)
  // Approved direct Zalo consultation number; independent of hotline order.
  const zaloPhone = '0842035888'
  const quotePage = section === 'ban-si'
  const quoteBanner = quotePage || !section
  const entries = publishedProducts.map(product=>({title:product.title,sku:product.sku,category:product.category,image:displayProductPhoto(product)||'',href:'/san-pham/'+product.slug,text:searchText(product,productColorOptions(product))}))
  const approvedMenu = menu.flatMap(item => {
    try {
      const url = new URL(item.body, siteOrigin())
      return url.origin === siteOrigin() && item.body.startsWith('/') ? [{ label: item.title, href: item.body }] : []
    } catch { return [] }
  })
  const navigation = [
    { label: 'Trang chủ', href: '/' }, { label: 'Tất cả phụ kiện', href: '/san-pham' },
    { label: 'Danh mục', href: section ? '/#danh-muc' : '#danh-muc' }, { label: 'Ưu đãi', href: '/khuyen-mai' },
    { label: 'Linh kiện', href: '/linh-kien' }, { label: 'Bán sỉ', href: '/ban-si' },
    { label: 'Liên hệ', href: '/lien-he' }, { label: 'Bài viết', href: '/bai-viet' }, ...approvedMenu.filter(item => !['/','/san-pham','/#danh-muc','/khuyen-mai','/linh-kien','/ban-si','/lien-he','/bai-viet'].includes(item.href)),
  ]
  return <>
    <LegacyNavigation />
    <header className="shop-header">
      <div className="topline"><div className="wrap">
        {contact?.summary ? <ContactTicker address={contact.summary} hotline={contact.body.trim().replace(/\s*\n\s*/g, ' và ')} />
          : <span>Phụ kiện điện thoại · Bán lẻ & bán sỉ</span>}
        <div className="topline-links"><Link prefetch={false} href="/lien-he">Hỗ trợ</Link><Link prefetch={false} href="/tra-cuu">Tra cứu đơn</Link></div>
      </div></div>
      <div className="head-main wrap"><Brand /><SmartSearch entries={entries}/><div className="header-actions"><CartNav /><details className="mobile-menu"><summary aria-label="Mở menu">☰</summary><div className="mobile-menu-panel">{navigation.map(item=><IntentLink key={item.href+item.label} href={item.href}>{item.label}</IntentLink>)}</div></details></div></div>
      <div className="nav-border"><nav className="navigation wrap" aria-label="Điều hướng cửa hàng">
        {navigation.map(item => <IntentLink key={item.href + item.label} href={item.href} aria-current={item.href === '/' + section ? 'page' : undefined}>{item.label}</IntentLink>)}
      </nav></div>
    </header>
    {isDraft() && <div className="demo-strip"><div className="wrap">Bản xem trước · Duyệt giao diện và danh mục</div></div>}
    {demo() && !isReadOnlyPreview() && <div className="demo-strip"><div className="wrap">Bản thử nghiệm · Giá, tồn kho, phí giao và đơn hàng là dữ liệu thử</div></div>}
    {!['thanh-toan','gio-hang','tra-cuu'].includes(section) && <section className={'consult-banner' + (quoteBanner ? ' consult-banner-quote-page' : '')} aria-label={quoteBanner ? 'Báo giá và liên hệ Zalo' : 'Tư vấn và báo giá'}>
      <div className="wrap consult-banner-inner">
        <div className="consult-banner-copy"><strong>{quoteBanner ? 'Cần báo giá sản phẩm?' : 'Cần tư vấn chọn mẫu?'}</strong><span>{quoteBanner ? 'Chọn sản phẩm và số lượng để nhận báo giá.' : 'Hỏi giá lẻ, giá sỉ và chọn đúng phụ kiện.'}</span></div>
        <div className="consult-banner-actions">
          {!quoteBanner && <Link prefetch={false} className="consult-cta consult-advice" href="/lien-he"><span className="consult-icon" aria-hidden="true">?</span><span>Tư vấn chọn mẫu</span></Link>}
          {quotePage ? <a className="consult-cta consult-quote consult-quote-beat" href="#yeu-cau-bao-gia"><span className="consult-icon" aria-hidden="true">₫</span><span>Yêu cầu báo giá</span></a> : <Link prefetch={false} className={'consult-cta consult-quote' + (quoteBanner ? ' consult-quote-beat' : '')} href="/ban-si"><span className="consult-icon" aria-hidden="true">₫</span><span>Yêu cầu báo giá</span></Link>}
          {zaloPhone ? <a className="consult-cta consult-zalo" href={'https://zalo.me/' + zaloPhone} target="_blank" rel="noopener noreferrer" aria-label={'Chat Zalo cửa hàng ' + zaloPhone + ' (mở cửa sổ mới)'}><span className="consult-icon consult-chat-icon" aria-hidden="true">Zalo</span><span>Chat Zalo <small>{zaloPhone}</small></span></a> : <Link prefetch={false} className="consult-cta consult-zalo" href="/lien-he"><span className="consult-icon consult-chat-icon" aria-hidden="true">Zalo</span><span>Liên hệ Zalo</span></Link>}
        </div>
      </div>
    </section>}
    <main id="main">{children}</main>
    <nav className="mobile-dock" aria-label="Điều hướng nhanh">{[{ href: "/", label: "Trang chủ", icon: "home" }, { href: "/san-pham", label: "Danh mục", icon: "grid" }, { href: "/gio-hang", label: "Giỏ hàng", icon: "cart" }, { href: "/ban-si", label: "Báo giá", icon: "box" }, { href: "/lien-he", label: "Tư vấn", icon: "message" }].map(item => <IntentLink key={item.href} href={item.href} className={item.icon === "message" ? "dock-consult" : item.icon === "box" ? "dock-quote" : undefined} aria-current={item.href === "/" + section ? "page" : undefined}><span className={"dock-icon dock-" + item.icon} aria-hidden="true" /><span>{item.label}</span></IntentLink>)}</nav>
    {!section ? <footer className="storefront-footer">
      <div className="wrap footer-grid">
        <div><Brand />{contact?.summary && <p>{contact.summary}</p>}</div>
        <div><b>Mua sắm</b><Link prefetch={false} href="/san-pham">Tất cả phụ kiện</Link><Link prefetch={false} href="/linh-kien">Linh kiện</Link><Link prefetch={false} href="/khuyen-mai">Ưu đãi</Link><Link prefetch={false} href="/bai-viet">Bài viết</Link></div>
        <div><b>Hỗ trợ khách hàng</b><Link prefetch={false} href="/tra-cuu">Tra cứu đơn hàng</Link><Link prefetch={false} href="/lien-he">Tư vấn chọn phụ kiện</Link><Link prefetch={false} href="/ban-si">Yêu cầu báo giá sỉ</Link></div>
        <div><b>Liên hệ cửa hàng</b>
          {contact?.body.match(/\b0(?:[ .]?\d){9}\b/g)?.map(phone =>
            <a className="footer-phone" key={phone} href={'tel:' + phone.replace(/\D/g, '')}>{phone}</a>)}
          <Link prefetch={false} href="/lien-he">Liên hệ trực tuyến</Link>
        </div>
      </div>
      <div className="wrap footer-bottom"><span>© {new Date().getFullYear()} Phụ Kiện 665</span>
        {!isReadOnlyPreview() && <Link prefetch={false} href="/admin">Quản trị</Link>}
      </div>
    </footer> : <footer className="shop-footer"><div className="wrap footer-grid">
      <div><Brand /><p>Phụ kiện công nghệ và linh kiện điện thoại.</p></div>
      <div><b>Mua sắm</b><Link prefetch={false} href="/san-pham">Danh mục phụ kiện</Link><Link prefetch={false} href="/linh-kien">Linh kiện</Link><Link prefetch={false} href="/khuyen-mai">Ưu đãi</Link><Link prefetch={false} href="/bai-viet">Bài viết</Link></div>
      <div><b>Hỗ trợ</b><Link prefetch={false} href="/lien-he">Liên hệ tư vấn</Link><Link prefetch={false} href="/ban-si">Yêu cầu báo giá sỉ</Link><Link prefetch={false} href="/tra-cuu">Tra cứu đơn hàng</Link></div>
      <div><b>Liên hệ cửa hàng</b>{contact?.summary && <p>{contact.summary}</p>}{contact?.body.match(/\b0(?:[ .]?\d){9}\b/g)?.map(phone => <a key={phone} href={"tel:" + phone.replace(/\D/g, "")}>{phone}</a>)}{!isReadOnlyPreview() && <Link prefetch={false} href="/admin">Quản trị</Link>}</div>
    </div></footer>}
  </>
}
export function Crumbs({ title, listing }: { title: string; listing?: boolean }) {
  return <nav className="crumbs" aria-label="Đường dẫn trang"><Link prefetch={false} href="/">Trang chủ</Link><span aria-hidden="true">›</span>{listing && <><Link prefetch={false} href="/san-pham">Phụ kiện</Link><span aria-hidden="true">›</span></>}<span aria-current="page">{title}</span></nav>
}
function ProductCard({ product }: { product: Product }) {
  return <ProductTile item={{ title:product.title,sku:product.sku,category:product.category,summary:cleanSummary(product.summary,product.sku),price:product.price,image:displayProductPhoto(product),href:'/san-pham/'+product.slug,colors:productColorOptions(product) }}/>
}
const lensmateImage = '/media/lensmate-do-cutout.webp'
const nanoTitle = 'Củ sạc Salaman Nano E3C 20W'
const showcases: Record<string, string> = {
  'slm-hf-cf03': 'fan',
  // Same approved product cutouts as the homepage carousel; leave the catalogue images intact.
  'slm-pd65g-01': 'gold',
  'slm-ep-edgas': 'earbuds',
}
export async function Home({ preview }: { preview?: Version }) {
  const [products, approved] = await Promise.all([publicProducts(), publicContent('banner')])
  const hero = preview?.slug === 'trang-chu' ? preview : approved.find(item => item.slug === 'trang-chu')
  const showSampleArt = demo() || isReadOnlyPreview()
  const heroImage = hero?.image || (showSampleArt ? '/media/accessories-hero.jpg' : '')
  const mobileImage = hero?.image && hero.mobileImage
  const productGroups = Map.groupBy(products, product => product.category)
  const categories = [...new Set([...Object.keys(categoryImages), ...productGroups.keys()])]
    .filter(category => productGroups.has(category))
  // Homepage presentation only: leave the product catalogue, inventory and URLs intact.
  const categoryOrbit = (category: string): CategoryItem | undefined =>
    productGroups.has(category) ? { name: category, href: categoryLink(category), image: categoryImages[category], count: productGroups.get(category)?.length ?? 0 } : undefined
  const productOrbit = (id: string, name: string, category: string, image?: string, art?: CategoryArtKind, query = ''): CategoryItem | undefined => {
    const product = products.find(item => item.id === id || item.slug === id)
    if (!product && !productGroups.has(category)) return undefined
    return { name, href: product ? '/san-pham/' + product.slug + query : categoryLink(category), image, art }
  }
  const orbitItems = [
    categoryOrbit('Bộ sạc GaN'),
    productOrbit('slm-hf-cfp02', 'Quạt cầm tay', 'Quạt cầm tay', undefined, 'fan-original'),
    categoryOrbit('Cáp sạc'),
    productOrbit('slm-pb10-02', 'SDP Lensmate tím', 'Sạc dự phòng', '/media/category-cutouts/lensmate-purple.webp', undefined, '?mau=tim'),
    categoryOrbit('Tai nghe'),
    productOrbit('slm-bp10-01', 'SDP AirFan PRO xanh', 'Sạc dự phòng', '/media/category-cutouts/airfan-blue.webp'),
    categoryOrbit('Kính cường lực'),
    productOrbit('slm-hf-cf03', 'Quạt cầm tay Salaman', 'Quạt cầm tay', '/media/category-cutouts/fan.webp'),
    productOrbit('slm-pd30-06', 'Củ sạc 30W đen', 'Củ sạc', '/media/category-cutouts/charger-30w-black.webp', undefined, '?mau=den'),
    productOrbit('slm-pb10-02', 'SDP Lensmate đỏ', 'Sạc dự phòng', undefined, 'lensmate-red', '?mau=do'),
  ].filter((item): item is CategoryItem => item !== undefined)
  // Additional catalogue groups can still be discovered without returning removed display items.
  const represented = new Set(['Bộ sạc GaN', 'Bộ sạc', 'Củ sạc', 'Cáp sạc', 'Tai nghe', 'Sạc dự phòng', 'Kính cường lực', 'Quạt cầm tay', 'Tẩu sạc', 'Phụ kiện khác'])
  for (const category of categories) {
    if (!represented.has(category)) {
      const item = categoryOrbit(category)
      if (item) orbitItems.push(item)
    }
  }
  const categoryShortcuts = ['Củ sạc', 'Sạc dự phòng'].filter(category => categories.includes(category))
  const promo = preview?.slug === 'uu-dai-trang-chu' ? preview : approved.find(item => item.slug === 'uu-dai-trang-chu')
  const filters = ['Bộ sạc', 'Củ sạc', 'Cáp sạc', 'Tai nghe', 'Sạc dự phòng', 'Quạt cầm tay'].filter(name => productGroups.has(name))
  const catalogCards = products.map(({ id, title, slug, sku, category, image, price, summary, compatibility }) => ({
    id, title, sku, category, price, summary: cleanSummary(summary,sku), colors: productColorOptions({ id, sku, compatibility }), href: '/san-pham/' + slug,
    image: showcases[id] ? '/media/category-cutouts/' + showcases[id] + '.webp' : displayProductPhoto({id,image}),
    art: id === 'slm-pd30-06' ? 'white30' as const : id === 'slm-hf-cfp02' ? 'fan-original' as const : undefined,
  }))
  const nano = catalogCards.find(item => item.sku === 'SLM-WC-E3C-W')
  const lensmate = catalogCards.find(item => item.id === 'slm-pb10-02')
  const featured = [
    ...['slm-pd65g-01', 'slm-ep-edgas', 'slm-pscl-06'].map(id => catalogCards.find(item => item.id === id)),
    nano && { ...nano, title: nanoTitle },
    lensmate && { ...lensmate, title: lensmate.title + ' màu đỏ', image: lensmateImage, art: 'lensmate-red' as const, href: lensmate.href + '?mau=do' },
    catalogCards.find(item => item.id === 'slm-hf-cf03'),
  ].filter(item => item !== undefined)
  const ordered = [...featured, ...catalogCards.filter(item => !featured.some(card => card.id === item.id))]
  const cards = [...new Set([...ordered.slice(0, 6), ...filters.flatMap(name =>
    ordered.filter(item => item.category === name).slice(0, 6))])]
  const more = ['Bộ sạc', 'Kính cường lực', 'Tẩu sạc', 'Phụ kiện khác'].filter(name => productGroups.has(name))
  return <>
    <section className={'hero' + (mobileImage ? ' hero-scene' : '')}>
      <div className={'wrap hero-layout' + (heroImage ? ' hero-with-image' : '')}>
        <div className="hero-content">
          <span className="hero-kicker"><i />PHỤ KIỆN ĐIỆN THOẠI</span>
          <h1>{hero ? hero.title : showSampleArt ? <>Phụ kiện chuẩn.<br /><em>Chọn đúng gu.</em></> : <>Phụ kiện cho<br /><em>thiết bị của bạn.</em></>}</h1>
          {!mobileImage && <p>{hero?.summary || 'Tìm củ sạc, cáp, tai nghe và pin dự phòng theo dòng máy hoặc mã sản phẩm.'}</p>}
          <div className="actions"><Link prefetch={false} className="button primary hero-button" href="/san-pham">Khám phá phụ kiện <span aria-hidden="true">→</span></Link>
            <Link prefetch={false} className="hero-secondary hero-quote" href="/ban-si">Nhận báo giá sỉ <span aria-hidden="true">↗</span></Link></div>
        </div>
        {heroImage && <picture className={'hero-art' + (!hero?.image ? ' sample' : '')}>
          {mobileImage && <source media={mobileHeroMedia} srcSet={publicImageSet(mobileImage, '100vw') || mobileImage} sizes="100vw" />}
          <img src={heroImage} srcSet={publicImageSet(heroImage, '(max-width: 1280px) 100vw, 1280px')} sizes="(max-width: 1280px) 100vw, 1280px" alt={hero?.body || ''} fetchPriority="high" decoding="async" />
        </picture>}
        {mobileImage && <div className="hero-scene-message">
          {hero?.summary && <p>{hero.summary.split(/(?<=[.!?])\s+/).map((line, index) => <span key={index}>{line}</span>)}</p>}
          <Link prefetch={false} className="hero-secondary hero-consult" href="/lien-he">Tư vấn chọn mẫu <span aria-hidden="true">↗</span></Link>
        </div>}
      </div>
    </section>
    <section className="shop-perks"><div className="wrap perk-grid">
      <Link prefetch={false} href="/san-pham"><span aria-hidden="true">◎</span><b>Tìm theo mã SKU</b><small>Đối chiếu đúng mẫu</small></Link>
      <Link prefetch={false} href="/tra-cuu"><span aria-hidden="true">⇢</span><b>Theo dõi đơn hàng</b><small>Tra cứu bằng liên kết riêng</small></Link>
      <Link prefetch={false} href="/lien-he"><span aria-hidden="true">◇</span><b>Tư vấn tương thích</b><small>Hỗ trợ chọn theo dòng máy</small></Link>
      <Link prefetch={false} href="/ban-si"><span aria-hidden="true">▦</span><b>Báo giá bán sỉ</b><small>Gửi yêu cầu theo số lượng</small></Link>
    </div></section>
    {orbitItems.length > 0 && <section className="wrap home-categories" aria-labelledby="category-heading">
      <span className="category-brand-watermark" aria-hidden="true">Phụ Kiện 665</span>
      <div className="category-heading"><h2 id="category-heading">Khám phá bộ sưu tập</h2>
        <div className="category-heading-actions">
          {categoryShortcuts.map(category => <Link prefetch={false} key={category} className="category-all category-shortcut" href={categoryLink(category)}>{category}</Link>)}
          <Link prefetch={false} className="category-all" href="/san-pham">Tất cả phụ kiện <span aria-hidden="true">↗</span></Link>
        </div>
      </div>
      <CategoryCarousel items={orbitItems} />
    </section>}
    {categories.length > 0 && <section className="wrap quick-categories" id="danh-muc" aria-labelledby="quick-category-heading"><div className="section-head"><h2 id="quick-category-heading">Mua theo danh mục</h2><Link prefetch={false} className="text-link" href="/san-pham">Xem tất cả →</Link></div><div className="quick-category-grid">{categories.map(name => <Link prefetch={false} key={name} href={categoryLink(name)}>{categoryImages[name] ? <img src={categoryImages[name]} alt="" width="100" height="100" loading="lazy" decoding="async" /> : <span className="quick-category-fallback" aria-hidden="true">＋</span>}<strong>{name}</strong><small>{productGroups.get(name)?.length} sản phẩm</small></Link>)}</div><div className="mobile-secondary-links"><Link prefetch={false} href="/linh-kien">Linh kiện</Link><Link prefetch={false} href="/khuyen-mai">Ưu đãi</Link><Link prefetch={false} href="/bai-viet">Bài viết</Link><Link prefetch={false} href="/tra-cuu">Tra cứu đơn</Link></div></section>}
    <HomeProducts products={cards} categories={filters} />
    <div className="wrap home-promo"><Link prefetch={false} className="storefront-offer" href={promo ? '/khuyen-mai/' + promo.slug : '/ban-si'}>
      <div className="offer-copy">
        <span className="eyebrow">{promo ? 'ƯU ĐÃI' : 'DÀNH CHO CỬA HÀNG & ĐẠI LÝ'}</span>
        <h2>{promo?.title || 'Phụ kiện cho đơn hàng sỉ'}</h2>
        <span className="button">{promo ? 'Xem ưu đãi' : 'Yêu cầu báo giá'} <span aria-hidden="true">→</span></span>
      </div>
      {promo?.image ? <img className="offer-image" src={promo.image} width="1900" height="633" alt="" loading="lazy" decoding="async" />
        : <div className="offer-products" aria-hidden="true">
          {['Bộ sạc GaN', 'Cáp sạc', 'Tai nghe'].map(name => <img key={name} src={categoryImages[name]} alt="" width="180" height="180" loading="lazy" decoding="async" />)}
        </div>}
    </Link></div>
    {more.length > 0 && <section className="wrap more-accessories">
      <h2>Khám phá thêm</h2>
      <div>{more.map(name => <Link prefetch={false} key={name} href={categoryLink(name)}>
        <div><h3>{name}</h3><span>{productGroups.get(name)?.length} sản phẩm <span aria-hidden="true">→</span></span></div>
        <img src={categoryImages[name]} alt="" width="100" height="100" loading="lazy" decoding="async" />
      </Link>)}</div>
    </section>}
  </>
}
export async function Catalog({ query }: { query: Query }) {
  const products = await publicProducts()
  const q = param(query, 'q') ?? ''
  const cat = param(query, 'loai') ?? ''
  const device = param(query, 'may') ?? ''
  const hasPrices = products.some(product => product.price !== null)
  const max = hasPrices ? param(query, 'gia') ?? '' : ''
  const feature = param(query, 'tinh-nang') ?? ''
  const stock = param(query, 'ton') === '1'
  const sort = param(query, 'xep') ?? ''
  const shade = param(query,'mau') ?? ''
  const power = param(query,'cong-suat') ?? ''
  const capacity = param(query,'dung-luong') ?? ''
  const indexed = new Map(products.map(product=>[product.id,searchText(product,productColorOptions(product))]))
  const searchable = (product:Product)=>indexed.get(product.id)||''
  const allColors = [...new Map(products.flatMap(product=>productColorOptions(product)).map(color=>[color.key,color])).values()]
  const powerOptions = ['10W','18W','20W','22,5W','27W','30W','35W','55W','60W','65W','100W'].filter(v=>products.some(p=>hasUnit(searchable(p),v)))
  const capacityOptions = ['10000mAh','20000mAh','30000mAh'].filter(v=>products.some(p=>hasUnit(searchable(p),v)))
  function hasUnit(text:string,value:string){return text.includes(normalizedSearch(value).toLowerCase()) && new RegExp('(^|[^0-9])'+normalizedSearch(value).replace(/[.,]/g,'[.,]')+'(?![a-z0-9])','i').test(text)}
  const categories = [...new Set(products.map(product => product.category))].sort((a, b) => a.localeCompare(b, 'vi'))
  const shown = products.filter(product =>
    (!cat || product.category === cat) && matchesSearch(searchable(product),device) && matchesSearch(searchable(product),feature) && (!shade||productColorOptions(product).some(color=>color.key===shade)) && (!power||(powerOptions.includes(power)&&hasUnit(searchable(product),power))) && (!capacity||(capacityOptions.includes(capacity)&&hasUnit(searchable(product),capacity))) &&
    (!stock || product.stock > 0) && (!max || (product.price !== null && product.price <= Number(max))) &&
    matchesSearch(searchable(product),q))
  if(q&&!sort) shown.sort((a,b)=>searchRank({title:b.title,sku:b.sku,category:b.category,text:searchable(b)},q)-searchRank({title:a.title,sku:a.sku,category:a.category,text:searchable(a)},q))
  if (hasPrices && sort === 'asc') shown.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity))
  if (hasPrices && sort === 'desc') shown.sort((a, b) => (b.price ?? -1) - (a.price ?? -1))
  // Render a bounded page of cards and keep comparison across every matching product.
  const pageSize = 18
  const pageCount = Math.max(1, Math.ceil(shown.length / pageSize))
  const requestedPage = Number.parseInt(param(query, 'trang') || '1', 10) || 1
  const page = Math.max(1, Math.min(pageCount, requestedPage))
  const visibleProducts = shown.slice((page - 1) * pageSize, page * pageSize)
  const pageHref = (value: number) => {
    const params = new URLSearchParams()
    for (const [key, val] of Object.entries(query)) {
      if (key !== 'trang' && typeof val === 'string' && val) params.set(key, val)
    }
    if (value > 1) params.set('trang', String(value))
    return '/san-pham' + (params.size ? '?' + params.toString() : '')
  }
  return <div className="wrap inner"><Crumbs title="Phụ kiện" /><div className="page-heading"><h1>{cat || 'Tất cả phụ kiện'}</h1><p>{shown.length} sản phẩm{q ? ' cho “' + q + '”' : ''}{pageCount > 1 && ` · Trang ${page}/${pageCount}`}</p></div>
    <div className="catalog-layout">
      <FilterDisclosure><Form key={JSON.stringify(query)} prefetch={false} className="filter panel" action="/san-pham">
        <h2>Bộ lọc</h2>
        <label>Tìm phụ kiện<input name="q" type="search" defaultValue={q} placeholder="Tên, SKU, dòng máy" /></label>
        <label>Loại phụ kiện<select name="loai" defaultValue={cat}><option value="">Tất cả</option>{categories.map(item => <option key={item}>{item}</option>)}</select></label>
        <label>Dòng máy<input name="may" placeholder="Ví dụ iPhone" defaultValue={device} /></label>
        <label>Đặc tính<input name="tinh-nang" placeholder="Ví dụ: USB-C, GaN" defaultValue={feature} /></label>
        <label>Màu sắc<select name="mau" defaultValue={shade}><option value="">Tất cả màu</option>{allColors.map(color=><option key={color.key} value={color.key}>{color.name}</option>)}</select></label>
        <label>Công suất<select name="cong-suat" defaultValue={power}><option value="">Tất cả công suất</option>{powerOptions.map(value=><option key={value}>{value}</option>)}</select></label>
        <label>Dung lượng<select name="dung-luong" defaultValue={capacity}><option value="">Tất cả dung lượng</option>{capacityOptions.map(value=><option key={value} value={value}>{Number.parseInt(value).toLocaleString('vi-VN')} mAh</option>)}</select></label>
        {hasPrices ? <><label>Giá tối đa<select name="gia" defaultValue={max}><option value="">Tất cả</option><option value="200000">200.000 ₫</option><option value="400000">400.000 ₫</option><option value="600000">600.000 ₫</option></select></label><label>Sắp xếp<select name="xep" defaultValue={sort}><option value="">Mặc định</option><option value="asc">Giá thấp đến cao</option><option value="desc">Giá cao đến thấp</option></select></label></> : <p className="filter-note">Giá đang được cung cấp theo yêu cầu. <Link prefetch={false} className="text-link" href="/ban-si">Nhận báo giá</Link></p>}
        <label className="check"><input type="checkbox" name="ton" value="1" defaultChecked={stock} /> Chỉ hiện còn hàng</label>
        <button className="button primary">Áp dụng</button><Link prefetch={false} href="/san-pham">Xóa bộ lọc</Link>
      </Form></FilterDisclosure>
      <div className="catalog-results">{shown.length ? <><CatalogCompare products={shown.map(product=>({title:product.title,sku:product.sku,slug:product.slug,category:product.category,price:product.price,summary:cleanSummary(product.summary,product.sku),compatibility:product.compatibility,image:displayProductPhoto(product),colors:productColorOptions(product),specs:compareSpecs(product.body)}))} /><div className="product-grid">{visibleProducts.map(product => <ProductCard product={product} key={product.id} />)}</div>{pageCount > 1 && <nav className="catalog-pagination" aria-label="Phân trang sản phẩm">{page > 1 && <Link prefetch={false} href={pageHref(page - 1)} className="button secondary">‹ Trước</Link>}{Array.from({length:pageCount},(_,i)=>i+1).filter(i=>i===1||i===pageCount||Math.abs(i-page)<=1).map(i=><Link prefetch={false} key={i} className={'button secondary'+(page===i?' is-current':'')} href={pageHref(i)} aria-current={page===i?'page':undefined} aria-label={'Trang '+i}>{i}</Link>)}{page < pageCount && <Link prefetch={false} href={pageHref(page + 1)} className="button secondary">Sau ›</Link>}</nav>}</> : <div className="empty"><h2>Chưa tìm thấy phụ kiện phù hợp</h2><p>Thử tên sản phẩm, mã SKU hoặc bỏ bớt điều kiện lọc.</p><div className="actions"><Link prefetch={false} className="button secondary" href="/san-pham">Xóa bộ lọc</Link><Link prefetch={false} className="button primary" href="/lien-he">Nhờ tư vấn</Link></div></div>}</div>
    </div></div>
}
function schema(data: object) { return JSON.stringify(data).replace(/</g, '\\u003c') }
export async function ProductDetail({ product, query }: { product: Product; query: Query }) {
  const allProducts = await publicProducts()
  const family = product.family ? allProducts.filter(item => item.family === product.family) : [product]
  const members = family.some(item => item.id === product.id) ? family : [product, ...family]
  // Only public SKU rows may supply a variant photo. Drafts never enter this list.
  const colors = [...new Map(members.flatMap(item => [
    ...productColorOptions(item),
    ...productColorOptions({ ...item, compatibility: 'Màu: ' + item.variant }),
  ]).map(option => [option.key, option])).values()]
  const variantKey = (item: Product) => {
    const key = slugify(item.variant || '')
    return colors.some(option => option.key === key) ? key : ''
  }
  const knownPhoto = (item: Product, key: string) => {
    const exactMember = members.find(member => variantKey(member) === key)
    return exactMember ? exactMember.image || undefined : colorPhoto(item, key)
  }
  const records: FastDetailRecord[] = members.map(item => {
    const colorPhotos: Record<string, string> = Object.fromEntries(colors.flatMap(option => {
      const photo = knownPhoto(item, option.key)
      return photo ? [[option.key, photo]] : []
    }))
    const variant = variantKey(item)
    const originalPhoto = displayProductPhoto(item)
    const available = colors.flatMap(option => colorPhotos[option.key] ? [{ src: colorPhotos[option.key], label: 'Màu ' + option.name }] : [])
    const defaultPhoto = variant && colorPhotos[variant] ? colorPhotos[variant]
      : item.id === 'slm-pb10-02' ? originalPhoto : available[0]?.src || originalPhoto
    return {
      product: { id: item.id, slug: item.slug, title: item.title, sku: item.sku, price: item.price, stock: item.stock, category: item.category, variant: item.variant },
      variantKey: variant,
      summary: cleanSummary(item.summary, item.sku),
      compatibility: item.compatibility.replace(/(?:^|[\n;])\s*Màu(?: sắc)?\s*:[^\n;]*/gi, '').trim(),
      keySpecs: compareSpecs(item.body),
      specs: specRows(item.body),
      colorPhotos,
      defaultPhotos: [...new Map([{src: defaultPhoto || '', label: 'Ảnh sản phẩm'}, ...available].filter(photo => photo.src).map(photo => [photo.src, photo])).values()],
    }
  })
  const initialColor = colors.find(option => option.key === param(query, 'mau'))?.key || ''
  const initialRecord = (initialColor && records.find(entry => entry.variantKey === initialColor)) || records.find(entry => entry.product.id === product.id) || records[0]
  const effectiveColor = initialColor || initialRecord.variantKey
  const image = effectiveColor ? initialRecord.colorPhotos[effectiveColor] : initialRecord.defaultPhotos[0]?.src
  const currentUrl = siteOrigin() + '/san-pham/' + product.slug
  const related = allProducts.filter(item => item.id !== product.id && item.category === product.category).slice(0, 4)
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'Product', name: initialRecord.product.title, sku: initialRecord.product.sku,
    ...(product.summary && { description: product.summary }),
    ...(image && { image: new URL(image, siteOrigin()).toString() }),
    ...(!demo() && initialRecord.product.price !== null && { offers: { '@type': 'Offer', url: currentUrl, price: initialRecord.product.price, priceCurrency: 'VND', availability: 'https://schema.org/' + (initialRecord.product.stock ? 'InStock' : 'OutOfStock') } }),
  }
  return <div className="wrap inner"><Crumbs title={product.title} listing />
    <FastProductDetail key={product.id + ':' + initialColor} records={records} colors={colors} initialSlug={product.slug} initialColor={initialColor} preview={isDraft()}/>
    {related.length > 0 && <section className="related-products"><div className="section-head"><h2>Sản phẩm cùng nhóm</h2><Link prefetch={false} className="text-link" href={categoryLink(product.category)}>Xem thêm →</Link></div><div className="product-grid">{related.map(item => <ProductCard key={item.id} product={item} />)}</div></section>}
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: schema(jsonLd) }} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: schema({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Trang chủ', item: siteOrigin() }, { '@type': 'ListItem', position: 2, name: 'Phụ kiện', item: siteOrigin() + '/san-pham/' }, { '@type': 'ListItem', position: 3, name: product.title, item: currentUrl }] }) }} />
  </div>
}
export function PublicContent({ item }: { item: Version }) {
  return <div className="wrap inner"><Crumbs title={item.title} /><article className="long-content"><h1>{item.title}</h1>
    {item.summary && <p className="lede">{item.summary}</p>}{item.image && <img width="760" height="420" src={item.image} alt={item.kind === 'article' ? item.imageAlt || item.title : ''} />}
    {item.kind === 'article' ? <ArticleBody body={item.body} /> : <p className="prose">{item.body}</p>}</article>
    {item.kind === 'article' && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: schema({ '@context': 'https://schema.org', '@type': 'Article', headline: item.title, description: item.summary, ...(item.image && { image: new URL(item.image, siteOrigin()).toString() }) }) }} />}
  </div>
}
export async function PublicSection({ path, query }: { path: string[]; query: Query }) {
  const [section, token] = path
  const title = sectionNames[section]
  if (!title) notFound()
  const data = await store()
  let content: React.ReactNode
  let heading = title
  if (isDraft() && ['thanh-toan','tra-cuu'].includes(section)) {
    content = <div className="panel"><p>Liên hệ và giao dịch tại cửa hàng đang hoạt động.</p><a className="button primary" href="https://phukien665.vercel.app">Mở cửa hàng ↗</a></div>
  } else if (section === 'gio-hang' || section === 'thanh-toan') content = <Cart areas={await data.areas()} checkout={section === 'thanh-toan'} preview={isDraft()} />
  else if (section === 'lien-he' || section === 'ban-si') {
    const requested = param(query, 'san-pham')
    const allProducts = await data.products()
    const item = requested ? allProducts.find(product => product.slug === requested) : undefined
    const selectedColor = item ? productColorOptions(item).find(color => color.key === param(query, 'mau')) : undefined
    const color = selectedColor ? ' màu ' + selectedColor.name.toLowerCase() : ''
    const inquiry = item ? 'Tôi muốn hỏi giá ' + item.title + color + ' (' + item.sku + ').' : requested === 'nano-e3c-20w' ? 'Tôi muốn hỏi giá ' + nanoTitle + '.' : param(query, 'noi-dung') ?? ''
    const contact = (await data.publicItems('banner')).find(item => item.slug === contactBarSlug)
    content = <div className="contact-grid"><ContactForm wholesale={section === 'ban-si'} inquiry={inquiry} preview={isDraft()} products={section === "ban-si" ? allProducts.map(product=>({sku:product.sku,title:product.title,slug:product.slug,image:displayProductPhoto(product),colors:productColorOptions(product)})) : []} initialSku={item?.sku} initialColor={selectedColor?.key} /><aside className="panel contact-aside"><h2>{section === 'ban-si' ? 'Nhập hàng cùng 665' : 'Liên hệ cửa hàng'}</h2><p>{section === 'ban-si' ? 'Chọn sản phẩm và số lượng để nhân viên phản hồi báo giá phù hợp.' : 'Gửi tên sản phẩm hoặc dòng máy để chúng em tư vấn đúng phụ kiện.'}</p>{contact?.summary && <p>{contact.summary}</p>}{contact?.body.match(/\b0(?:[ .]?\d){9}\b/g)?.map(phone => <div className="contact-channels" key={phone}><a className="button primary" href={"tel:" + phone.replace(/\D/g, "")}>Gọi {phone}</a><a className="button contact-zalo-button" href={"https://zalo.me/" + phone.replace(/\D/g, "")} target="_blank" rel="noopener noreferrer">Chat Zalo {phone}</a></div>)}</aside></div>
  }
  else if (section === 'linh-kien') {
    const groups=['Pin điện thoại','Màn hình','Kính ép','Cảm ứng','Cụm chân sạc','Loa điện thoại']
    content=<><div className="content-intro"><h2>Tìm linh kiện theo đời máy</h2><p>Chọn nhóm linh kiện và nhập đúng đời máy. Nhân viên sẽ xác nhận loại linh kiện phù hợp, giá và tồn kho.</p></div><PartFinder categories={groups}/><div className="parts-grid">{groups.map(name=><Link prefetch={false} className="panel" key={name} href={'/lien-he?noi-dung='+encodeURIComponent('Tôi cần tư vấn '+name+' cho dòng máy: ')}><h2>{name}</h2><span className="text-link">Hỏi về linh kiện →</span></Link>)}</div></>
  }
  else if (section === 'tra-cuu') {
    const order = token ? await data.tracking(token) : undefined
    if (token && !order) notFound()
    if (order) {
      if (param(query, 'dat') === '1') heading = 'Đã ghi nhận đơn hàng'
      content = <div className="panel tracking"><p>Giữ liên kết trang này để theo dõi đơn.</p><dl><dt>Mã đơn</dt><dd>{String(order.id)}</dd><dt>Trạng thái</dt><dd>{orderLabel[String(order.status)]}</dd><dt>Mã vận đơn</dt><dd>{String(order.waybill || 'Đang cập nhật')}</dd></dl><Link prefetch={false} className="button secondary" href="/san-pham">Tiếp tục mua sắm</Link></div>
    } else content = <div className="panel"><h2>Dùng liên kết tra cứu riêng</h2><p>Liên kết xuất hiện trên trang xác nhận sau khi bạn đặt hàng.</p><Link prefetch={false} className="text-link" href="/lien-he">Liên hệ nếu cần trợ giúp</Link></div>
  } else {
    const items = (await data.publicItems(section === 'bai-viet' ? 'article' : 'banner')).filter(item => section === 'bai-viet' || isOfferBanner(item.slug))
    const guides = [
      {title:'Chọn củ sạc theo thiết bị',image:categoryImages['Củ sạc'],text:'Kiểm tra công suất thiết bị hỗ trợ, số cổng và chuẩn sạc trước khi chọn. Công suất trên củ sạc là công suất tối đa, không phải thiết bị nào cũng nhận được mức đó.',category:'Củ sạc'},
      {title:'Chọn sạc dự phòng theo nhu cầu',image:categoryImages['Sạc dự phòng'],text:'Đối chiếu dung lượng cell, dung lượng định mức, công suất sạc và cổng kết nối. Cân nhắc kích thước, dây tích hợp và sạc không dây nếu cần.',category:'Sạc dự phòng'},
      {title:'Phân biệt cáp USB-C và Lightning',image:categoryImages['Cáp sạc'],text:'Xác định đầu cắm của điện thoại và củ sạc, sau đó chọn cáp hỗ trợ công suất phù hợp. Kiểm tra cả hai đầu cáp trước khi đặt.',category:'Cáp sạc'},
    ]
    content=<>{items.length>0&&<div className="article-grid">{items.map(item=><article className="panel content-card" key={item.id}>{item.image&&<img src={item.image} alt={item.imageAlt||item.title} width="320" height="200" loading="lazy" decoding="async"/>}<h2><Link prefetch={false} href={'/'+section+'/'+item.slug}>{item.title}</Link></h2><p>{item.summary}</p><Link prefetch={false} className="text-link" href={'/'+section+'/'+item.slug}>Xem chi tiết →</Link></article>)}</div>}
      {section==='bai-viet'?<section className="content-guides"><div className="content-intro"><h2>Hướng dẫn chọn phụ kiện</h2><p>Kiến thức cơ bản giúp khách hàng chọn đúng mẫu. Các bài viết từ cửa hàng sẽ hiện ở trên sau khi được duyệt.</p></div><div className="guide-grid">{guides.map(guide=><article className="panel guide-card" key={guide.title}><img src={guide.image} alt="" loading="lazy" decoding="async" width="160" height="150"/><h3>{guide.title}</h3><p>{guide.text}</p><Link prefetch={false} className="text-link" href={categoryLink(guide.category)}>Xem sản phẩm →</Link></article>)}</div></section>:!items.length&&<div className="panel offer-empty"><h2>Chưa có ưu đãi đang công khai</h2><p>Chủ cửa hàng có thể gửi danh sách mã hàng và số lượng để nhận báo giá hiện hành. Không mặc định áp dụng mức giảm giá chưa được công bố.</p><div className="actions"><Link prefetch={false} className="button primary" href="/ban-si">Hỏi ưu đãi hiện hành</Link><Link prefetch={false} className="button secondary" href="/san-pham">Xem phụ kiện</Link></div></div>}
      <div className="panel content-support"><b>Cần hỗ trợ chọn sản phẩm?</b><Link prefetch={false} className="button secondary" href="/lien-he">Liên hệ Phụ Kiện 665 →</Link></div></>

  }
  return <div className="wrap inner"><Crumbs title={title} /><div className="page-heading"><h1>{heading}</h1></div>{content}</div>
}
