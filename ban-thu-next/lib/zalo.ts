import { StoreError } from './store'
import type { Store } from './store'

type ContactNotice = { id: string; name: string; phone: string; message: string }
export const zaloConfigured = () => process.env.VERCEL_ENV === 'production' && Boolean(process.env.PK665_ZALO_BOT_TOKEN?.trim())

async function botCall(method: 'getUpdates' | 'sendMessage', body: Record<string, unknown>) {
  const token = process.env.PK665_ZALO_BOT_TOKEN?.trim()
  if (!zaloConfigured() || !token) throw new StoreError('Chưa cấu hình Bot Token cho website chính thức.', 409)
  try {
    const response = await fetch('https://bot-api.zaloplatforms.com/bot' + encodeURIComponent(token) + '/' + method, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(9000),
    })
    const value = await response.json()
    if (!response.ok || value?.ok !== true) throw new Error()
    return value.result
  } catch {
    // Do not expose a URL containing the token or the provider's response.
    throw new StoreError('Zalo chưa phản hồi thành công. Kiểm tra Bot, kết nối hoặc hạn mức và thử lại.', 502)
  }
}

export async function sendZaloText(chatId: string, text: string) {
  await botCall('sendMessage', { chat_id: chatId, text })
}

export async function pairZalo(code: string) {
  if (!/^665-[0-9a-f]{32}$/.test(code)) throw new StoreError('Mã ghép nối không hợp lệ.')
  const result = await botCall('getUpdates', { timeout: '4' })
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
    const header = '🔔 KHÁCH CẦN TƯ VẤN – PHỤ KIỆN 665\nHọ tên: ' + contact.name + '\nSĐT: ' + contact.phone + '\nNhu cầu: '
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
