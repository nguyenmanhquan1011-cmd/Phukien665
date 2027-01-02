'use client'

import Link from 'next/link'
import { CategoryArt } from './category-art'
import type { CategoryArtKind } from './category-art'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'

export type CategoryItem = { name: string; href: string; image?: string; art?: CategoryArtKind; count?: number }

const millisecondsPerItem = 2400
const touchResumeDelay = 700
const longPressDuration = 350
const touchClickDelay = 1000
const wrap = (index: number, total: number) => ((index % total) + total) % total

function orbitStyle(index: number, phase: number, total: number) {
  const angle = (index - phase) * 2 * Math.PI / total
  const depth = (1 + Math.cos(angle)) / 2
  return {
    '--orbit-x': Math.sin(angle) * 39,
    '--orbit-y': `${(1 - depth) * -100}%`,
    '--orbit-scale': .72 + depth * .28,
    '--orbit-opacity': .37 + depth * .63,
    zIndex: Math.round(depth * 100),
  }
}

export function CategoryCarousel({ items }: { items: CategoryItem[] }) {
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [touching, setTouching] = useState(false)
  const [visible, setVisible] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)
  const [target, setTarget] = useState<number | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  const [pageVisible, setPageVisible] = useState(true)
  const elements = useRef<(HTMLLIElement | null)[]>([])
  const phase = useRef(0)
  const activeRef = useRef(0)
  const swipeStart = useRef<number | null>(null)
  const touchResumeTimer = useRef<number | null>(null)
  const touchStartedAt = useRef<number | null>(null)
  const blockTouchClickUntil = useRef(0)
  const total = items.length
  const current = wrap(active, total)
  const interactionPaused = hovered || touching

  const paint = useCallback((position: number) => {
    phase.current = position
    elements.current.forEach((element, index) => {
      if (!element || index >= total) return
      const style = orbitStyle(index, position, total)
      // Update composited properties directly rather than invalidating inherited CSS variables.
      element.style.transform = `translate3d(calc(-50% + ${style['--orbit-x']}cqw), calc(-50% + ${style['--orbit-y']}), 0) scale(${style['--orbit-scale']})`
      element.style.opacity = String(style['--orbit-opacity'])
      const z = String(style.zIndex)
      if (element.style.zIndex !== z) element.style.zIndex = z
    })
    const next = wrap(Math.round(position), total)
    if (next !== activeRef.current) {
      activeRef.current = next
      setActive(next)
    }
  }, [total])

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const updateMotion = () => setReducedMotion(motion.matches)
    updateMotion()
    motion.addEventListener('change', updateMotion)
    const observer = new IntersectionObserver(entries => setVisible(entries[0].isIntersecting), { threshold: 0.35 })
    if (stage.current) {
      observer.observe(stage.current)
    }
    const updatePageVisibility = () => setPageVisible(!document.hidden)
    updatePageVisibility()
    document.addEventListener('visibilitychange', updatePageVisibility)
    return () => { motion.removeEventListener('change', updateMotion); observer.disconnect(); document.removeEventListener('visibilitychange', updatePageVisibility) }
  }, [])

  useEffect(() => () => {
    if (touchResumeTimer.current !== null) window.clearTimeout(touchResumeTimer.current)
  }, [])

  useEffect(() => {
    if (total < 2) return
    if (target !== null && (reducedMotion || !visible)) {
      paint(target)
      setTarget(null)
      return
    }
    if (!visible || !pageVisible || reducedMotion || ((paused || interactionPaused) && target === null)) return

    let frame = 0
    let previousTime: number | null = null
    let lastPaint = 0
    let startedAt: number | null = null
    const start = phase.current
    const duration = target === null ? 0 : Math.min(850, 350 + Math.abs(target - start) * 120)

    function animate(now: number) {
      // Cap automatic orbit painting at 60fps on 90/120Hz displays; manual gestures remain responsive.
      if (target === null && now - lastPaint < 15) { frame = requestAnimationFrame(animate); return }
      lastPaint = now
      if (target !== null) {
        startedAt ??= now
        const progress = Math.min((now - startedAt) / duration, 1)
        paint(start + (target - start) * (1 - (1 - progress) ** 3))
        if (progress === 1) { setTarget(null); return }
      } else if (previousTime !== null) {
        paint(phase.current + Math.min(now - previousTime, 64) / millisecondsPerItem)
      }
      previousTime = now
      frame = requestAnimationFrame(animate)
    }
    frame = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(frame)
  }, [total, visible, pageVisible, reducedMotion, paused, interactionPaused, target, paint])

  function select(position: number) {
    setPaused(true)
    setTarget(position)
  }

  function move(step: number, hold = true) {
    if (total < 2) return
    if (hold) setPaused(true)
    setTarget(Math.round(target ?? phase.current) + step)
  }

  function pauseForTouch() {
    if (touchResumeTimer.current !== null) window.clearTimeout(touchResumeTimer.current)
    touchResumeTimer.current = null
    touchStartedAt.current ??= Date.now()
    blockTouchClickUntil.current = 0
    setTouching(true)
  }

  function resumeAfterTouch(suppressClick = false) {
    const now = Date.now()
    if (suppressClick || (touchStartedAt.current !== null && now - touchStartedAt.current >= longPressDuration)) {
      blockTouchClickUntil.current = now + touchClickDelay
    }
    touchStartedAt.current = null
    if (touchResumeTimer.current !== null) window.clearTimeout(touchResumeTimer.current)
    touchResumeTimer.current = window.setTimeout(() => {
      touchResumeTimer.current = null
      setTouching(false)
    }, touchResumeDelay)
  }

  function selectIndex(index: number) {
    const nearest = Math.round(phase.current)
    const offset = wrap(index - nearest + Math.floor(total / 2), total) - Math.floor(total / 2)
    select(nearest + offset)
  }

  const selected = items[current]
  return <div className="category-carousel" aria-roledescription="băng chuyền" aria-label="Danh mục phụ kiện"
    onFocusCapture={event => { if (event.target.matches(':focus-visible')) setPaused(true) }}
    onContextMenu={event => {
      if (touchStartedAt.current !== null || Date.now() < blockTouchClickUntil.current) event.preventDefault()
    }}
    onClickCapture={event => {
      if (event.detail > 0 && Date.now() < blockTouchClickUntil.current) {
        event.preventDefault()
        event.stopPropagation()
      }
    }}
    onPointerEnter={event => { if (event.pointerType === 'mouse' || event.pointerType === 'pen') setHovered(true) }}
    onPointerLeave={event => { if (event.pointerType === 'mouse' || event.pointerType === 'pen') setHovered(false) }}>
    <div className="category-orbit" ref={stage}
      onTouchStart={event => {
        pauseForTouch()
        swipeStart.current = event.touches.length === 1 ? event.touches[0].clientX : null
      }}
      onTouchEnd={event => {
        if (event.touches.length > 0) return
        const distance = swipeStart.current === null ? 0 : event.changedTouches[0].clientX - swipeStart.current
        const swiped = Math.abs(distance) > 45
        if (swiped) move(distance < 0 ? 1 : -1, false)
        swipeStart.current = null
        resumeAfterTouch(swiped)
      }} onTouchCancel={() => { swipeStart.current = null; resumeAfterTouch(true) }}>
      <ul className="category-orbit-items">{items.map((item, index) => <li className="category-orbit-item"
        ref={element => { elements.current[index] = element }} style={orbitStyle(index, 0, total) as CSSProperties} key={item.href + ':' + index}>
          <Link prefetch={false} href={item.href} className={'category-orbit-link' + (index === current ? ' is-active' : '')}
            aria-label={item.count === undefined ? item.name : `${item.name}, ${item.count} sản phẩm`}
            onFocus={event => { if (event.currentTarget.matches(':focus-visible')) selectIndex(index) }}>
            {item.art ? <CategoryArt kind={item.art} /> : item.image ? <img src={item.image} alt="" width="512" height="512" loading="lazy" decoding="async" draggable={false} /> : <span className="category-orbit-placeholder">{item.name}</span>}
          </Link>
        </li>)}</ul>
      {total > 1 && <>
        <button className="category-orbit-nav previous" type="button" onClick={() => move(-1)} aria-label="Danh mục trước">‹</button>
        <button className="category-orbit-nav next" type="button" onClick={() => move(1)} aria-label="Danh mục tiếp theo">›</button>
      </>}
    </div>
    <div className="category-orbit-caption" aria-live={paused ? 'polite' : 'off'}
      onTouchStart={pauseForTouch} onTouchEnd={() => resumeAfterTouch()} onTouchCancel={() => resumeAfterTouch(true)}>
      <Link prefetch={false} href={selected.href}><strong>{selected.name}</strong><span>{selected.count !== undefined && `${selected.count} sản phẩm · `}<span aria-hidden="true">{selected.count === undefined ? 'Xem sản phẩm' : 'Xem danh mục'} →</span></span></Link>
    </div>
    {total > 1 && <div className="category-orbit-controls">
      <div className="category-orbit-dots" aria-label="Chọn danh mục">{items.map((item, index) => <button key={item.href + ':' + index} type="button" aria-label={`Hiện ${item.name}`} aria-pressed={index === current} onClick={() => selectIndex(index)} />)}</div>
      {!reducedMotion && <button className="category-orbit-pause" type="button" onClick={() => { setTarget(null); setPaused(value => !value) }} aria-label={paused ? 'Tiếp tục tự xoay' : 'Tạm dừng tự xoay'}>{paused ? '▶' : 'Ⅱ'}</button>}
    </div>}
  </div>
}
