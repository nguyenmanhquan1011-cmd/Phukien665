import type { Metadata } from 'next'
import { Home, ShopFrame } from './shop'
import { pageMetadata } from '../lib/public-site'

// Public homepage only: CDN snapshot refreshes every 30 seconds.
// Checkout, account/admin, stock, product details and search routes remain dynamic.
export const revalidate = 30
export const dynamic = 'force-static'

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata([])
}

export default function Page() {
  return <ShopFrame><Home /></ShopFrame>
}
