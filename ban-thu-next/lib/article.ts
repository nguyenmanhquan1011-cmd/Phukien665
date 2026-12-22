import { marked } from 'marked'
import type { Tokens } from 'marked'

export function articleTokens(body: string) {
  return marked.lexer(body, { gfm: true, breaks: true })
}

// Site-relative paths and secure image URLs only. Reject protocol-relative,
// escaped-path and script/data URLs even if supplied by an authorized editor.
export function articleUrl(value: string, image = false) {
  if (!value || /[\u0000-\u0020\u007f\\]/.test(value)) return undefined
  if (/^\/(?!\/)/.test(value)) return value
  if (!image && value.startsWith('#')) return value
  try {
    const url = new URL(value)
    if (url.username || url.password) return undefined
    if (url.protocol === 'https:' || (!image && url.protocol === 'http:')) return value
  } catch {}
  return undefined
}

export function articleImageUrls(body: string) {
  const urls = new Set<string>()
  marked.walkTokens(articleTokens(body), token => {
    if (token.type !== 'image') return
    const url = articleUrl((token as Tokens.Image).href, true)
    if (url) urls.add(url)
  })
  return [...urls]
}

export function articleImageMarkdown(url: string, alt: string) {
  const valid = articleUrl(url, true)
  if (!valid) throw new Error('Đường dẫn ảnh không hợp lệ.')
  const cleanAlt = alt.trim().replace(/[\[\]\\\r\n]/g, ' ')
  if (!cleanAlt) throw new Error('Nhập mô tả ALT cho ảnh minh họa.')
  return `![${cleanAlt}](<${valid}>)`
}
