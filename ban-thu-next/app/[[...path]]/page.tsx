import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { Admin } from '../admin'
import { Catalog, Home, ProductDetail, PublicContent, PublicSection, ShopFrame } from '../shop'
import type { Query } from '../shop'
import { pageMetadata, publicRoute } from '../../lib/public-site'
import { isReadOnlyPreview, store } from '../../lib/runtime'
import type { Kind } from '../../lib/model'
export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ path?: string[] }>; searchParams: Promise<Query> }
const paths: Record<string, Kind> = { 'san-pham': 'product', 'bai-viet': 'article', 'khuyen-mai': 'banner' }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return pageMetadata((await params).path ?? [])
}
export default async function Page({ params, searchParams }: Props) {
  const path = (await params).path ?? []
  const query = await searchParams
  const [section, slug] = path
  if (section === 'admin' && isReadOnlyPreview()) notFound()
  if (section === 'admin') return <Admin path={path.slice(1)} query={query} />
  if (section === 'index.html' || section === 'demo-ban-moi') return <ShopFrame><Home /></ShopFrame>
  const route = await publicRoute(path)
  if (!route) {
    const kind = paths[section]
    const next = path.length === 2 && kind ? await (await store()).redirectFor(kind, slug)
      : path.length === 1 ? await (await store()).redirectFor('page', section) : undefined
    if (next) permanentRedirect(kind ? '/' + section + '/' + next : '/' + next)
    notFound()
  }
  const content = route.type === 'home' ? <Home />
    : route.type === 'catalog' ? <Catalog query={query} />
    : route.type === 'product' ? <ProductDetail product={route.item} query={query} />
    : route.type === 'content' ? <PublicContent item={route.item} />
    : <PublicSection path={path} query={query} />
  return <ShopFrame section={section}>{content}</ShopFrame>
}
