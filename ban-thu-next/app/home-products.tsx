'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ProductTile } from './product-tile'
import type { ProductTileData } from '../lib/product-ui'

type Card = ProductTileData

export function HomeProducts({ products, categories }: { products: Card[]; categories: string[] }) {
  const [category, setCategory] = useState('')
  const visible = products.filter(item => !category || item.category === category).slice(0, 6)
  const catalog = category ? '/san-pham?loai=' + encodeURIComponent(category) : '/san-pham'
  return <section className="wrap home-products" aria-labelledby="featured-heading">
    <div className="featured-head">
      <h2 id="featured-heading">Phụ kiện nổi bật</h2>
      <Link className="text-link" href={catalog}>Xem tất cả <span aria-hidden="true">→</span></Link>
      {categories.length > 1 && <div className="featured-filters" role="group" aria-label="Lọc phụ kiện nổi bật">
        {['', ...categories].map(name => <button type="button" key={name} aria-pressed={category === name}
          onClick={() => setCategory(name)}>{name || 'Tất cả'}</button>)}
      </div>}
    </div>
    <p role="status" className="sr-only">{visible.length} sản phẩm {category || 'nổi bật'}</p>
    {visible.length ? <div className="product-grid">{visible.map(item =>
      <ProductTile key={item.href} item={item} />
    )}</div> : <p>Danh mục đang được cập nhật.</p>}
  </section>
}
