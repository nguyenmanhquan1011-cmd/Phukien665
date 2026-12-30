'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { post } from './shop-client'

type Recommendation = { title: string; sku: string; href: string; image: string; price: number | null; color?: string; note?: string; category?: string; colors?: string }
type Message = { role: 'user' | 'assistant'; content: string; products?: Recommendation[]; followups?: string[]; mode?: string; counts?: {name:string;count:number}[]; catalogHref?: string }
const welcome = 'Xin chào! Anh/chị muốn xem nhóm sản phẩm nào? Em có thể hiển thị đầy đủ danh mục, sau đó hỗ trợ lựa chọn và nhận báo giá.'
const suggestions = ['Sạc dự phòng','Củ sạc','Bộ sạc','Cáp sạc','Tai nghe','Kính cường lực','Quạt cầm tay','Tẩu sạc','Phụ kiện khác','Tất cả sản phẩm']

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
  useEffect(() => {
    const node=log.current
    if (!node) return
    const last=messages.at(-1)
    if(!pending && last?.mode==='catalog') {
      const turn=node.querySelector('[data-last="true"]')
      if(turn) {node.scrollTop += turn.getBoundingClientRect().top-node.getBoundingClientRect().top-8;return}
    }
    node.scrollTop=node.scrollHeight
  }, [messages,pending,error,open])
  async function send(content: string) {
    content = content.trim()
    if (!content || sending.current) return
    sending.current = true
    const next: Message[] = [...messages, { role: 'user', content }]
    setMessages(next); setDraft(''); setPending(true); setError(''); setCopied(false)
    try {
      const result = await post('assistant', { messages: next.slice(-13).map(({role,content}) => ({role,content})), sample })
      if (result.mode === 'demo-preview') setSample(true)
      setMessages([...next, { role: 'assistant', content: result.reply, products: result.products, followups: result.followups, mode: result.mode, counts: result.counts, catalogHref: result.catalogHref }])
    } catch (err) {
      setMessages(messages); setDraft(content)
      setError(err instanceof Error ? err.message : 'Trợ lý đang bận. Anh/chị có thể thử lại hoặc liên hệ nhân viên.')
    } finally { sending.current = false; setPending(false); input.current?.focus() }
  }
  return <div className="assistant-widget">
    {open && <section className="assistant-panel" aria-label="Tư vấn AI Phụ Kiện 665" onKeyDown={event => {
      if (event.key === 'Escape') { setOpen(false); requestAnimationFrame(() => launcher.current?.focus()) }
    }}>
      <header className="assistant-heading"><div className="assistant-avatar">665</div><div><strong>Trợ lý Phụ Kiện 665</strong><small>{preview ? sample ? 'Danh mục hoạt động · AI cần kích hoạt' : 'Danh mục trực tiếp · Bản thử AI' : 'Tư vấn sản phẩm · 24/7'}</small></div><button type="button" className="assistant-reset" aria-label="Bắt đầu lại" title="Bắt đầu lại" disabled={pending} onClick={()=>{setMessages([]);setDraft('');setCopied(false);setError('');setSample(false)}}>↻</button><button type="button" aria-label="Đóng chat" onClick={() => { setOpen(false); requestAnimationFrame(() => launcher.current?.focus()) }}>×</button></header>
      <div className="assistant-messages" ref={log} role="log" aria-live="polite" aria-label="Cuộc trò chuyện">
        <p className="assistant-bubble">{welcome}</p>
        {sample && <p className="assistant-demo-note" role="status">AI tư vấn tự do chưa được cấp quyền. Tra cứu danh mục vẫn hoạt động chính xác từ dữ liệu website; hội thoại minh họa được đánh dấu riêng.</p>}
        {messages.map((message,index)=><div key={index} data-last={index===messages.length-1?'true':'false'} className={'assistant-turn '+(message.role==='user'?'assistant-turn-user':'')}>
          <p className={'assistant-bubble '+(message.role==='user'?'assistant-user':'')}>{message.content}</p>
          {message.mode==='demo-preview' && <small className="assistant-source">Hội thoại minh họa (chưa kết nối AI)</small>}
          {message.mode==='catalog' && <div className="assistant-catalog-header"><strong>{message.products?.length||0} mẫu · Danh mục website</strong>{message.catalogHref && <Link href={message.catalogHref}>Mở trang danh mục →</Link>}{!!message.counts?.length && <div className="assistant-counts">{message.counts.map(c=><span key={c.name}>{c.name} · {c.count}</span>)}</div>}</div>}
          {message.products?.map((product,i)=><div className="assistant-catalog-entry" key={product.href}>
            {message.mode==='catalog' && (i===0 || message.products?.[i-1]?.category!==product.category) && <h4 className="assistant-category-heading">{product.category}</h4>}
            <Link href={product.href} className="assistant-product" onClick={()=>setOpen(false)}>{product.image ? <img src={product.image} alt="" width="70" height="70" loading="lazy"/> : <span className="assistant-no-photo">Ảnh đang cập nhật</span>}
              <span><b>{product.title}</b><small>{product.sku} · {product.price===null?'Liên hệ báo giá':new Intl.NumberFormat('vi-VN').format(product.price)+' đ'}</small>
              {product.color && <small>Màu: {product.color}{!product.image?' · Chờ ảnh đúng màu':''}</small>}
              {product.colors && <small>Màu theo danh mục: {product.colors}</small>}
              {product.note && <small className="assistant-product-note">{product.note}</small>}<small className="assistant-product-link">Xem sản phẩm →</small></span></Link>
          </div>)}
        </div>)}
        {!messages.length && !pending && <div className="assistant-suggestions">{suggestions.map(suggestion => <button key={suggestion} onClick={() => void send(suggestion)}>{suggestion}</button>)}</div>}
        {!pending && messages.at(-1)?.role === 'assistant' && !!messages.at(-1)?.followups?.length && <div className="assistant-suggestions">{messages.at(-1)?.followups?.map(suggestion=><button key={suggestion} onClick={()=>void send(suggestion)}>{suggestion}</button>)}</div>}
        {pending && <p className="assistant-bubble" role="status">Em đang tra cứu danh mục và thông tin sản phẩm…</p>}
        {error && <p className="assistant-error" role="alert">{error}</p>}
      </div>
      <div className="assistant-contact">{zaloUrl ? <a href={zaloUrl} target="_blank" rel="noopener noreferrer" className="assistant-zalo">Báo giá qua Zalo ↗</a> : <Link href="/lien-he">Báo giá qua Zalo / Liên hệ</Link>}<Link href="/ban-si">Báo giá sỉ</Link></div>
      {zaloUrl && messages.length > 0 && <div className="assistant-copy"><button type="button" onClick={async () => { try { const last = messages.filter(m => m.role === 'assistant').at(-1); const selected = last?.products?.map(p => p.title + ' (' + p.sku + ')').join(', '); await navigator.clipboard.writeText('Xin chào Phụ Kiện 665, tôi cần tư vấn/báo giá: ' + messages.filter(m => m.role === 'user').map(m => m.content).join(' | ') + (selected ? '\nSản phẩm quan tâm: ' + selected : '')); setCopied(true) } catch { setError('Chưa sao chép được. Anh/chị có thể nhập yêu cầu trực tiếp trên Zalo.') } }}>{copied ? 'Đã sao chép — dán vào Zalo để gửi' : 'Sao chép yêu cầu báo giá'}</button></div>}
      <form className="assistant-compose" onSubmit={event => { event.preventDefault(); void send(draft) }}>
        <input ref={input} value={draft} onChange={event => setDraft(event.target.value)} maxLength={1600} disabled={pending} placeholder="Nhập tin nhắn…" aria-label="Tin nhắn" />
        <button type="submit" aria-label="Gửi tin nhắn" disabled={pending || !draft.trim()}>↑</button>
      </form>
      <p className="assistant-note">AI có thể sai. Tin nhắn được gửi đến dịch vụ AI để tư vấn; không gửi OTP, thông tin thanh toán hoặc dữ liệu cá nhân.</p>
    </section>}
    <button ref={launcher} type="button" className="assistant-launcher" onClick={() => setOpen(value => !value)} aria-expanded={open} aria-label={open ? 'Đóng chat tư vấn' : 'Mở chat tư vấn AI'}><span aria-hidden="true">{open ? '×' : '◉'}</span>{open ? 'Đóng chat' : preview ? 'Thử 665 AI & danh mục' : 'Trợ lý 665 · 24/7'}</button>
  </div>
}
