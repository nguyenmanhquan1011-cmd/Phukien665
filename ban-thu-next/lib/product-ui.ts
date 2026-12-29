import { normalize } from './model'
import type { Product } from './store'
import type { ColorOption } from './product-colors'

export type ProductTileData = Pick<Product, 'title' | 'sku' | 'category' | 'image' | 'price' | 'summary'> & {
  href: string; colors: ColorOption[]; art?: 'white30' | 'fan-original' | 'lensmate-red'
}
export type SearchEntry = { title: string; sku: string; category: string; href: string; image: string; text: string }
export type Spec = { label: string; value: string }
export function normalizedSearch(value: string) {
  return normalize(value).replace(/(\d)[.,](?=\d{3}\b)/g, '$1').replace(/(\d)\s+(w|mah)\b/g, '$1$2').replace(/\s+/g,' ').trim()
}
export function searchText(product: Pick<Product,'title'|'sku'|'category'|'compatibility'|'summary'|'body'|'variant'>, colors: ColorOption[] = []) {
  const aliases: Record<string,string> = {
    'Sạc dự phòng':'power bank powerbank pin du phong', 'Củ sạc':'coc sac adapter charger',
    'Cáp sạc':'day sac cap usb cable', 'Bộ sạc':'cu cap combo sac', 'Bộ sạc GaN':'gan combo sac',
    'Kính cường lực':'kinh dan bao ve man hinh', 'Tai nghe':'earbuds bluetooth', 'Quạt cầm tay':'quat mini fan',
  }
  return normalizedSearch([product.title,product.sku,product.category,product.compatibility,product.summary,product.body,product.variant,aliases[product.category],...colors.map(c=>c.name)].filter(Boolean).join(' '))
}
export function matchesSearch(haystack: string, query: string) {
  const words=normalizedSearch(query).split(/\s+/).filter(Boolean)
  return words.every(word=>haystack.includes(word))
}
export function searchRank(entry: Pick<SearchEntry,'title'|'sku'|'category'|'text'>, query: string) {
  const q=normalizedSearch(query)
  if (!q || !matchesSearch(entry.text,q)) return -1
  const title=normalizedSearch(entry.title), sku=normalizedSearch(entry.sku), category=normalizedSearch(entry.category)
  return (sku===q?100:sku.startsWith(q)?50:0)+(title.includes(q)?30:0)+(category.includes(q)?20:0)+(title.split(' ').filter(w=>q.includes(w)).length)
}
export function cleanSummary(summary: string, sku: string) {
  const parts=summary.split('•').map(x=>x.trim()).filter(Boolean)
  return parts.filter(x=>x!==sku && !/^SLM-[A-Z\d-]+(?:\s*\/\s*SLM-[A-Z\d-]+)*$/i.test(x)).join(' • ') || summary
}
export function specRows(body: string): Spec[] {
  const rows: Spec[]=[]
  for (const raw of body.split(/\r?\n/)) {
    const line=raw.trim()
    if (!line) continue
    const match=line.match(/^([^:]{2,80}):\s*(.*)$/)
    if (match) rows.push({label:match[1].trim(),value:match[2].trim()})
    else if (rows.length && !rows.at(-1)!.value) rows.at(-1)!.value=line
    else rows.push({label:'Thông tin',value:line})
  }
  return rows.filter(row=>row.value)
}
export function compareSpecs(body: string): Spec[] {
  const groups: [string,RegExp][] = [
    ['Dung lượng',/dung luong cell|dung luong pin$/], ['Dung lượng định mức',/dung luong pin dinh muc/],
    ['Công suất tối đa',/cong suat (sac )?toi da/], ['Sạc không dây',/cong suat sac khong day/],
    ['Cổng kết nối',/so luong cong|cong ket noi|chuan ket noi/], ['Chuẩn sạc',/chuan sac/],
    ['Loại pin',/loai pin/], ['Tính năng khác',/tinh nang khac/], ['Tính năng bảo vệ',/tinh nang bao ve/],
    ['Chất liệu',/chat lieu/], ['Kích thước',/kich thuoc/], ['Trọng lượng',/trong luong/],
  ]
  const output=new Map<string,string>()
  for (const row of specRows(body)) {
    const group=groups.find(([,pattern])=>pattern.test(normalize(row.label)))
    if(group && !output.has(group[0])) output.set(group[0],row.value)
  }
  return [...output].map(([label,value])=>({label,value}))
}
