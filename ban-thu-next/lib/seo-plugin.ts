import { timingSafeEqual } from 'node:crypto'
import { marked, type Tokens } from 'marked'
import { articleImageUrls, articleTokens, articleUrl } from './article.ts'
import { digest, StoreError, type Store } from './store.ts'
import { siteOrigin, store } from './runtime.ts'
import type { Actor, Version } from './model.ts'

// Dedicated, revocable credential. The stored value is only a SHA-256 hash.
// Its actor is restricted to articles by every operation in this module.
export function seoPluginActor(request: Request): Actor {
  const hash = process.env.PK665_SEO_PLUGIN_TOKEN_HASH || ''
  const token = request.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]
  if (!/^[a-f0-9]{64}$/.test(hash)) throw new StoreError('Chưa cấu hình plugin SEO.', 503)
  if (!token || !timingSafeEqual(Buffer.from(digest(token), 'hex'), Buffer.from(hash, 'hex'))) {
    throw new StoreError('Cần khóa plugin SEO hợp lệ.', 401)
  }
  return { id: 'seo-content-plugin', role: 'editor', source: 'mcp' }
}
const summary = (row: Version) => ({
  id: row.id, planId: row.planId || '', slug: row.slug, title: row.title,
  version: row.version, status: row.status, updatedAt: row.updated_at,
  draftUrl: `${siteOrigin()}/admin/nhap/${row.id}`,
})
const contentFields = ['title', 'slug', 'body', 'summary', 'seoTitle', 'seoDescription', 'image', 'imageAlt'] as const
const limits = { title: 180, slug: 130, body: 12000, summary: 700, seoTitle: 100, seoDescription: 300, image: 500, imageAlt: 300 }
const mediaPath = /^\/api\/media\/[a-f0-9-]{36}$/

async function validateArticle(data: Store, actor: Actor, input: Record<string, unknown>, planId: string) {
  const content: Record<string, string> = { planId }
  for (const field of contentFields) {
    const value = input[field]
    if (typeof value !== 'string' || !value.trim() || value.length > limits[field]) {
      throw new StoreError(`Thiếu hoặc vượt giới hạn trường ${field}.`)
    }
    content[field] = value.trim()
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(content.slug)) throw new StoreError('Slug không hợp lệ.')
  content.canonical = `${siteOrigin()}/bai-viet/${content.slug}`
  const headings: number[] = []
  const images: string[] = []
  let internal = 0, external = 0
  marked.walkTokens(articleTokens(content.body), token => {
    if (token.type === 'heading') headings.push((token as Tokens.Heading).depth)
    if (token.type === 'image') {
      const image = token as Tokens.Image
      if (!mediaPath.test(image.href) || !image.text.trim()) throw new StoreError('Ảnh trong bài phải được tải lên CMS và có ALT.')
      images.push(image.href)
    }
    if (token.type === 'link') {
      const url = articleUrl((token as Tokens.Link).href)
      if (!url) throw new StoreError('Liên kết không hợp lệ.')
      if (url.startsWith('/')) internal++
      else if (url.startsWith('https://') || url.startsWith('http://')) external++
    }
  })
  if (headings.includes(1) || headings.filter(level => level === 2).length < 2 || headings[0] !== 2) {
    throw new StoreError('Dùng H2 cho các mục chính; H1 được CMS lấy từ tiêu đề.')
  }
  if (!internal || !external) throw new StoreError('Bài cần ít nhất một liên kết nội bộ và nguồn tham khảo ngoại bộ.')
  if (!mediaPath.test(content.image) || !images.some(url => url !== content.image)) throw new StoreError('Cần ảnh bìa và ảnh minh họa riêng trong thân bài.')
  for (const url of new Set([content.image, ...images])) {
    const media = await data.media(url.slice('/api/media/'.length), actor)
    if (!media || media.mime !== 'image/webp') throw new StoreError('Ảnh plugin phải là WebP đã lưu trên CMS.')
  }
  return content
}

export async function seoPluginRequest(actor: Actor, input: Record<string, unknown>, database?: Store) {
  const data = database ?? await store()
  const action = input.action
  if (action === 'health') return { service: 'pk665-seo-content', version: 1, origin: siteOrigin() }
  const articles = (await data.drafts(actor)).filter(row => row.kind === 'article')
  if (action === 'list') {
    return { drafts: articles.map(summary), published: (await data.publicItems('article')).map(row => ({ ...summary(row), url: `${siteOrigin()}/bai-viet/${row.slug}` })) }
  }
  const planId = typeof input.planId === 'string' ? input.planId : ''
  const id = typeof input.id === 'string' ? input.id : undefined
  const slug = typeof input.slug === 'string' ? input.slug : undefined
  if (!/^PK665-\d{3}$/.test(planId)) throw new StoreError('Mã bài Content Plan không hợp lệ.')
  const matches = articles.filter(row => row.planId === planId || (id && row.id === id) || (slug && row.slug === slug))
  if (matches.length > 1) throw new StoreError('Mã bài, ID và slug không cùng một bài viết.', 409)
  const existing = matches[0]
  if (existing?.planId && existing.planId !== planId) throw new StoreError('Mã bài không khớp bản nháp.', 409)
  if (id && !existing) throw new StoreError('ID bài viết trong Content Plan không tồn tại.', 404)
  if (action === 'lookup') return existing ? { ...summary(existing), body: existing.body, image: existing.image, imageAlt: existing.imageAlt,
    seoTitle: existing.seoTitle, seoDescription: existing.seoDescription, canonical: existing.canonical, summary: existing.summary } : null
  if (action === 'check') {
    if (!existing || id !== existing.id) throw new StoreError('Không tìm thấy bài cần kiểm tra.', 404)
    await validateArticle(data, actor, existing, planId)
    const images = []
    for (const url of new Set([existing.image, ...articleImageUrls(existing.body)])) {
      const file = await data.media(url.slice('/api/media/'.length), actor)
      images.push({ url, mime: file?.mime, bytes: file?.bytes.length || 0 })
    }
    return { ...summary(existing), images, canonical: existing.canonical }
  }
  if (action === 'save') {
    if (!input.content || typeof input.content !== 'object' || Array.isArray(input.content)) throw new StoreError('Thiếu nội dung bài.')
    if (existing && (!id || id !== existing.id || input.version !== existing.version || !['draft', 'changes'].includes(existing.status))) {
      throw new StoreError('Đọc lại ID và phiên bản nháp; chỉ cập nhật phiên bản Nháp hoặc Yêu cầu sửa.', 409)
    }
    const content = await validateArticle(data, actor, input.content as Record<string, unknown>, planId)
    if (slug && slug !== content.slug) throw new StoreError('Slug yêu cầu không khớp nội dung.')
    const saved = await data.save(actor, 'article', content, existing?.id, existing?.version)
    return summary(saved)
  }
  if (action === 'submit') {
    if (!existing || id !== existing.id || input.version !== existing.version) throw new StoreError('Cần chính xác ID và phiên bản bài.', 409)
    if (existing.status === 'pending') return summary(existing)
    return summary(await data.review(actor, existing.id, existing.version, 'submit'))
  }
  throw new StoreError('Thao tác plugin không hợp lệ.', 404)
}
