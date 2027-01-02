import { StoreError } from './store'
import type { Store } from './store'

type ContactNotice = { id: string; name: string; phone: string; message: string; kind: 'wholesale' | 'support' }
export const zaloConfigured = () => process.env.VERCEL_ENV === 'production' && Boolean(process.env.PK665_ZALO_BOT_TOKEN?.trim())

async function botCall(method: 'getUpdates' | 'sendMessage' | 'getMe' | 'getWebhookInfo', body: Record<string, unknown>) {
  const token = process.env.PK665_ZALO_BOT_TOKEN?.trim()
  if (!zaloConfigured() || !token) throw new StoreError('Chưa cấu hình Bot Token cho website chính thức.', 409)
  // Zalo documents a literal bot token in the path (including the colon).
  // Restrict the alphabet to avoid path injection; never log credentials.
  if (!/^[A-Za-z0-9_-]+:[A-Za-z0-9_-]+$/.test(token)) throw new StoreError('Bot Token không đúng định dạng. Kiểm tra lại Token đầy đủ trong Vercel.', 409)
  let response: Response
  try {
    response = await fetch('https://bot-api.zaloplatforms.com/bot' + token + '/' + method, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(method === 'getUpdates' ? 15000 : 4500),
    })
  } catch {
    console.warn('Zalo API transport failed', method)
    throw new StoreError('Không kết nối được máy chủ Zalo. Vui lòng thử lại.', 409)
  }
  let value
  try { value = await response.json() } catch {
    console.warn('Zalo API non-JSON', method, response.status)
    throw new StoreError('Máy chủ Zalo trả phản hồi không hợp lệ (HTTP ' + response.status + ').', 409)
  }
  if (!response.ok || value?.ok !== true) {
    const rawCode = String(value?.error_code ?? value?.code ?? value?.error?.code ?? '')
    const providerCode = /^-?\d{1,8}$/.test(rawCode) ? rawCode : /^[A-Z_]{2,40}$/.test(rawCode) ? rawCode : 'unknown'
    console.warn('Zalo API rejected', method, response.status, providerCode)
    if (response.status === 401 || response.status === 403 || providerCode === '401' || providerCode === '403') throw new StoreError('Zalo từ chối xác thực Bot. Kiểm tra Token trên Vercel.', 409)
    if (method === 'getUpdates' && response.ok && !value?.result) {
      const diagnostic = String(value?.description ?? value?.message ?? value?.error?.message ?? '').toLowerCase()
      if (diagnostic.includes('webhook')) throw new StoreError('Bot đang dùng Webhook nên không thể nhận mã bằng getUpdates. (Mã Zalo: ' + providerCode + ')', 409)
      if (/token|unauthor|authentic|invalid bot/.test(diagnostic)) throw new StoreError('Zalo không xác thực được Bot. (Mã Zalo: ' + providerCode + ')', 409)
      if (/timeout|time out/.test(diagnostic)) throw new StoreError('Zalo hết thời gian chờ. Gửi lại mã và thử tiếp. (Mã Zalo: ' + providerCode + ')', 409)
    }
    throw new StoreError('Zalo chưa tiếp nhận yêu cầu (HTTP ' + response.status + (providerCode !== 'unknown' ? ', mã ' + providerCode : '') + ').', 409)
  }
  return value.result
}

export async function sendZaloText(chatId: string, text: string) {
  await botCall('sendMessage', { chat_id: chatId, text })
}

export async function pairZalo(code: string) {
  if (!/^665-[0-9a-f]{32}$/.test(code)) throw new StoreError('Mã ghép nối không hợp lệ.')
  await botCall('getMe', {})
  const result = await botCall('getUpdates', { timeout: 10 })
  const message = result?.message
  if (result?.event_name !== 'message.text.received' || message?.text?.trim() !== code ||
      message?.chat?.chat_type !== 'PRIVATE' || message?.from?.is_bot === true ||
      typeof message?.chat?.id !== 'string' || message.chat.id !== message?.from?.id ||
      !/^[A-Za-z0-9._:-]{1,200}$/.test(message.chat.id)) {
    throw new StoreError('Chưa thấy đúng mã trong cuộc trò chuyện riêng với Bot. Anh gửi lại mã rồi bấm kết nối.', 409)
  }
  const chatId: string = message.chat.id
  await sendZaloText(chatId, '✅ Phụ Kiện 665: đã xác nhận kết nối Zalo cá nhân. Đây là tin nhắn thử nghiệm, không có dữ liệu khách hàng.')
  return chatId
}

export async function notifyZaloContact(data: Store, contact: ContactNotice) {
  if (!zaloConfigured()) return
  try {
    const chatId = await data.zaloChat()
    if (!chatId) return
    const header = (contact.kind === 'wholesale' ? '🔔 KHÁCH YÊU CẦU BÁO GIÁ – PHỤ KIỆN 665' : '🔔 KHÁCH CẦN TƯ VẤN – PHỤ KIỆN 665') + '\nHọ tên: ' + contact.name + '\nSĐT: ' + contact.phone + '\nNhu cầu: '
    const footer = '\nMã yêu cầu: ' + contact.id + '\nXem đầy đủ: https://phukien665q10.ap.vn/admin/khach-hang'
    const max = Math.max(0, 2000 - header.length - footer.length - 1)
    const message = contact.message.length > max ? contact.message.slice(0, max) + '…' : contact.message
    await sendZaloText(chatId, header + message + footer)
    await data.recordZaloNotice(contact.id, 'sent')
  } catch {
    // A failed notification never loses the saved consultation or exposes customer data.
    try { await data.recordZaloNotice(contact.id, 'failed') } catch { console.warn('Zalo contact notification audit failed') }
  }
}
