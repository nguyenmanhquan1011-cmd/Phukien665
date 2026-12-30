'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { post } from './shop-client'

type Recommendation = { title: string; sku: string; href: string; image: string; price: number | null }
type Message = { role: 'user' | 'assistant'; content: string; products?: Recommendation[] }
const welcome = 'Xin chào! Em là 665 AI. Anh/chị cần tư vấn sản phẩm, báo giá sỉ/lẻ hay hỗ trợ mua hàng ạ?'
function previewReply(content: string, catalog: Recommendation[]) {
  const q = content.toLowerCase()
  if (/báo giá|giá sỉ|mua hàng|đặt hàng|bảo hành/.test(q)) return { reply: 'Bản xem trước: khi vận hành thật, em sẽ hỏi mẫu, màu, số lượng và hướng dẫn anh/chị chuyển sang Zalo để nhân viên xác nhận giá và chính sách.', products: [] }
  const terms = /dự phòng|lensmate|airfan/.test(q) ? ['lensmate','airfan','dự phòng'] : /cáp|dây/.test(q) ? ['cáp'] : /tai nghe/.test(q) ? ['tai nghe'] : /quạt/.test(q) ? ['quạt'] : /sạc|iphone/.test(q) ? ['bộ sạc','củ sạc'] : []
  const products = catalog.filter(p => terms.some(t => p.title.toLowerCase().includes(t))).slice(0, 3)
  return { reply: products.length ? 'Bản xem trước: đây là một số mẫu trong danh mục để minh họa thẻ tư vấn. Anh/chị đang dùng dòng máy nào và có ngân sách bao nhiêu?' : 'Bản xem trước: anh/chị có thể chọn chủ đề hoặc nhập dòng máy. Trợ lý AI thực tế sẽ được bật sau khi duyệt.', products }
}
const suggestions = ['Tư vấn theo dòng máy', 'Chọn sạc dự phòng', 'Hỏi giá bán sỉ', 'Bảo hành sản phẩm']

export function AssistantChat({ zaloUrl, preview = false, previewProducts = [] }: { zaloUrl: string | null; preview?: boolean; previewProducts?: Recommendation[] }) {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const log = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const launcher = useRef<HTMLButtonElement>(null)
  const sending = useRef(false)
  useEffect(() => { if (open) input.current?.focus() }, [open])
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight }, [messages, pending, error, open])
  async function send(content: string) {
    content = content.trim()
    if (!content || sending.current) return
    sending.current = true
    const next: Message[] = [...messages, { role: 'user', content }]
    setMessages(next); setDraft(''); setPending(true); setError(''); setCopied(false)
    try {
      const result = preview ? previewReply(content, previewProducts) : await post('assistant', { messages: next.slice(-9).map(({role,content}) => ({role,content})) })
      setMessages([...next, { role: 'assistant', content: result.reply, products: result.products }])
    } catch {
      setMessages(messages); setDraft(content)
      setError('Trợ lý đang bận. Anh/chị có thể thử lại hoặc liên hệ nhân viên.')
    } finally { sending.current = false; setPending(false); input.current?.focus() }
  }
  return <div className="assistant-widget">
    {open && <section className="assistant-panel" aria-label="Tư vấn AI Phụ Kiện 665" onKeyDown={event => {
      if (event.key === 'Escape') { setOpen(false); requestAnimationFrame(() => launcher.current?.focus()) }
    }}>
      <header className="assistant-heading"><div className="assistant-avatar">665</div><div><strong>Trợ lý Phụ Kiện 665</strong><small>{preview ? 'Xem trước · Chưa kết nối AI' : 'AI tư vấn tự động · 24/7'}</small></div><button type="button" aria-label="Đóng chat" onClick={() => { setOpen(false); requestAnimationFrame(() => launcher.current?.focus()) }}>×</button></header>
      <div className="assistant-messages" ref={log} role="log" aria-live="polite" aria-label="Cuộc trò chuyện">
        <p className="assistant-bubble">{welcome}</p>
        {messages.map((message, index) => <div key={index} className={'assistant-turn ' + (message.role === 'user' ? 'assistant-turn-user' : '')}><p className={'assistant-bubble ' + (message.role === 'user' ? 'assistant-user' : '')}>{message.content}</p>{message.products?.map(product => <Link key={product.href} href={product.href} className="assistant-product" onClick={() => setOpen(false)}>{product.image && <img src={product.image} alt="" width="56" height="56" loading="lazy" />}<span><b>{product.title}</b><small>{product.sku} · {product.price === null ? 'Liên hệ báo giá' : new Intl.NumberFormat('vi-VN').format(product.price) + ' đ'}</small><small>Xem sản phẩm →</small></span></Link>)}</div>)}
        {!messages.length && !pending && <div className="assistant-suggestions">{suggestions.map(suggestion => <button key={suggestion} onClick={() => void send(suggestion)}>{suggestion}</button>)}</div>}
        {pending && <p className="assistant-bubble" role="status">Em đang tìm thông tin…</p>}
        {error && <p className="assistant-error" role="alert">{error}</p>}
      </div>
      <div className="assistant-contact">{zaloUrl ? <a href={zaloUrl} target="_blank" rel="noopener noreferrer" className="assistant-zalo">Báo giá qua Zalo ↗</a> : <Link href="/lien-he">Liên hệ báo giá</Link>}<Link href="/ban-si">Báo giá sỉ</Link></div>
      {zaloUrl && messages.length > 0 && <div className="assistant-copy"><button type="button" onClick={async () => { try { const last = messages.filter(m => m.role === 'assistant').at(-1); const selected = last?.products?.map(p => p.title + ' (' + p.sku + ')').join(', '); await navigator.clipboard.writeText('Xin chào Phụ Kiện 665, tôi cần tư vấn/báo giá: ' + messages.filter(m => m.role === 'user').map(m => m.content).join(' | ') + (selected ? '\nSản phẩm quan tâm: ' + selected : '')); setCopied(true) } catch { setError('Chưa sao chép được. Anh/chị có thể nhập yêu cầu trực tiếp trên Zalo.') } }}>{copied ? 'Đã sao chép — dán vào Zalo để gửi' : 'Sao chép yêu cầu báo giá'}</button></div>}
      <form className="assistant-compose" onSubmit={event => { event.preventDefault(); void send(draft) }}>
        <input ref={input} value={draft} onChange={event => setDraft(event.target.value)} maxLength={1600} disabled={pending} placeholder="Nhập tin nhắn…" aria-label="Tin nhắn" />
        <button type="submit" aria-label="Gửi tin nhắn" disabled={pending || !draft.trim()}>↑</button>
      </form>
      <p className="assistant-note">AI có thể sai; vui lòng xác nhận báo giá. Không gửi OTP hoặc thông tin thanh toán.</p>
    </section>}
    <button ref={launcher} type="button" className="assistant-launcher" onClick={() => setOpen(value => !value)} aria-expanded={open} aria-label={open ? 'Đóng chat tư vấn' : 'Mở chat tư vấn AI'}><span aria-hidden="true">{open ? '×' : '◉'}</span>{open ? 'Đóng chat' : preview ? 'Xem thử 665 AI' : 'Chat AI 24/7'}</button>
  </div>
}
