export const kinds = ['product', 'article', 'page', 'banner', 'menu', 'seo', 'social', 'response', 'shipping'] as const
export type Kind = typeof kinds[number]
export const contactBarSlug = 'thanh-thong-tin'
export const isOfferBanner = (slug: string) => slug !== 'trang-chu' && slug !== contactBarSlug
export const roles = ['owner', 'editor', 'sales', 'shipping', 'support'] as const
export type Role = typeof roles[number]
export type Actor = { id: string; role: Role; source: 'web' | 'mcp' }
export type Content = {
  title: string; slug: string; body: string; image: string; planId?: string; imageAlt?: string; mobileImage: string; category: string; sku: string;
  compatibility: string; family: string; variant: string; archived: boolean; summary: string; price: number | null; wholesale: number | null;
  seoTitle: string; seoDescription: string; canonical: string; target: string; scheduledAt: string | null;
}
export type Version = Content & {
  id: string; kind: Kind; version: number; status: 'draft' | 'pending' | 'approved' | 'published' | 'changes';
  actor: string; approved_by: string | null; note: string; updated_at: string;
}
export const kindLabel: Record<Kind, string> = {
  product: 'Sản phẩm', article: 'Bài viết', page: 'Trang', banner: 'Banner',
  menu: 'Menu', seo: 'SEO', social: 'Mạng xã hội', response: 'Phản hồi', shipping: 'Phí giao hàng',
}
export const statusLabel: Record<Version['status'], string> = {
  draft: 'Nháp', pending: 'Chờ chủ cửa hàng duyệt', approved: 'Đã duyệt',
  published: 'Đã xuất bản', changes: 'Yêu cầu sửa',
}
export const roleLabel: Record<Role, string> = {
  owner: 'Chủ cửa hàng', editor: 'Biên tập', sales: 'Bán hàng', shipping: 'Kho và giao hàng', support: 'CSKH',
}
export const kindRights: Record<Role, readonly Kind[]> = {
  owner: kinds, editor: ['article', 'page', 'banner', 'menu', 'seo', 'social'],
  sales: ['product'], shipping: [], support: ['response'],
}
export const transitions: Record<string, string[]> = {
  pending: ['confirmed', 'cancelled'], confirmed: ['packing', 'cancelled'],
  packing: ['handed_off', 'cancelled'], handed_off: ['delivered', 'returned'], delivered: ['returned'],
  cancelled: [], returned: [],
}
export const orderLabel: Record<string, string> = {
  pending: 'Chờ xác nhận', confirmed: 'Đã xác nhận', packing: 'Đang soạn hàng',
  handed_off: 'Đã bàn giao', delivered: 'Đã giao', cancelled: 'Đã hủy', returned: 'Đã hoàn',
}
export const normalize = (value: string) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd')
export const slugify = (value: string) => normalize(value).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
export const money = (amount: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount)

export function todayInVietnam() {
  const local = new Date().toLocaleDateString('en-GB', { timeZone: 'Asia/Ho_Chi_Minh' })
  return local.split('/').reverse().join('-')
}
