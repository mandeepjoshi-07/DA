"use client"

import { useRef, useState, useEffect, useCallback } from "react"
import { createPortal } from "react-dom"
import { ChevronRight, ChevronLeft } from "lucide-react"
import { cn } from "@/lib/utils"

interface ScrollableTableProps {
  children: React.ReactNode
  /** Extra classes on the outer wrapper (e.g. "hidden lg:block") */
  className?: string
}

export function ScrollableTable({ children, className }: ScrollableTableProps) {
  const tableScrollRef = useRef<HTMLDivElement>(null)
  const trackRef       = useRef<HTMLDivElement>(null)
  const wrapperRef     = useRef<HTMLDivElement>(null)

  const [mounted,     setMounted]     = useState(false)
  const [hasOverflow, setHasOverflow] = useState(false)
  const [scrollWidth, setScrollWidth] = useState(0)
  const [clientWidth, setClientWidth] = useState(0)
  const [scrollLeft,  setScrollLeft]  = useState(0)
  const [barLeft,     setBarLeft]     = useState(0)
  const [barWidth,    setBarWidth]    = useState(0)
  const [barRadius,   setBarRadius]   = useState(12)

  useEffect(() => { setMounted(true) }, [])

  const measure = useCallback(() => {
    const el        = tableScrollRef.current
    const wrapperEl = wrapperRef.current
    if (!el) return

    const innerTable   = el.querySelector("table")
    const contentWidth = innerTable ? innerTable.scrollWidth : el.scrollWidth
    setHasOverflow(contentWidth > el.clientWidth + 1)
    setScrollWidth(contentWidth)
    setClientWidth(el.clientWidth)
    setScrollLeft(el.scrollLeft)

    // Walk up DOM to find the nearest ancestor that looks like a Card
    // (has both a visible border AND rounded corners) — works regardless of nesting depth
    const findCard = (el: HTMLElement | null): HTMLElement => {
      if (!el || el === document.body) return wrapperEl!
      const s = window.getComputedStyle(el)
      const hasBorder = parseFloat(s.borderTopWidth) > 0 || parseFloat(s.borderWidth) > 0
      const hasRadius = parseFloat(s.borderBottomLeftRadius) > 2
      if (hasBorder && hasRadius) return el
      return findCard(el.parentElement)
    }
    const cardEl = findCard(wrapperEl?.parentElement ?? null)
    const rect = cardEl.getBoundingClientRect()
    setBarLeft(Math.round(rect.left))
    setBarWidth(Math.round(rect.width))
    const style = window.getComputedStyle(cardEl)
    setBarRadius(parseFloat(style.borderBottomLeftRadius) || 12)
  }, [])

  useEffect(() => {
    const id = requestAnimationFrame(measure)
    return () => cancelAnimationFrame(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const mainEl = document.querySelector("main")
    window.addEventListener("resize", measure)
    window.addEventListener("scroll", measure)
    mainEl?.addEventListener("scroll", measure)
    const ro = new ResizeObserver(measure)
    if (tableScrollRef.current) ro.observe(tableScrollRef.current)
    const innerTable = tableScrollRef.current?.querySelector("table")
    if (innerTable) ro.observe(innerTable)
    return () => {
      window.removeEventListener("resize", measure)
      window.removeEventListener("scroll", measure)
      mainEl?.removeEventListener("scroll", measure)
      ro.disconnect()
    }
  }, [measure])

  useEffect(() => {
    const el = tableScrollRef.current
    if (!el) return
    const onScroll = () => setScrollLeft(el.scrollLeft)
    el.addEventListener("scroll", onScroll)
    return () => el.removeEventListener("scroll", onScroll)
  }, [])

  const maxScroll      = Math.max(0, scrollWidth - clientWidth)
  const thumbWidthPct  = scrollWidth > 0 ? Math.max(8, (clientWidth / scrollWidth) * 100) : 100
  const thumbLeftPct   = maxScroll > 0 ? (scrollLeft / maxScroll) * (100 - thumbWidthPct) : 0
  const canScrollRight = hasOverflow && scrollLeft + clientWidth < scrollWidth - 4
  const canScrollLeft  = hasOverflow && scrollLeft > 4

  const handleTrackClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const el      = tableScrollRef.current
    const trackEl = trackRef.current
    if (!el || !trackEl) return
    const rect  = trackEl.getBoundingClientRect()
    const ratio = (e.clientX - rect.left) / rect.width
    el.scrollLeft = ratio * maxScroll
  }

  const handleThumbMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    const startX      = e.clientX
    const startScroll = tableScrollRef.current?.scrollLeft ?? 0
    const trackEl     = trackRef.current
    if (!trackEl) return
    const onMove = (ev: MouseEvent) => {
      const el = tableScrollRef.current
      if (!el) return
      const trackPx    = trackEl.clientWidth
      const thumbPx    = trackPx * (thumbWidthPct / 100)
      const maxThumbPx = trackPx - thumbPx
      if (maxThumbPx <= 0) return
      const delta = ev.clientX - startX
      el.scrollLeft = Math.max(0, Math.min(maxScroll, startScroll + (delta / maxThumbPx) * maxScroll))
    }
    const onUp = () => {
      document.removeEventListener("mousemove", onMove)
      document.removeEventListener("mouseup",   onUp)
    }
    document.addEventListener("mousemove", onMove)
    document.addEventListener("mouseup",   onUp)
  }

  const barVisible = hasOverflow && barWidth > 0

  return (
    <>
      <div ref={wrapperRef} className={cn("w-full", className)}>
        <div className="relative">
          {canScrollRight && (
            <div
              className="absolute right-0 top-0 bottom-0 w-16 z-[5] pointer-events-none"
              style={{ background: "linear-gradient(to left, var(--card,#fff) 0%, transparent 100%)" }}
            />
          )}
          {/* Hide native scrollbar; custom bar below replaces it */}
          <style>{`.st-no-sb::-webkit-scrollbar{display:none}`}</style>
          <div
            ref={tableScrollRef}
            className="st-no-sb w-full overflow-x-auto"
            style={{ scrollbarWidth: "none", msOverflowStyle: "none" } as React.CSSProperties}
          >
            {children}
          </div>
        </div>
      </div>

      {/* ── Fixed bottom bar — sits flush with card bottom border ───────── */}
      {mounted && createPortal(
        <div
          style={{
            position:            "fixed",
            bottom:              0,
            left:                barLeft,
            width:               barWidth,
            zIndex:              9999,
            display:             barVisible ? "flex" : "none",
            alignItems:          "center",
            gap:                 14,
            padding:             "9px 20px",
            background:          "var(--card, #ffffff)",
            borderTop:           "1.5px solid var(--border, #e2e8f0)",
            borderBottomLeftRadius:  barRadius,
            borderBottomRightRadius: barRadius,
            boxShadow:           "0 4px 0 0 var(--border, #e2e8f0), 0 -3px 16px rgba(0,0,0,0.07)",
            userSelect:          "none",
          }}
        >
          {/* Hint pill */}
          {/* <div
            style={{
              display:      "flex",
              alignItems:   "center",
              gap:          4,
              flexShrink:   0,
              background:   "#f8fafc",
              border:       "1px solid #e2e8f0",
              borderRadius: 20,
              padding:      "4px 12px",
              fontSize:     11,
              fontWeight:   600,
              color:        "#64748b",
              whiteSpace:   "nowrap",
            }}
          >
            <ChevronLeft  size={12} style={{ opacity: canScrollLeft  ? 1 : 0.25, transition: "opacity 0.2s" }} />
            Scroll for more
            <ChevronRight size={12} style={{ opacity: canScrollRight ? 1 : 0.25, transition: "opacity 0.2s" }} />
          </div> */}

          {/* Track */}
          <div
            ref={trackRef}
            style={{
              flex:         1,
              position:     "relative",
              height:       8,
              borderRadius: 9999,
              background:   "#e8edf2",
              cursor:       "pointer",
            }}
            onClick={handleTrackClick}
          >
            {/* Thumb */}
            <div
              style={{
                position:     "absolute",
                top:          0,
                bottom:       0,
                borderRadius: 9999,
                background:   "linear-gradient(90deg, #6366f1, #3b82f6)",
                width:        `${thumbWidthPct}%`,
                left:         `${thumbLeftPct}%`,
                cursor:       "grab",
                transition:   "left 0.04s linear",
                boxShadow:    "0 1px 4px rgba(99,102,241,0.35)",
              }}
              onMouseDown={handleThumbMouseDown}
            />
          </div>

          {/* Position % */}
          {/* <span style={{ flexShrink: 0, fontSize: 10, fontWeight: 600, color: "#94a3b8", minWidth: 28, textAlign: "right" }}>
            {maxScroll > 0 ? Math.round((scrollLeft / maxScroll) * 100) : 0}%
          </span> */}
        </div>,
        document.body
      )}
    </>
  )
}
