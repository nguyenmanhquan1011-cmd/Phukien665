import type { MetadataRoute } from 'next'
import { siteOrigin } from '../lib/runtime'
import { sitemapPaths } from '../lib/public-site'
export const dynamic = 'force-dynamic'
export default function sitemap(): MetadataRoute.Sitemap {
  return sitemapPaths().map(item => ({ url: siteOrigin() + (item.path || '/'), lastModified: 'updated' in item ? String(item.updated) : undefined }))
}
