"use client"

import { useEffect, useRef } from "react"
import { useTheme } from "next-themes"
import { useAuth } from "@/contexts/AuthContext"
import api from "@/lib/axios"

// Mounts once per authenticated layout. Whenever the user.id changes
// (login / account switch), fetch their saved theme and apply it.
//
// setTheme is stored in a ref so it never enters the dependency array —
// next-themes returns a new function reference on every theme change,
// which would cause this effect to re-run mid-save and revert to the
// old server value (the flicker bug).
export function ThemeSync() {
  const { user } = useAuth()
  const { setTheme } = useTheme()
  const userId = user?.id

  const setThemeRef = useRef(setTheme)
  useEffect(() => {
    setThemeRef.current = setTheme
  })

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    ;(async () => {
      try {
        const res = await api.get("/api/user/theme", {
          suppressErrorToast: true,
        } as any)
        if (cancelled) return
        const saved: string | null = res.data?.data?.theme ?? null
        if (saved === "light" || saved === "dark") {
          setThemeRef.current(saved)
        }
      } catch {
        // silent — localStorage theme is already applied by next-themes
      }
    })()
    return () => {
      cancelled = true
    }
  }, [userId]) // only userId — not setTheme, which changes on every theme switch

  return null
}
