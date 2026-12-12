import type { MetadataRoute } from 'next'
import { allowsIndexing } from '../lib/public-site'
import { siteOrigin } from '../lib/runtime'
export const dynamic = 'force-dynamic'
export default function robots(): MetadataRoute.Robots {
  return allowsIndexing() ? { rules: { userAgent: '*', disallow: ['/admin/', '/api/', '/tra-cuu/'] }, sitemap: siteOrigin() + '/sitemap.xml' }
    : { rules: { userAgent: '*', disallow: '/' } }
}
