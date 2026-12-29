import catalog from '../data/salaman-products.json' with { type: 'json' }
import { slugify } from './model'
import type { Product } from './store'

export type ColorOption = { key: string; name: string; swatch: string }
const palette: Record<string, string> = {
  'trang': '#f5f5f3', 'den': '#17191d', 'xanh': '#4b91d1', 'tim': '#8054a8',
  'tim-nhat': '#c6b7d9', 'do': '#9d3d50', 'cam': '#e68b35', 'xam': '#9ba2ab',
  'be': '#ddc9ae', 'bac-trang': '#d4d7da', 'vang-sa-mac': '#d4ad63',
  'den-navy': 'linear-gradient(135deg,#17191d 50%,#243854 50%)',
  'vang-den': 'linear-gradient(135deg,#d4ad63 50%,#17191d 50%)',
}
function namesFrom(value?: string) {
  const listed = value?.match(/(?:^|[\n;])\s*Màu(?: sắc)?\s*:\s*([^\n;]+)/i)?.[1]
  return listed ? listed.split(/,|\s+và\s+/i).map(name => name.replace(/\s*\(theo ảnh\)\s*/gi, '').trim()).filter(Boolean) : []
}

export function productColorOptions(product: Pick<Product, 'id' | 'sku' | 'compatibility'>): ColorOption[] {
  const current = namesFrom(product.compatibility)
  const source = current.length ? current : namesFrom(catalog.find(item => item.sku === product.sku)?.compatibility)
  // Red Lensmate uses the approved user-supplied product photo.
  const names = product.id === 'slm-pb10-02' ? [...source, 'Đỏ'] : source
  const unique = new Map<string, ColorOption>()
  for (const value of names) {
    const key = slugify(value)
    if (key && palette[key] && !unique.has(key)) unique.set(key, { key, name: value.charAt(0).toUpperCase() + value.slice(1), swatch: palette[key] })
  }
  return [...unique.values()]
}
export function colorHref(href: string, key: string) {
  return href.split('?')[0] + '?mau=' + encodeURIComponent(key)
}
export function colorPhoto(product: Pick<Product, 'id'>, key?: string) {
  if (product.id === 'slm-pd30-06' && key === 'den') return '/media/category-cutouts/charger-30w-black.webp'
  if (product.id === 'slm-pb10-02' && key === 'do') return '/media/lensmate-do-cutout.webp'
  if (product.id === 'slm-pb10-02' && key === 'tim') return '/media/category-cutouts/lensmate-purple.webp'
  if (product.id === 'slm-bp10-01' && key === 'xanh') return '/media/category-cutouts/airfan-blue.webp'
  return undefined
}

// The shop owner asked to remove the white Lensmate catalogue artwork from public display.
// Retain its saved record and use the approved original cutout in storefront surfaces.
export function displayProductPhoto(product: Pick<Product,'id'|'image'>) {
  return product.id === 'slm-pb10-02' ? '/media/lensmate-do-cutout.webp' : product.image
}
