import { Consent } from './consent'

export const dynamic = 'force-dynamic'

export default async function ConsentPage({ searchParams }: { searchParams: Promise<{ authorization_id?: string }> }) {
  const { authorization_id: id } = await searchParams
  const url = process.env.PK665_SUPABASE_URL ?? process.env.SUPABASE_URL
  const key = process.env.PK665_SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_PUBLISHABLE_KEY
  const clientId = process.env.PK665_OAUTH_CODEX_CLIENT
  const ownerId = process.env.PK665_OWNER_ID
  if (!id || !url || !key || !clientId || !ownerId) {
    return <main id="main" style={{ maxWidth: 600, margin: '4rem auto', padding: '1rem' }}><h1>Kết nối Phụ Kiện 665</h1><p>Yêu cầu OAuth không hợp lệ hoặc chưa được cấu hình.</p></main>
  }
  return <Consent id={id} url={url} publishableKey={key} clientId={clientId} ownerId={ownerId} />
}
