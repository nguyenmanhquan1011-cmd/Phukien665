'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'

export type CategoryItem = { name: string; href: string; image?: string; count: number }

export function CategoryCarousel({ items }: { items: CategoryItem[] }) {
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [visible, setVisible] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)
  const stage = useRef<HTMLDivElement>(null)
  const swipeStart = useRef<number | null>(null)
  const total = items.length
  const current = active % total

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const updateMotion = () => setReducedMotion(motion.matches)
    updateMotion()
    motion.addEventListener('change', updateMotion)
    const observer = new IntersectionObserver(entries => setVisible(entries[0].isIntersecting), { threshold: 0.35 })
    if (stage.current) observer.observe(stage.current)
    return () => { motion.removeEventListener('change', updateMotion); observer.disconnect() }
  }, [])

  useEffect(() => {
    if (total < 2 || paused || hovered || focused || !visible || reducedMotion) return
    const timer = window.setInterval(() => setActive(index => (index + 1) % total), 2900)
    return () => window.clearInterval(timer)
  }, [total, paused, hovered, focused, visible, reducedMotion])

  function move(step: number) {
    setPaused(true)
    setActive(index => (index + step + total) % total)
  }

  const selected = items[current]
  return <div className="category-carousel" aria-roledescription="băng chuyền" aria-label="Danh mục phụ kiện"
    onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
    onFocusCapture={() => setFocused(true)} onBlurCapture={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false)
    }}>
    <div className="category-orbit" ref={stage}
      onTouchStart={event => { swipeStart.current = event.touches[0].clientX }}
      onTouchEnd={event => {
        if (swipeStart.current === null) return
        const distance = event.changedTouches[0].clientX - swipeStart.current
        if (Math.abs(distance) > 45) move(distance < 0 ? 1 : -1)
        swipeStart.current = null
      }} onTouchCancel={() => { swipeStart.current = null }}>
      <ul className="category-orbit-items">{items.map((item, index) => {
        const offset = (index - current + Math.floor(total / 2) + total) % total - Math.floor(total / 2)
        const angle = offset * (2 * Math.PI / Math.max(3, Math.min(total, 7)))
        const depth = (1 + Math.cos(angle)) / 2
        const shown = Math.abs(offset) <= 3
        const style = {
          '--orbit-x': Math.sin(angle) * 35 + '%',
          '--orbit-y': (1 - depth) * -39 + '%',
          '--orbit-scale': 0.60 + depth * 0.40,
          '--orbit-opacity': 0.34 + depth * 0.66,
          zIndex: Math.round(depth * 100),
          visibility: shown ? 'visible' : 'hidden',
        } as CSSProperties
        return <li className="category-orbit-item" style={style} key={item.href}>
          <Link href={item.href} className={'category-orbit-link' + (index === current ? ' is-active' : '')}
            aria-label={`${item.name}, ${item.count} sản phẩm`} tabIndex={shown ? 0 : -1}>
            {item.image ? <img src={item.image} alt="" width="240" height="240" loading="lazy" draggable={false} /> : <span className="category-orbit-placeholder">{item.name}</span>}
          </Link>
        </li>
      })}</ul>
      {total > 1 && <>
        <button className="category-orbit-nav previous" type="button" onClick={() => move(-1)} aria-label="Danh mục trước">‹</button>
        <button className="category-orbit-nav next" type="button" onClick={() => move(1)} aria-label="Danh mục tiếp theo">›</button>
      </>}
    </div>
    <div className="category-orbit-caption" aria-live={paused ? 'polite' : 'off'}>
      <Link href={selected.href}><strong>{selected.name}</strong><span>{selected.count} sản phẩm <span aria-hidden="true">· Xem danh mục →</span></span></Link>
    </div>
    {total > 1 && <div className="category-orbit-controls">
      <div className="category-orbit-dots" aria-label="Chọn danh mục">{items.map((item, index) => <button key={item.href} type="button" aria-label={`Hiện ${item.name}`} aria-pressed={index === current} onClick={() => { setPaused(true); setActive(index) }} />)}</div>
      {!reducedMotion && <button className="category-orbit-pause" type="button" onClick={() => setPaused(value => !value)} aria-label={paused ? 'Tiếp tục tự xoay' : 'Tạm dừng tự xoay'}>{paused ? '▶' : 'Ⅱ'}</button>}
    </div>}
  </div>
}
