'use client'

import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { contactBarSlug, kindLabel, money, statusLabel } from '../lib/model'
import type { Content, Kind, Version } from '../lib/model'
import { post } from './shop-client'
import { ArticleBody } from './article-body'
import { articleImageMarkdown } from '../lib/article'

export function Login({ demo }: { demo: boolean }) {
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const code = useRef<HTMLInputElement>(null)
  const router = useRouter()
  useEffect(() => {
    if (!cooldown) return
    const timer = window.setTimeout(() => setCooldown(cooldown - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [cooldown])
  useEffect(() => {
    if (sent && !busy) code.current?.focus()
  }, [sent, busy])
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const resend = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'resend'
    const action = demo ? 'demo' : sent && !resend ? 'verify' : 'start'
    if (action === 'start' && cooldown) return
    setError('')
    setBusy(true)
    try {
      const fields = Object.fromEntries(new FormData(event.currentTarget))
      const value = await post('login', { ...fields, action })
      if (value.signedIn) router.refresh()
      else {
        setSent(true)
        setCooldown(60)
        if (code.current) code.current.value = ''
      }
    } catch (problem) { setError((problem as Error).message) } finally { setBusy(false) }
  }
  return <form className="panel form-grid" onSubmit={submit}>
    <h1>Đăng nhập quản trị</h1>
    {demo ? <label>Mật khẩu thử nghiệm<input name="password" required type="password" autoComplete="current-password" /></label> :
      <><label>Email<input name="email" required type="email" autoComplete="email" readOnly={sent || busy} /></label>
        {sent && <>
          <p role="status" className="notice">Mở email của anh và nhập mã OTP để đăng nhập.</p>
          <label>Mã OTP<input ref={code} name="code" required autoComplete="one-time-code" inputMode="numeric"
            pattern="[0-9]{6,10}" maxLength={10} placeholder="Nhập mã trong email" readOnly={busy} /></label>
        </>}
      </>}
    {error && <p role="alert" className="error">{error}</p>}
    <button className="button primary" disabled={busy || (!demo && !sent && cooldown > 0)}>
      {busy ? 'Đang xử lý…' : demo || sent ? 'Đăng nhập' : cooldown ? 'Gửi lại sau ' + cooldown + ' giây' : 'Gửi mã OTP'}
    </button>
    {sent && <div className="actions">
      <button className="button secondary" value="resend" formNoValidate disabled={busy || cooldown > 0}>
        {cooldown ? 'Gửi lại sau ' + cooldown + ' giây' : 'Gửi lại mã'}
      </button>
      <button className="button secondary" type="button" disabled={busy} onClick={() => { setSent(false); setError('') }}>Đổi email</button>
    </div>}
  </form>
}

export function AdminForm({ endpoint, fixed = {}, children, label, confirm }: {
  endpoint: string; fixed?: Record<string, unknown>; children?: ReactNode; label: string; confirm?: string
}) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const router = useRouter()
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (confirm && !window.confirm(confirm)) return
    setError('')
    setMessage('')
    setBusy(true)
    try {
      const form = new FormData(event.currentTarget)
      const input: Record<string, unknown> = { ...Object.fromEntries(form), ...fixed }
      if (input.confirm === 'on') input.confirm = true
      if (form.has('value') && endpoint === 'admin/settings') input.value = JSON.parse(String(form.get('value')))
      await post(endpoint, input)
      setMessage('Đã cập nhật.')
      if (endpoint === 'logout') router.push('/admin')
      router.refresh()
    } catch (problem) { setError(problem instanceof SyntaxError ? 'Cấu hình JSON không hợp lệ.' : (problem as Error).message) } finally { setBusy(false) }
  }
  return <form className="admin-form" onSubmit={submit}>{children}
    <button className={'button ' + (endpoint === 'logout' ? 'secondary' : 'primary')} disabled={busy}>{busy ? 'Đang xử lý…' : label}</button>
    {error && <p className="error" role="alert">{error}</p>}{message && <span role="status" className="saved">{message}</span>}
  </form>
}
const initial: Content = { title: '', slug: '', body: '', image: '', imageAlt: '', mobileImage: '', category: '', sku: '', compatibility: '', family: '', variant: '', archived: false, summary: '', price: null, wholesale: null, seoTitle: '', seoDescription: '', canonical: '', target: 'web', scheduledAt: null }
function editable(value: Version | undefined): Content {
  if (!value) return initial
  return Object.fromEntries(Object.keys(initial).map(key => [key, value[key as keyof Content]])) as Content
}
function asDate(value: string | null) {
  if (!value) return ''
  return new Date(Date.parse(value) + 7 * 3600_000).toISOString().slice(0, 16)
}
export function DraftEditor({ kind, current, source, owner, images, initialSlug, initialFees }: {
  kind: Kind; current?: Version; source?: Version; owner: boolean; images: string[]; initialSlug?: string; initialFees?: string
}) {
  const [payload, setPayload] = useState(() => current ? editable(source ?? current) : kind === 'shipping'
    ? { ...initial, title: 'Phí giao hàng', slug: 'phi-giao-hang', body: initialFees ?? '{}' }
    : { ...initial, slug: initialSlug ?? '' })
  const [latest, setLatest] = useState(current)
  const [device, setDevice] = useState('desktop')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [reviewNote, setReviewNote] = useState('')
  const [inlineAlt, setInlineAlt] = useState('')
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  const saved = useRef(JSON.stringify(editable(current)))
  const router = useRouter()
  const data = useRef({ payload, latest, router })
  const pending = useRef(false)
  data.current = { payload, latest, router }
  const isHomeBanner = kind === 'banner' && payload.slug === 'trang-chu'
  const isContactBar = kind === 'banner' && payload.slug === contactBarSlug
  const canAuto = Boolean(latest?.id && latest.status === 'draft' && !source)
  async function save() {
    if (pending.current) return
    pending.current = true; setBusy(true); setError('')
    const { payload, latest, router } = data.current
    try {
      const row = await post('admin/draft', { id: latest?.id, version: latest?.version, content: payload, kind }) as Version
      setLatest(row)
      saved.current = JSON.stringify(editable(row))
      setPayload(value => value === payload ? editable(row) : value)
      setMessage('Đã lưu nháp v' + row.version)
      if (!latest?.id || source) router.replace('/admin/nhap/' + row.id)
    } catch (problem) { setError((problem as Error).message); setMessage('') }
    finally { pending.current = false; setBusy(false) }
  }
  useEffect(() => {
    if (!canAuto || !payload.title || (kind === 'product' && (!payload.sku || !payload.category)) || JSON.stringify(payload) === saved.current) return
    const timer = window.setTimeout(() => { void save() }, 1300)
    return () => window.clearTimeout(timer)
    // Save reads the latest form and version from the ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payload, canAuto, kind])
  const dirty = JSON.stringify(payload) !== saved.current
  function field(key: keyof Content, label: string, options: { required?: boolean; type?: string } = {}) {
    return <label>{label}<input type={options.type || 'text'} required={options.required} value={typeof payload[key] === 'boolean' ? '' : (payload[key] ?? '')}
      onChange={event => {
        const raw = event.target.value
        const value = options.type === 'number' ? raw === '' ? null : Number(raw) : raw
        setPayload(previous => ({ ...previous, [key]: value }))
      }} min={options.type === 'number' ? 0 : undefined} /></label>
  }
  async function upload(file: File, key: 'image' | 'mobileImage' | 'inline') {
    setUploading(true); setError('')
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error('Ảnh vượt giới hạn 2 MB.')
      const response = await fetch('/api/admin/media', { method: 'POST', headers: { 'X-PK665-Kind': kind }, body: file })
      const result = await response.json()
      if (!response.ok) throw new Error(result.message)
      if (key === 'inline') {
        const markdown = articleImageMarkdown(result.url, inlineAlt)
        const offset = bodyRef.current?.selectionStart
        setPayload(value => {
          const position = offset ?? value.body.length
          return { ...value, body: value.body.slice(0, position) + '\n\n' + markdown + '\n\n' + value.body.slice(position) }
        })
        setInlineAlt('')
      } else setPayload(value => ({ ...value, [key]: result.url }))
      setMessage('Đã tải ảnh. Ảnh xuất hiện công khai theo phiên bản đã duyệt.')
    } catch (error) { setError((error as Error).message) } finally { setUploading(false) }
  }
  async function transition(action: string) {
    if (!latest || dirty || pending.current) return
    pending.current = true; setBusy(true); setError('')
    try {
      const row = await post(action === 'confirm-social' ? 'admin/social' : 'admin/review', { id: latest.id, version: latest.version, action, note: reviewNote }) as Version
      setLatest(row)
      setMessage(action === 'publish' && kind === 'social' ? 'Đã đưa vào hàng chờ đăng thủ công.' : statusLabel[row.status])
      setReviewNote('')
      router.refresh()
    } catch (problem) { setError((problem as Error).message); setMessage('') }
    finally { pending.current = false; setBusy(false) }
  }
  return <div className="edit-grid">
    <div>
      <form className="panel form-grid" onSubmit={event => { event.preventDefault(); void save() }}>
        <div className="edit-status"><span className="tag">{latest ? statusLabel[latest.status] + ' · v' + latest.version : 'Nháp mới'}</span>{dirty && <small>Thay đổi chưa lưu</small>}</div>
        {latest?.note && <p className="notice">{latest.note}</p>}
        {source && <p className="notice">Đang khôi phục từ phiên bản {source.version}. Lưu để tạo bản nháp mới.</p>}
        {field('title', 'Tiêu đề', { required: true })}
        {kind !== 'shipping' && field('slug', 'Slug')}
        {kind === 'product' && <div className="form-pair">{field('sku', 'SKU', { required: true })}{field('category', 'Danh mục', { required: true })}{field('price', 'Giá lẻ (₫)', { type: 'number' })}{field('wholesale', 'Giá sỉ (₫)', { type: 'number' })}</div>}
        {kind === 'product' && <>
          {field('compatibility', 'Dòng máy và chuẩn tương thích')}
          <div className="form-pair">{field('family', 'Mã nhóm biến thể')}{field('variant', 'Tên biến thể')}</div>
          <label className="check"><input type="checkbox" checked={payload.archived} onChange={event => setPayload({ ...payload, archived: event.target.checked })} /> Ngừng bán khi phiên bản này được xuất bản</label>
        </>}
        {kind === 'social' && <label>Kênh đích<select value={payload.target} required onChange={event => setPayload({ ...payload, target: event.target.value })}><option value="web" disabled>Chọn kênh</option><option value="zalo">Zalo</option><option value="facebook">Facebook</option><option value="instagram">Instagram</option><option value="tiktok">TikTok</option></select></label>}
        {kind !== 'shipping' && field('summary', isContactBar ? 'Địa chỉ cửa hàng' : isHomeBanner && payload.mobileImage ? 'Câu bên phải banner' : 'Mô tả ngắn')}
        <label>{kind === 'shipping' ? 'Khu vực và phí bằng đồng (JSON)' : kind === 'menu' ? 'Đường dẫn nội bộ' : isHomeBanner ? 'Mô tả ảnh banner' : isContactBar ? 'Dòng hotline (nội dung hiển thị)' : 'Nội dung'}<textarea ref={bodyRef} rows={isContactBar ? 3 : kind === 'article' ? 14 : 7} value={payload.body} onChange={event => setPayload({ ...payload, body: event.target.value })} /></label>
        {kind === 'article' && <div className="article-edit-tools">
          <p className="muted">Markdown: ## H2, ### H3, - danh sách, bảng với dấu |, [tên liên kết](URL) và ![ALT](URL ảnh). Xem trước hiển thị như bài công khai.</p>
          <label>Mô tả ALT ảnh trong bài<input value={inlineAlt} onChange={event => setInlineAlt(event.target.value)} placeholder="Mô tả nội dung ảnh" /></label>
          <label>Tải và chèn ảnh trong bài<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading || !inlineAlt.trim()} onChange={event => {
            const file = event.target.files?.[0]; event.target.value = ''
            if (file) void upload(file, 'inline')
          }} /></label>
          {field('imageAlt', 'ALT ảnh bìa')}
        </div>}
        {kind !== 'shipping' && !isContactBar && <>
          <datalist id="image-library">{images.map(url => <option key={url} value={url} />)}</datalist>
          {(isHomeBanner ? ['image', 'mobileImage'] as const : ['image'] as const).map(key => {
            const label = key === 'mobileImage' ? 'Ảnh dọc cho điện thoại' : isHomeBanner ? 'Ảnh banner chính' : 'Ảnh hoặc ảnh chia sẻ'
            return <div className="form-pair" key={key}>
              <label>{label}<input type="text" value={payload[key]} list="image-library" onChange={event => setPayload({ ...payload, [key]: event.target.value })} /></label>
              <label>Tải {label.toLowerCase()}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading} onChange={event => {
                const file = event.target.files?.[0]
                if (file) void upload(file, key)
              }} /></label>
            </div>
          })}
        </>}
        <details><summary>{kind === 'shipping' ? 'Lịch xuất bản' : 'SEO và lịch xuất bản'}</summary><div className="form-grid details-form">
          {kind !== 'shipping' && <>{field('seoTitle', 'Tiêu đề SEO')}{field('seoDescription', 'Mô tả SEO')}{field('canonical', 'Canonical (HTTPS)')}</>}
          <label>Lịch xuất bản (giờ Việt Nam)<input type="datetime-local" value={asDate(payload.scheduledAt)} onChange={event => setPayload({ ...payload, scheduledAt: event.target.value ? event.target.value + ':00+07:00' : null })} /></label>
          {kind === 'seo' && <p className="muted">Dùng slug giống trang hoặc sản phẩm cần thay metadata.</p>}
        </div></details>
        {error && <p className="error" role="alert">{error}</p>}{message && <p className="saved" role="status">{message}</p>}
        <button className="button primary" disabled={busy || uploading || (!dirty && Boolean(latest))}>{busy ? 'Đang xử lý…' : 'Lưu bản nháp'}</button>
      </form>
      {latest && !source && <div className="panel workflow">
        <h2>Quy trình duyệt</h2>
        {kind === 'product' && latest.status === 'pending' && owner && <p>Kiểm tra ảnh, mã hàng và giá trước khi duyệt. Sau khi duyệt, chọn Xuất bản để đưa sản phẩm lên website.</p>}
        {kind === 'product' && latest.status === 'approved' && owner && <p>{latest.scheduledAt ? 'Sản phẩm sẽ lên website theo lịch đã duyệt.' : 'Chọn Xuất bản để đưa sản phẩm lên website.'}</p>}
        {dirty && <p>Lưu các thay đổi trước khi chuyển trạng thái.</p>}
        {latest.status === 'draft' && <button className="button primary" disabled={busy || dirty} onClick={() => void transition('submit')}>Gửi chủ cửa hàng duyệt</button>}
        {latest.status === 'pending' && owner && <>
          <label>Ghi chú cho người soạn<textarea rows={2} value={reviewNote} onChange={event => setReviewNote(event.target.value)} /></label>
          <div className="actions"><button className="button primary" disabled={busy || dirty} onClick={() => void transition('approve')}>Duyệt phiên bản {latest.version}</button><button className="button secondary" disabled={busy || dirty || !reviewNote.trim()} onClick={() => void transition('changes')}>Yêu cầu sửa</button></div>
        </>}
        {latest.status === 'approved' && owner && <div className="actions">
          <button className="button primary" disabled={busy || dirty} onClick={() => void transition('publish')}>{kind === 'social' ? 'Đưa vào hàng chờ đăng' : 'Xuất bản phiên bản ' + latest.version}</button>
          {kind === 'social' && <button className="button secondary" disabled={busy || dirty} onClick={() => {
            if (window.confirm('Bạn đã đăng đúng nội dung và đúng kênh?')) void transition('confirm-social')
          }}>Xác nhận đã đăng thủ công</button>}
        </div>}
        {latest.status === 'approved' && latest.scheduledAt && <p>Lịch đã duyệt: {new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(latest.scheduledAt))}</p>}
        {latest.status === 'pending' && !owner && <p>Đang chờ chủ cửa hàng.</p>}
        {latest.status === 'changes' && <p>Chỉnh nội dung và lưu một phiên bản mới để gửi lại.</p>}
        {latest.status === 'published' && <p>Phiên bản đã được xuất bản.</p>}
      </div>}
    </div>
    <aside className="panel preview"><div className="section-head"><h2>Xem trước</h2><div className="actions">
      {['desktop', 'mobile'].map(mode => <button className="button secondary" aria-pressed={device === mode} onClick={() => setDevice(mode)} key={mode}>{mode === 'desktop' ? 'Desktop' : 'Điện thoại'}</button>)}
    </div></div><div className={'preview-frame ' + device}>
      {(() => {
        const image = device === 'mobile' && isHomeBanner && payload.mobileImage ? payload.mobileImage : payload.image
        return image && /^(\/(?!\/)|https:\/\/)/.test(image) ? <img src={image} alt={kind === 'article' ? payload.imageAlt || payload.title : ''} width="560" height="315" /> : null
      })()}
      <small>{kindLabel[kind]}{kind === 'social' ? ' · ' + payload.target : ''}</small><h3>{payload.title || 'Tiêu đề'}</h3>
      {kind === 'product' && <><p>{payload.category} · {payload.sku}</p><strong>{payload.price === null ? 'Liên hệ để nhận giá' : money(payload.price)}</strong></>}
      <p>{payload.summary}</p>{kind === 'article' ? <ArticleBody body={payload.body} /> : <p className="prose">{payload.body}</p>}
    </div></aside>
  </div>
}

export function CsvImport() {
  const [csv, setCsv] = useState('')
  const [rows, setRows] = useState<{ row: number; sku: string; status: string; error: string }[]>([])
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [ready, setReady] = useState(false)
  const router = useRouter()
  async function run(apply: boolean) {
    setBusy(true); setError(''); setMessage('')
    try {
      const result = await post('admin/import', { csv, apply }) as typeof rows
      setRows(result)
      setReady(!apply && result.length > 0 && result.every(row => !row.error))
      if (apply) { setMessage('Đã xử lý ' + result.length + ' dòng. Sản phẩm thay đổi được lưu nháp.'); router.refresh() }
    } catch (problem) { setError((problem as Error).message) } finally { setBusy(false) }
  }
  const labels: Record<string, string> = { new: 'Tạo nháp', update: 'Cập nhật SKU', unchanged: 'Giống bản hiện tại', saved: 'Đã lưu nháp' }
  return <div className="panel form-grid"><h2>Nhập CSV theo SKU</h2>
    <p>Các cột bắt buộc gồm <code>sku</code>, <code>title</code> và <code>category</code>. Tối đa 100 dòng mỗi lần.</p>
    <label>Tệp CSV<input type="file" accept=".csv,text/csv" onChange={async event => {
      const file = event.target.files?.[0]
      if (!file) return
      setRows([]); setReady(false); setError('')
      if (file.size > 59000) { setCsv(''); setError('Tệp vượt quá 59 KB.'); return }
      setCsv(await file.text())
    }} /></label>
    <div className="actions"><button className="button secondary" disabled={!csv || busy} onClick={() => void run(false)}>Xem trước</button><button className="button primary" disabled={!ready || busy} onClick={() => void run(true)}>Lưu các bản nháp</button><a className="button secondary" href="/api/admin/products.csv">Xuất CSV</a></div>
    {error && <p className="error" role="alert">{error}</p>}{message && <p role="status">{message}</p>}
    {rows.length > 0 && <div className="scroll-table"><table><thead><tr><th>Dòng</th><th>SKU</th><th>Kết quả</th></tr></thead><tbody>{rows.map(row => <tr key={row.row}><td>{row.row}</td><td>{row.sku}</td><td className={row.error ? 'error' : ''}>{row.error || labels[row.status]}</td></tr>)}</tbody></table></div>}
  </div>
}

export function ZaloSettings({ configured, connected: initialConnected }: { configured: boolean; connected: boolean }) {
  const [connected, setConnected] = useState(initialConnected)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  async function action(name: 'pair' | 'test' | 'disconnect') {
    if (busy) return
    setBusy(true); setError(''); setStatus('')
    try {
      const response = await fetch('/api/admin/zalo', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ action: name, code }), cache: 'no-store' })
      let result
      try { result = await response.json() } catch { throw new Error('Máy chủ website chưa phản hồi đúng (HTTP ' + response.status + '). Vui lòng thử lại.') }
      if (!response.ok) throw new Error(result.message || 'Không thể ghép nối Zalo.')
      setConnected(Boolean(result.connected))
      setStatus(name === 'disconnect' ? 'Đã ngừng gửi thông báo.' : name === 'pair' ? 'Đã kết nối. Hãy kiểm tra tin nhắn xác nhận trong Zalo.' : 'Zalo đã tiếp nhận tin nhắn thử.')
      if (name === 'pair') setCode('')
    } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  return <section className="panel form-grid">
    <h2>Thông báo tư vấn qua Zalo</h2>
    <p>{configured ? connected ? 'Đã kết nối với Zalo cá nhân.' : 'Chưa ghép tài khoản nhận tin.' : 'Chưa cấu hình Bot Token trên website chính thức.'}</p>
    <p>Khi khách gửi yêu cầu tư vấn, Bot gửi họ tên, điện thoại, nhu cầu và đường dẫn quản trị vào cuộc trò chuyện riêng đã ghép. Yêu cầu vẫn được lưu ngay cả khi Zalo bị gián đoạn.</p>
    {!configured && <p className="notice">Chủ cửa hàng cần cài biến bảo mật PK665_ZALO_BOT_TOKEN tại Vercel (Production), rồi triển khai lại. Không chia sẻ token trong tin nhắn.</p>}
    {configured && !connected && <>
      <button type="button" className="button secondary" disabled={busy} onClick={()=>{setCode('665-'+crypto.randomUUID().replaceAll('-', ''));setError('');setStatus('')}}>Tạo mã ghép nối</button>
      {code && <><label>Mã ghép nối<input value={code} readOnly /></label><button type="button" className="button secondary" onClick={async()=>{try{await navigator.clipboard.writeText(code);setStatus("Đã sao chép mã ghép nối.")}catch{setError("Hãy chọn và sao chép mã trong ô.")}}}>Sao chép mã</button><p>Sao chép mã trên, mở cuộc trò chuyện riêng với Bot Phụ Kiện 665 trên Zalo cá nhân và gửi mã đó. Sau đó bấm nút bên dưới.</p><button type="button" className="button primary" disabled={busy} onClick={()=>action('pair')}>{busy?'Đang kết nối…':'Xác nhận kết nối & gửi tin thử'}</button></>}
    </>}
    {connected&&<div className="actions"><button type="button" className="button primary" disabled={busy||!configured} onClick={()=>action('test')}>Gửi tin nhắn thử</button><button type="button" className="button secondary" disabled={busy} onClick={()=>action('disconnect')}>Ngừng nhận thông báo</button></div>}
    {error&&<p className="error" role="alert">{error}</p>}{status&&<p className="notice" role="status">{status}</p>}
  </section>
}
