'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { post } from './shop-client'

type Recommendation = { title: string; sku: string; href: string; image: string; price: number | null; color?: string; note?: string }
type Message = { role: 'user' | 'assistant'; content: string; products?: Recommendation[]; followups?: string[] }
const welcome = 'Xin chào! Em là 665 AI. Anh/chị cần tư vấn sản phẩm, báo giá sỉ/lẻ hay hỗ trợ mua hàng ạ?'
const suggestions = ['iPhone 16 cần bộ sạc nào?', 'So sánh Lensmate và AirFan Pro', 'Tôi là chủ shop, muốn nhập sạc', 'Bảo hành sản phẩm']

export function AssistantChat({ zaloUrl, preview = false }: { zaloUrl: string | null; preview?: boolean }) {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [sample, setSample] = useState(false)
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
      const result = await post('assistant', { messages: next.slice(-13).map(({role,content}) => ({role,content})), sample })
      if (result.mode === 'demo-preview') setSample(true)
      setMessages([...next, { role: 'assistant', content: result.reply, products: result.products, followups: result.followups }])
    } catch (err) {
      setMessages(messages); setDraft(content)
      setError(err instanceof Error ? err.message : 'Trợ lý đang bận. Anh/chị có thể thử lại hoặc liên hệ nhân viên.')
    } finally { sending.current = false; setPending(false); input.current?.focus() }
  }
  return <div className="assistant-widget">
    {open && <section className="assistant-panel" aria-label="Tư vấn AI Phụ Kiện 665" onKeyDown={event => {
      if (event.key === 'Escape') { setOpen(false); requestAnimationFrame(() => launcher.current?.focus()) }
    }}>
      <header className="assistant-heading"><div className="assistant-avatar">665</div><div><strong>Trợ lý Phụ Kiện 665</strong><small>{preview ? sample ? 'Minh họa chuyên sâu · chưa kết nối AI' : 'Bản thử riêng · AI tư vấn chuyên sâu' : 'AI tư vấn tự động · 24/7'}</small></div><button type="button" className="assistant-reset" aria-label="Bắt đầu lại" title="Bắt đầu lại" disabled={pending} onClick={()=>{setMessages([]);setDraft('');setCopied(false);setError('')}}>↻</button><button type="button" aria-label="Đóng chat" onClick={() => { setOpen(false); requestAnimationFrame(() => launcher.current?.focus()) }}>×</button></header>
      <div className="assistant-messages" ref={log} role="log" aria-live="polite" aria-label="Cuộc trò chuyện">
        <p className="assistant-bubble">{welcome}</p>
        {sample && <p className="assistant-demo-note" role="status">Dịch vụ AI chưa được cấp quyền. Các câu trả lời dưới đây là hội thoại minh họa dựa trên danh mục thật, không phải phản hồi từ mô hình AI.</p>}
        {messages.map((message, index) => <div key={index} className={'assistant-turn ' + (message.role === 'user' ? 'assistant-turn-user' : '')}><p className={'assistant-bubble ' + (message.role === 'user' ? 'assistant-user' : '')}>{message.content}</p>{message.products?.map(product => <Link key={product.href} href={product.href} className="assistant-product" onClick={() => setOpen(false)}>{product.image && <img src={product.image} alt="" width="56" height="56" loading="lazy" />}<span><b>{product.title}</b><small>{product.sku} · {product.price === null ? 'Liên hệ báo giá' : new Intl.NumberFormat('vi-VN').format(product.price) + ' đ'}</small>{product.color && <small>Màu: {product.color}{!product.image ? ' · Chờ ảnh đúng màu' : ''}</small>}{product.note && <small className="assistant-product-note">{product.note}</small>}<small>Xem sản phẩm →</small></span></Link>)}</div>)}
        {!messages.length && !pending && <div className="assistant-suggestions">{suggestions.map(suggestion => <button key={suggestion} onClick={() => void send(suggestion)}>{suggestion}</button>)}</div>}
        {!pending && messages.at(-1)?.role === 'assistant' && !!messages.at(-1)?.followups?.length && <div className="assistant-suggestions">{messages.at(-1)?.followups?.map(suggestion=><button key={suggestion} onClick={()=>void send(suggestion)}>{suggestion}</button>)}</div>}
        {pending && <p className="assistant-bubble" role="status">Em đang đối chiếu nhu cầu và thông số sản phẩm…</p>}
        {error && <p className="assistant-error" role="alert">{error}</p>}
      </div>
      <div className="assistant-contact">{zaloUrl ? <a href={zaloUrl} target="_blank" rel="noopener noreferrer" className="assistant-zalo">Báo giá qua Zalo ↗</a> : <Link href="/lien-he">Liên hệ báo giá</Link>}<Link href="/ban-si">Báo giá sỉ</Link></div>
      {zaloUrl && messages.length > 0 && <div className="assistant-copy"><button type="button" onClick={async () => { try { const last = messages.filter(m => m.role === 'assistant').at(-1); const selected = last?.products?.map(p => p.title + ' (' + p.sku + ')').join(', '); await navigator.clipboard.writeText('Xin chào Phụ Kiện 665, tôi cần tư vấn/báo giá: ' + messages.filter(m => m.role === 'user').map(m => m.content).join(' | ') + (selected ? '\nSản phẩm quan tâm: ' + selected : '')); setCopied(true) } catch { setError('Chưa sao chép được. Anh/chị có thể nhập yêu cầu trực tiếp trên Zalo.') } }}>{copied ? 'Đã sao chép — dán vào Zalo để gửi' : 'Sao chép yêu cầu báo giá'}</button></div>}
      <form className="assistant-compose" onSubmit={event => { event.preventDefault(); void send(draft) }}>
        <input ref={input} value={draft} onChange={event => setDraft(event.target.value)} maxLength={1600} disabled={pending} placeholder="Nhập tin nhắn…" aria-label="Tin nhắn" />
        <button type="submit" aria-label="Gửi tin nhắn" disabled={pending || !draft.trim()}>↑</button>
      </form>
      <p className="assistant-note">AI có thể sai. Tin nhắn được gửi đến dịch vụ AI để tư vấn; không gửi OTP, thông tin thanh toán hoặc dữ liệu cá nhân.</p>
    </section>}
    <button ref={launcher} type="button" className="assistant-launcher" onClick={() => setOpen(value => !value)} aria-expanded={open} aria-label={open ? 'Đóng chat tư vấn' : 'Mở chat tư vấn AI'}><span aria-hidden="true">{open ? '×' : '◉'}</span>{open ? 'Đóng chat' : preview ? 'Thử 665 AI chuyên sâu' : 'Chat AI 24/7'}</button>
  </div>
}
