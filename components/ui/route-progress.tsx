"use client"

import { useEffect, useRef, useState, Suspense } from "react"
import { usePathname, useSearchParams } from "next/navigation"

function RouteProgressBarContent() {
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const [visible, setVisible] = useState(false)
  const [progress, setProgress] = useState(0)
  const intervalRef = useRef<number | null>(null)
  const lastUrlRef = useRef<string | null>(null)

  // Start the bar animation
  const start = () => {
    if (visible) return
    setVisible(true)
    setProgress(10)

    if (intervalRef.current) window.clearInterval(intervalRef.current)
    intervalRef.current = window.setInterval(() => {
      setProgress((p) => {
        if (p >= 90) return p
        const increment = Math.random() * 5 + 1 // 1-6%
        return Math.min(p + increment, 90)
      })
    }, 200)
  }

  // Finish the bar animation
  const done = () => {
    setProgress(100)
    if (intervalRef.current) {
      window.clearInterval(intervalRef.current)
      intervalRef.current = null
    }
    // small delay to allow users to see completion
    setTimeout(() => {
      setVisible(false)
      setProgress(0)
    }, 200)
  }

  // Detect internal link clicks to start early feedback
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      // Only left click without modifier keys
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      let el = e.target as HTMLElement | null
      while (el && el.tagName !== "A") el = el.parentElement
      if (!el) return
      const anchor = el as HTMLAnchorElement
      const href = anchor.getAttribute("href")
      if (!href) return
      // Only for internal navigations
      const isInternal = href.startsWith("/") && !href.startsWith("//")
      if (!isInternal) return
      // Ignore same-url clicks
      const current = window.location.pathname + window.location.search
      if (href === current) return
      start()
    }
    document.addEventListener("click", onClick, true)
    return () => document.removeEventListener("click", onClick, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Complete progress when route actually changes
  useEffect(() => {
    const url = pathname + (searchParams ? `?${searchParams.toString()}` : "")
    if (lastUrlRef.current && lastUrlRef.current !== url) {
      done()
    }
    lastUrlRef.current = url
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, searchParams])

  if (!visible) return null

  return (
    <div style={{
      position: "fixed",
      top: 0,
      left: 0,
      width: "100%",
      height: 2,
      zIndex: 9999,
      pointerEvents: "none",
      background: "transparent",
    }}>
      <div style={{
        width: `${progress}%`,
        height: "100%",
        background: "linear-gradient(90deg, #3b82f6, #22c55e)",
        boxShadow: "0 0 8px rgba(59,130,246,0.6)",
        transition: "width 200ms ease-out",
      }} />
    </div>
  )
}

export function RouteProgressBar() {
  return (
    <Suspense fallback={null}>
      <RouteProgressBarContent />
    </Suspense>
  )
}
