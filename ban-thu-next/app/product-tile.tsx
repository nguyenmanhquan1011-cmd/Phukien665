import Link from 'next/link'
import Image from 'next/image'
import { CategoryArt } from './category-art'
import type { ProductTileData } from '../lib/product-ui'

export function ProductTile({ item }: { item: ProductTileData }) {
  const base=item.href.split('?')[0]
  const selected=new URLSearchParams(item.href.split('?')[1] || '').get('mau')
  const inquiry='/lien-he?san-pham='+encodeURIComponent(base.split('/').at(-1) || '')+(selected?'&mau='+encodeURIComponent(selected):'')
  return <article className="product-card product-tile">
    <Link prefetch={false} className="product-media" href={item.href} aria-label={'Xem '+item.title}>
      {item.art ? <CategoryArt kind={item.art} /> : item.image ? (/^\/media\/(?:[\w-]+\/)*[\w.-]+\.(?:jpg|jpeg|png|webp)$/i.test(item.image) ? <Image src={item.image} alt={item.title} width={320} height={260} sizes="(max-width: 480px) 42vw, (max-width: 820px) 28vw, (max-width: 1200px) 22vw, 220px" loading="lazy" /> : <img src={item.image} alt={item.title} width="320" height="260" loading="lazy" decoding="async" />) : <span className="missing-image">Đang cập nhật ảnh</span>}
    </Link>
    <div className="product-text tile-text">
      <span className="eyebrow muted">{item.category}</span>
      <h3><Link prefetch={false} href={item.href}>{item.title}</Link></h3>
      <p className="card-summary">{item.summary || 'Liên hệ để được tư vấn thông số.'}</p>
      <small className="tile-sku">Mã: {item.sku}</small>
      <div className="tile-color-area">{item.colors.length>0 && <div className="card-colors" aria-label={'Màu sắc '+item.title}>{item.colors.map(color=><Link prefetch={false} key={color.key} className={'card-swatch'+(selected===color.key?' selected':'')} href={base+'?mau='+encodeURIComponent(color.key)} aria-label={'Chọn màu '+color.name} title={color.name} aria-current={selected===color.key?'true':undefined}><span style={{background:color.swatch}} /></Link>)}</div>}</div>
      <div className="tile-price">{item.price===null?'Giá theo yêu cầu':new Intl.NumberFormat('vi-VN',{style:'currency',currency:'VND'}).format(item.price)}</div>
      <div className="tile-actions"><Link prefetch={false} className="button primary" href={item.price===null?inquiry:item.href}>{item.price===null?'Hỏi giá':'Xem & mua'}</Link><Link prefetch={false} className="button secondary tile-detail" href={item.href} aria-label={'Chi tiết '+item.title}>Chi tiết</Link></div>
    </div>
  </article>
}
