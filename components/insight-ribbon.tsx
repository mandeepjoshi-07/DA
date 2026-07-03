"use client"

// AI insight ribbon — typewriter banner with page-aware tips.
// Mascot icon is served from /public/daai-icon.png.
import { useEffect, useRef, useState } from "react"
import { usePathname } from "next/navigation"
import api from "@/lib/axios"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

// Use the first URL segment as the page key. The API returns helpful generic
// messages for any page that doesn't have a dedicated generator, so we don't
// need a client-side whitelist — every authenticated admin page gets a ribbon.
function pageKeyFromPath(pathname: string | null): string | null {
  if (!pathname) return null
  const seg = pathname.split("/").filter(Boolean)[0] || "dashboard"
  return seg
}

const TYPE_SPEED_MS = 28
const ERASE_SPEED_MS = 14
const HOLD_AFTER_TYPE_MS = 9500
const HOLD_AFTER_ERASE_MS = 350

export function InsightRibbon() {
  const pathname = usePathname()
  const pageKey = pageKeyFromPath(pathname)
  const [messages, setMessages] = useState<string[]>([])
  const [displayed, setDisplayed] = useState("")
  const [fullMessage, setFullMessage] = useState("")
  const [phase, setPhase] = useState<"typing" | "holding" | "erasing">("typing")
  const indexRef = useRef(0)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Fetch insights when the page changes.
  useEffect(() => {
    let cancelled = false
    if (!pageKey) {
      setMessages([])
      return
    }
    ;(async () => {
      try {
        const res = await api.get(`/api/insights?page=${encodeURIComponent(pageKey)}`, {
          suppressErrorToast: true,
        } as any)
        if (cancelled) return
        const list: string[] = res.data?.data?.messages || []
        const shuffled = [...list].sort(() => Math.random() - 0.5)
        setMessages(shuffled)
        indexRef.current = 0
        setDisplayed("")
        setPhase("typing")
      } catch {
        if (!cancelled) setMessages([])
      }
    })()
    return () => {
      cancelled = true
    }
  }, [pageKey])

  // Typewriter loop
  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    if (messages.length === 0) return

    const current = messages[indexRef.current % messages.length] || ""
    setFullMessage(current)

    if (phase === "typing") {
      if (displayed.length < current.length) {
        timerRef.current = setTimeout(() => {
          setDisplayed(current.slice(0, displayed.length + 1))
        }, TYPE_SPEED_MS)
      } else {
        timerRef.current = setTimeout(() => setPhase("holding"), HOLD_AFTER_TYPE_MS)
      }
    } else if (phase === "holding") {
      timerRef.current = setTimeout(() => setPhase("erasing"), 50)
    } else if (phase === "erasing") {
      if (displayed.length > 0) {
        timerRef.current = setTimeout(() => {
          setDisplayed(displayed.slice(0, -1))
        }, ERASE_SPEED_MS)
      } else {
        indexRef.current = (indexRef.current + 1) % messages.length
        timerRef.current = setTimeout(() => setPhase("typing"), HOLD_AFTER_ERASE_MS)
      }
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [phase, displayed, messages])

  if (!pageKey || messages.length === 0) return null

  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <div className="hidden md:flex flex-1 items-center justify-center min-w-0 px-4">
          <TooltipTrigger asChild>
            <div
              className="flex items-center gap-2 max-w-3xl w-full px-3 py-1.5 rounded-full
                bg-gradient-to-r from-indigo-50 via-blue-50 to-purple-50
                dark:from-indigo-950/40 dark:via-blue-950/40 dark:to-purple-950/40
                border border-blue-100 dark:border-blue-900/60
                shadow-sm overflow-hidden cursor-default"
              aria-live="polite"
            >
              <img
                src="/ductarchitect_icon.ico"
                alt="DuctArchitect AI"
                className="flex-shrink-0 w-6 h-6 rounded-full object-cover"
                draggable={false}
              />
              <span className="flex-1 text-sm text-gray-700 dark:text-gray-200 truncate">
                {displayed}
                <span className="inline-block w-[2px] h-4 align-middle ml-0.5 bg-gray-500 dark:bg-gray-300 animate-pulse" />
              </span>
            </div>
          </TooltipTrigger>
        </div>
        {fullMessage && (
          <TooltipContent
            side="bottom"
            className="max-w-sm px-3 py-2 text-sm font-normal leading-relaxed"
          >
            <div className="flex items-start gap-2">
              <img
                src="/ductarchitect_icon.ico"
                alt=""
                className="w-4 h-4 rounded-full object-cover mt-0.5 flex-shrink-0"
                draggable={false}
              />
              <span>{fullMessage}</span>
            </div>
          </TooltipContent>
        )}
      </Tooltip>
    </TooltipProvider>
  )
}
