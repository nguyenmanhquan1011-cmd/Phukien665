'use client'

import { useState } from 'react'
import Link from 'next/link'
import { CategoryArt } from './category-art'
import type { CategoryArtKind } from './category-art'
import { money } from '../lib/model'
import type { Product } from '../lib/store'

type Card = Pick<Product, 'title' | 'sku' | 'category' | 'image' | 'price'> & { href: string; art?: CategoryArtKind }

export function HomeProducts({ products, categories }: { products: Card[]; categories: string[] }) {
  const [category, setCategory] = useState('')
  const visible = products.filter(item => !category || item.category === category).slice(0, 6)
  const catalog = category ? '/san-pham?loai=' + encodeURIComponent(category) : '/san-pham'
  const shortcuts: { name: string; image?: string; art?: CategoryArtKind }[] = [
    { name: 'Bộ sạc', art: 'white30' },
    { name: 'Củ sạc', image: '/media/category-cutouts/gold.webp' },
    { name: 'Sạc dự phòng', art: 'lensmate-red' },
    { name: 'Cáp sạc', image: '/media/category-cutouts/cable.webp' },
  ]
  return <section className="wrap home-products" aria-labelledby="featured-heading">
    <div className="featured-head">
      <h2 id="featured-heading">Phụ kiện nổi bật</h2>
      <Link className="text-link" href={catalog}>Xem tất cả <span aria-hidden="true">→</span></Link>
      {categories.length > 1 && <div className="featured-filters" role="group" aria-label="Lọc phụ kiện nổi bật">
        {['', ...categories].map(name => <button type="button" key={name} aria-pressed={category === name}
          onClick={() => setCategory(name)}>{name || 'Tất cả'}</button>)}
      </div>}
    </div>
    <div className="featured-shortcuts" aria-label="Chọn nhóm phụ kiện">
      {shortcuts.filter(item => categories.includes(item.name)).map(item => <button className="featured-shortcut" key={item.name} type="button"
        onClick={() => setCategory(item.name)} aria-pressed={category === item.name}>
        <span className="featured-shortcut-art">
          {item.art ? <CategoryArt kind={item.art} /> : <img src={item.image} alt="" width="160" height="160" loading="lazy" />}
        </span>
        <span><strong>{item.name}</strong><small>Xem danh mục</small></span>
      </button>)}
    </div>
    <p role="status" className="sr-only">{visible.length} sản phẩm {category || 'nổi bật'}</p>
    {visible.length ? <div className="product-grid">{visible.map(item =>
      <article className="product-card" key={item.sku}>
        <Link className="featured-card" href={item.href}>
          <div className="product-media">
            {item.art ? <CategoryArt kind={item.art} /> : item.image ? <img src={item.image} alt="" width="200" height="200" loading="lazy" />
              : <span className="missing-image">Đang cập nhật ảnh</span>}
          </div>
          <div className="product-text">
            <span className="featured-category">{item.category}</span>
            <h3>{item.title}</h3>
            <small>{item.sku}</small>
            <div className="card-end"><strong>{item.price === null ? 'Liên hệ' : money(item.price)}</strong>
              <span aria-hidden="true">↗</span>
            </div>
          </div>
        </Link>
      </article>
    )}</div> : <p>Danh mục đang được cập nhật.</p>}
  </section>
}
