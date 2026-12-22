'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createClient, type OAuthAuthorizationDetails } from '@supabase/supabase-js'

type Props = { id: string; url: string; publishableKey: string; clientId: string; ownerId: string }
const storageKey = 'pk665-oauth-consent'

export function Consent({ id, url, publishableKey, clientId, ownerId }: Props) {
  const [supabase] = useState(() => createClient(url, publishableKey, { auth: {
    flowType: 'pkce', storageKey, autoRefreshToken: false, detectSessionInUrl: false,
  } }))
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [details, setDetails] = useState<OAuthAuthorizationDetails | null>(null)
  const started = useRef(false)

  function redirect(url: string) {
    localStorage.removeItem(storageKey)
    localStorage.removeItem(storageKey + '-code-verifier')
    window.location.assign(url)
  }

  async function authorizationDetails(userId?: string) {
    if (userId !== ownerId) throw new Error('Email này chưa có quyền chủ cửa hàng.')
    const authorization = await supabase.auth.oauth.getAuthorizationDetails(id)
    if (authorization.error || !authorization.data) throw new Error('Yêu cầu OAuth đã hết hạn hoặc không hợp lệ.')
    if ('redirect_url' in authorization.data) {
      redirect(authorization.data.redirect_url)
      return
    }
    if (authorization.data.client.id !== clientId) throw new Error('Ứng dụng này chưa được cấp quyền cho MCP.')
    setDetails(authorization.data)
  }

  useEffect(() => {
    if (started.current) return
    started.current = true
    const callback = new URL(window.location.href)
    const authCode = callback.searchParams.get('code')
    if (!authCode) return
    callback.searchParams.delete('code')
    window.history.replaceState(null, '', callback)
    setBusy(true)
    supabase.auth.exchangeCodeForSession(authCode).then(async ({ data, error }) => {
      if (error) throw error
      await authorizationDetails(data.user?.id)
    }).catch(() => setMessage('Liên kết email không hợp lệ. Hãy gửi liên kết mới từ trình duyệt này.')).finally(() => setBusy(false))
  }, [])

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    try {
      if (!sent) {
        const callback = new URL('/oauth/consent', window.location.origin)
        callback.searchParams.set('authorization_id', id)
        const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: callback.href } })
        if (error) throw error
        setSent(true)
        setMessage('Kiểm tra email quản trị. Mở liên kết xác minh trong cùng trình duyệt hoặc nhập mã OTP nếu email có mã.')
        return
      }
      const { data, error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' })
      if (error) throw error
      await authorizationDetails(data.user?.id)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Không thể xác thực. Vui lòng thử lại.')
    } finally {
      setBusy(false)
    }
  }

  async function decide(approve: boolean) {
    if (!details) return
    setBusy(true)
    setMessage('')
    try {
      const result = approve ? await supabase.auth.oauth.approveAuthorization(id) : await supabase.auth.oauth.denyAuthorization(id)
      if (result.error || !result.data) throw new Error('Không thể xử lý yêu cầu OAuth. Hãy thử lại.')
      redirect(result.data.redirect_url)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Không thể xử lý yêu cầu.')
    } finally {
      setBusy(false)
    }
  }

  return <main id="main" style={{ maxWidth: 560, margin: '4rem auto', padding: '1.5rem', background: 'white', border: '1px solid #ddd', borderRadius: 12 }}>
    <h1>Kết nối Codex với Phụ Kiện 665</h1>
    {details ? <>
      <p>Ứng dụng <strong>{details.client.name}</strong> yêu cầu quyền xem, tạo và gửi bản nháp nội dung để chủ cửa hàng duyệt.</p>
      <p>Địa chỉ chuyển hướng: {details.redirect_uri}</p>
      <p>Quyền OAuth: {details.scope}</p>
      <button disabled={busy} onClick={() => decide(true)}>Cho phép kết nối</button>{' '}
      <button disabled={busy} onClick={() => decide(false)}>Từ chối</button>
    </> : <form onSubmit={signIn} style={{ display: 'grid', gap: '1rem' }}>
      <p>Xác minh email chủ cửa hàng để cấp quyền MCP.</p>
      <label>Email quản trị<input type="email" required autoComplete="email" value={email} readOnly={sent} onChange={event => setEmail(event.target.value)} /></label>
      {sent && <label>Mã OTP (nếu có)<input value={code} onChange={event => setCode(event.target.value)} autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6,10}" required /></label>}
      <button disabled={busy}>{sent ? 'Xác minh mã OTP' : 'Gửi email xác minh'}</button>
      {sent && <button type="button" disabled={busy} onClick={() => { setSent(false); setCode('') }}>Gửi lại email</button>}
    </form>}
    {message && <p role="status">{message}</p>}
  </main>
}
