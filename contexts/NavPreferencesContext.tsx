"use client"

import { createContext, useContext, useEffect, useState, useCallback } from "react"

interface NavPreferencesContextType {
  hiddenNavItems: string[]
  loading: boolean
  setHiddenNavItems: (items: string[]) => void
  saveNavPreferences: (items: string[]) => Promise<void>
}

const NavPreferencesContext = createContext<NavPreferencesContextType>({
  hiddenNavItems: [],
  loading: true,
  setHiddenNavItems: () => {},
  saveNavPreferences: async () => {},
})

export const useNavPreferences = () => useContext(NavPreferencesContext)

export function NavPreferencesProvider({ children }: { children: React.ReactNode }) {
  const [hiddenNavItems, setHiddenNavItems] = useState<string[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch("/api/user/nav-preferences")
      .then(r => r.json())
      .then(d => { if (d.success) setHiddenNavItems(d.data || []) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const saveNavPreferences = useCallback(async (items: string[]) => {
    setHiddenNavItems(items)
    await fetch("/api/user/nav-preferences", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hiddenNavItems: items }),
    })
  }, [])

  return (
    <NavPreferencesContext.Provider value={{ hiddenNavItems, loading, setHiddenNavItems, saveNavPreferences }}>
      {children}
    </NavPreferencesContext.Provider>
  )
}
