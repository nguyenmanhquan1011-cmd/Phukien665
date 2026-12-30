import { normalize } from './model.ts'

const clean = (s:string) => normalize(s).replace(/[^a-z0-9]+/g,' ').trim()
export type CatalogIntent = { categories: string[] | null; label: string }
const groups: Array<{ match:RegExp; categories:string[]; label:string }> = [
  {match:/\b(sac du phong|pin du phong|pin sac du phong|sdp|power ?bank)\b/,categories:['Sạc dự phòng'],label:'sạc dự phòng'},
  {match:/\b(bo sac gan)\b/,categories:['Bộ sạc GaN'],label:'bộ sạc GaN'},
  {match:/\b(bo sac|combo sac)\b/,categories:['Bộ sạc','Bộ sạc GaN'],label:'bộ sạc'},
  {match:/\b(cu sac|coc sac|adapter|dau sac)\b/,categories:['Củ sạc'],label:'củ sạc'},
  {match:/\b(cap sac|day sac|cap usb|day cap|cap|day)\b/,categories:['Cáp sạc'],label:'cáp sạc'},
  {match:/\b(tai nghe|airpods|airpod|headphone)\b/,categories:['Tai nghe'],label:'tai nghe'},
  {match:/\b(kinh cuong luc|cuong luc|kinh dan|mieng dan man hinh)\b/,categories:['Kính cường lực'],label:'kính cường lực'},
  {match:/\b(quat cam tay|quat da|quat mini|quat)\b/,categories:['Quạt cầm tay'],label:'quạt cầm tay'},
  {match:/\b(tau sac|sac oto|sac o to|sac xe hoi)\b/,categories:['Tẩu sạc'],label:'tẩu sạc'},
  {match:/\b(phu kien khac|gia do|the dinh vi)\b/,categories:['Phụ kiện khác'],label:'phụ kiện khác'},
]
const allWords = /\b(tat ca|toan bo|day du|het|danh sach|catalog|cac mau|cac loai|nhung mau|nhung loai|co nhung|co bao nhieu|nhung san pham)\b/
const technical = /\b(so sanh|khac nhau|nen chon|tuong thich|bao hanh|bi loi|khong vao|khong sac|chai pin|dung the nao|dung luong bao nhieu|cong suat bao nhieu|bao lau|len may bay|co an toan|tai sao|vi sao|huong dan|co tot|tot nhat|nen mua|nao tot|nao phu hop)\b/
const specific = /\b(lensmate|airfan|gopower|xs lim|xslim|future|tatto|gold|nextgen|next gen|nano|edge|e3c|pro 2|pro2|slm|iphone|samsung|macbook|laptop|\d+\s*w|\d+\s*mah|\d+\s*k)\b/
export function catalogIntent(last:string, earlierUsers:string[]=[]): CatalogIntent | null {
  const q=clean(last)
  if (!q) return null
  const broad=allWords.test(q)
  let found=groups.filter(g=>g.match.test(q))
  // Separate the specific GaN category from the generic kit category.
  if (/\bbo sac gan\b/.test(q)) found=found.filter(g=>g.label!=='bộ sạc')
  // Do not interpret "dây tích hợp" in an inquiry on a specific product as a catalog request.
  if (technical.test(q) && !broad) return null
  if (specific.test(q) && !broad) return null
  if (found.length) {
    return {categories:[...new Set(found.flatMap(g=>g.categories))],label:found.map(g=>g.label).join(', ')}
  }
  if (/^(tat ca|xem tat ca|cho xem tat ca|cho anh xem tat ca|cho minh xem tat ca|liet ke het)$/.test(q)) {
    for (const past of [...earlierUsers].reverse()) {
      const old=groups.find(g=>g.match.test(clean(past)))
      if(old) return {categories:old.categories,label:old.label}
    }
    return {categories:null,label:'sản phẩm'}
  }
  if (/\b(tat ca san pham|toan bo san pham|danh muc san pham|danh sach san pham|cac san pham khac|tat ca phu kien|toan bo phu kien)\b/.test(q) || /^(san pham|phu kien|xem san pham|xem phu kien|catalog|cho xem san pham|co san pham gi|co nhung san pham gi)$/.test(q)) return {categories:null,label:'sản phẩm'}
  if (/^(sac|sac nhanh|cac loai sac|tat ca sac|danh sach sac)$/.test(q)) return {categories:['Củ sạc','Bộ sạc','Bộ sạc GaN','Sạc dự phòng','Cáp sạc','Tẩu sạc'],label:'phụ kiện sạc'}
  return null
}
