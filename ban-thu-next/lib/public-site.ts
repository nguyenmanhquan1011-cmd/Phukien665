import type { Metadata } from 'next'
import { publicProducts, publicContent } from './storefront-data'
import { demo, isReadOnlyPreview, siteOrigin, store } from './runtime'
import type { Product } from './store'
import type { Version } from './model'
import { isOfferBanner } from './model'

export const sectionNames: Record<string, string> = {
  'gio-hang': 'Giỏ hàng', 'thanh-toan': 'Thanh toán', 'tra-cuu': 'Tra cứu đơn hàng',
  'lien-he': 'Liên hệ tư vấn', 'ban-si': 'Yêu cầu báo giá sỉ', 'bai-viet': 'Bài viết',
  'khuyen-mai': 'Ưu đãi', 'linh-kien': 'Linh kiện điện thoại',
}
const privateSections = new Set(['gio-hang', 'thanh-toan', 'tra-cuu'])
const reserved = new Set(['admin', 'api', 'san-pham', 'demo-ban-moi', ...Object.keys(sectionNames)])
type PublicRoute = { type: 'home'; item?: Version } | { type: 'catalog' } |
  { type: 'section'; title: string } | { type: 'product'; item: Product } | { type: 'content'; item: Version }

export async function publicRoute(path: string[]): Promise<PublicRoute | undefined> {
  if (!path.length) return { type: 'home', item: (await publicContent('banner')).find(item => item.slug === 'trang-chu') }
  const [section, slug] = path
  if (path.length === 1) {
    if (section === 'san-pham') return { type: 'catalog' }
    if (Object.hasOwn(sectionNames, section)) return { type: 'section', title: sectionNames[section] }
    if (reserved.has(section)) return
    const page = (await publicContent('page')).find(item => item.slug === section)
    if (page) return { type: 'content', item: page }
  }
  if (path.length !== 2) return
  if (section === 'tra-cuu') return { type: 'section', title: sectionNames[section] }
  if (section === 'san-pham') {
    const item = (await publicProducts()).find(item => item.slug === slug)
    if (item) return { type: 'product', item }
  }
  if (section === 'bai-viet' || section === 'khuyen-mai') {
    const item = (await publicContent(section === 'bai-viet' ? 'article' : 'banner'))
      .find(item => item.slug === slug && (section === 'bai-viet' || isOfferBanner(slug)))
    if (item) return { type: 'content', item }
  }
}

export const allowsIndexing = () => !demo() && !isReadOnlyPreview() && process.env.PK665_INDEXABLE === '1'

export async function pageMetadata(path: string[]): Promise<Metadata> {
  const hidden = { index: false, follow: false }
  if (path[0] === 'admin') return { title: 'Quản trị', robots: hidden }
  if (privateSections.has(path[0])) return { title: sectionNames[path[0]], robots: hidden }
  const [route, seoEntries] = await Promise.all([publicRoute(path), publicContent('seo')])
  if (!route) return { robots: hidden }

  const slug = path.at(-1) ?? 'trang-chu'
  const item = 'item' in route ? route.item : undefined
  const seo = seoEntries.find(entry => entry.slug === slug)
  const title = seo?.seoTitle || item?.seoTitle || seo?.title || item?.title ||
    (route.type === 'section' ? route.title : route.type === 'catalog' ? 'Tất cả phụ kiện' : 'Phụ kiện điện thoại và công nghệ')
  const description = seo?.seoDescription || item?.seoDescription || seo?.summary || item?.summary ||
    'Tìm phụ kiện điện thoại, cáp sạc, củ sạc và tai nghe theo mã SKU hoặc dòng máy.'
  const canonical = seo?.canonical || item?.canonical || new URL('/' + path.map(encodeURIComponent).join('/'), siteOrigin()).toString()
  const image = seo?.image || item?.image
  const images = image ? [{ url: new URL(image, siteOrigin()).toString() }] : undefined
  return {
    title, description, robots: allowsIndexing() ? { index: true, follow: true } : hidden,
    alternates: { canonical },
    openGraph: { title, description, url: canonical, images, siteName: 'Phụ Kiện 665', locale: 'vi_VN' },
    twitter: { card: images ? 'summary_large_image' : 'summary', title, description, images },
  }
}

export async function sitemapPaths() {
  const data = await store()
  const fixed = ['', '/san-pham', ...Object.keys(sectionNames).filter(section => !privateSections.has(section)).map(section => '/' + section)]
  return [
    ...fixed.map(path => ({ path })),
    ...(await data.products()).map(item => ({ path: '/san-pham/' + item.slug, updated: item.updated_at })),
    ...(await data.publicItems('article')).map(item => ({ path: '/bai-viet/' + item.slug, updated: item.updated_at })),
    ...(await data.publicItems('banner')).filter(item => isOfferBanner(item.slug)).map(item => ({ path: '/khuyen-mai/' + item.slug, updated: item.updated_at })),
    ...(await data.publicItems('page')).filter(item => !reserved.has(item.slug)).map(item => ({ path: '/' + item.slug, updated: item.updated_at })),
  ]
}
