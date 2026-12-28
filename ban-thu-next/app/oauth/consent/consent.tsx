'use client'

import { useState, type FormEvent } from 'react'
import { createClient, type OAuthAuthorizationDetails } from '@supabase/supabase-js'

type Props = { id: string; url: string; publishableKey: string; clientId: string; ownerId: string }

export function Consent({ id, url, publishableKey, clientId, ownerId }: Props) {
  const [supabase] = useState(() => createClient(url, publishableKey, { auth: {
    persistSession: false, autoRefreshToken: false, detectSessionInUrl: false,
  } }))
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [details, setDetails] = useState<OAuthAuthorizationDetails | null>(null)
  async function authorizationDetails(userId?: string) {
    if (userId !== ownerId) throw new Error('Email này chưa có quyền chủ cửa hàng.')
    const authorization = await supabase.auth.oauth.getAuthorizationDetails(id)
    if (authorization.error || !authorization.data) throw new Error('Yêu cầu OAuth đã hết hạn hoặc không hợp lệ.')
    if ('redirect_url' in authorization.data) {
      window.location.assign(authorization.data.redirect_url)
      return
    }
    if (authorization.data.client.id !== clientId) throw new Error('Ứng dụng này chưa được cấp quyền cho MCP.')
    setDetails(authorization.data)
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    try {
      if (!sent) {
        const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } })
        if (error) throw error
        setSent(true)
        setMessage('Kiểm tra email quản trị và nhập mã OTP.')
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
      window.location.assign(result.data.redirect_url)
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
      {sent && <label>Mã OTP<input value={code} onChange={event => setCode(event.target.value)} autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6,10}" required /></label>}
      <button disabled={busy}>{sent ? 'Xác minh mã OTP' : 'Gửi email xác minh'}</button>
      {sent && <button type="button" disabled={busy} onClick={() => { setSent(false); setCode('') }}>Gửi lại email</button>}
    </form>}
    {message && <p role="status">{message}</p>}
  </main>
}
