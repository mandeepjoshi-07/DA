"use client"

import React, { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useTheme } from "next-themes"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import {
  ArrowLeft,
  LayoutDashboard,
  Loader2,
  Moon,
  Palette,
  Save,
  Sun,
} from "lucide-react"
import { toast } from "sonner"
import { useAuth } from "@/contexts/AuthContext"
import { useNavPreferences } from "@/contexts/NavPreferencesContext"
import api from "@/lib/axios"

const THEME_OPTIONS = [
  {
    value: "light" as const,
    label: "Light",
    description: "Default — bright, classic interface.",
    icon: Sun,
    preview: "bg-white border border-gray-200",
    iconClass: "text-amber-500",
  },
  {
    value: "dark" as const,
    label: "Dark",
    description: "Slate-blue palette — easier on the eyes after dark.",
    icon: Moon,
    preview: "bg-slate-900 border border-slate-700",
    iconClass: "text-blue-300",
  },
]

export default function AppearancePage() {
  const router = useRouter()
  const { user } = useAuth()
  const { theme, resolvedTheme, setTheme } = useTheme()
  const { hiddenNavItems, setHiddenNavItems, saveNavPreferences } = useNavPreferences()

  const [mounted, setMounted] = useState(false)
  const [saving, setSaving] = useState(false)

  // ── Local drafts (committed only on Save) ────────────────────────────────
  const [draftTheme, setDraftTheme] = useState<"light" | "dark">("light")
  const [draftHidden, setDraftHidden] = useState<string[]>([])
  // Debug — what the server actually returned for the saved theme.
  const [serverTheme, setServerTheme] = useState<string | null>(null)
  const [fetchError, setFetchError] = useState<string | null>(null)

  // Avoid hydration mismatch — only show the picked theme after mount.
  useEffect(() => {
    setMounted(true)
  }, [])

  // Fetch the user's saved theme on mount to initialise the picker selection.
  // Do NOT call setTheme here — ThemeSync in the layout already handles the
  // visual application and calling it again would cause a competing update.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await api.get("/api/user/theme", {
          suppressErrorToast: true,
        } as any)
        if (cancelled) return
        const saved: string | null = res.data?.data?.theme ?? null
        setServerTheme(saved)
        setFetchError(null)
        if (saved === "light" || saved === "dark") {
          setDraftTheme(saved)
        }
      } catch (e: any) {
        if (!cancelled) {
          setFetchError(e?.response?.data?.error || e?.message || "fetch failed")
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // Sidebar drafts
  useEffect(() => {
    setDraftHidden(hiddenNavItems || [])
  }, [hiddenNavItems])

  // Sidebar item list — filter to what the user actually has access to.
  const userPerms: string[] = ((user as any)?.permissions || []).map((p: any) =>
    String(p).toUpperCase()
  )
  const isAdminRole =
    user?.role === "admin" ||
    user?.role === "super_admin" ||
    user?.role === "hr_admin"
  const hasNav = (perm: string) => isAdminRole || userPerms.includes(perm.toUpperCase())
  const hasNavAny = (perms: string[]) =>
    isAdminRole || perms.some((k) => userPerms.includes(k.toUpperCase()))

  const ALL_NAV_ITEMS = [
    { key: "dashboard",    label: "Dashboard",             show: hasNav("DASHBOARD") },
    { key: "projects",     label: "Projects",              show: hasNavAny(["PROJECTS", "WORKER_TRACKING"]) },
    { key: "crm",          label: "CRM",                   show: hasNav("ENQUIRIES") },
    { key: "catalog",      label: "Catalog & Procurement", show: hasNavAny(["INVENTORY", "SUPPLIERS", "PURCHASE_ORDERS", "RECEIVING"]) },
    { key: "financial",    label: "Financial",             show: hasNav("FINANCIAL") },
    { key: "operations",   label: "Operations",            show: hasNav("OPERATIONS") },
    { key: "management",   label: "Management",            show: hasNav("MANAGEMENT") },
    { key: "hrms",         label: "HRMS",                  show: hasNav("HRMS") },
    { key: "workers",      label: "Workers",               show: hasNav("MOBILE_APP") },
    { key: "ai-assistant", label: "AI Assistant",          show: hasNav("AI_ASSISTANT") },
    { key: "accounts",     label: "Accounts",              show: hasNav("ACCOUNTS") },
  ].filter((item) => item.show)

  const currentTheme = mounted ? draftTheme : "light"

  const handleSave = async () => {
    try {
      setSaving(true)

      // Save theme to server first, then apply locally — this prevents
      // ThemeSync from fetching the old value mid-save and reverting.
      try {
        const res = await api.post("/api/user/theme", { theme: draftTheme })
        if (!res.data?.success) {
          toast.error(res.data?.error || "Failed to save theme")
          return
        }
        setTheme(draftTheme)
      } catch (e: any) {
        console.error("Theme save failed:", e?.response?.data || e)
        toast.error(e?.response?.data?.error || "Failed to save theme")
        return
      }

      // Persist sidebar visibility.
      try {
        await saveNavPreferences(draftHidden)
        setHiddenNavItems(draftHidden)
      } catch (e) {
        console.error("Sidebar save failed:", e)
        toast.error("Failed to save sidebar visibility")
        return
      }

      toast.success("Appearance settings saved")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => router.back()}
            aria-label="Back"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Appearance</h1>
            <p className="text-muted-foreground">
              Personalise how the application looks and feels for your account.
            </p>
          </div>
        </div>
      </div>

      {/* Appearance — Theme picker */}
      <Card>
        <CardHeader>
          {/* <CardTitle className="flex items-center gap-2">
            <Palette className="h-5 w-5" />
            Appearance
          </CardTitle> */}
          <CardDescription>
            Pick a theme. Changes preview instantly when saved and follow your
            account across devices.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2">
            {THEME_OPTIONS.map((opt) => {
              const Icon = opt.icon
              const isActive = currentTheme === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDraftTheme(opt.value)}
                  className={`group flex items-start gap-3 rounded-lg border p-4 text-left transition-all
                    ${isActive
                      ? "border-primary ring-2 ring-primary/40 bg-accent/40"
                      : "border-input hover:border-primary/40 hover:bg-accent/30"
                    }`}
                  aria-pressed={isActive}
                >
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-md ${opt.preview}`}
                  >
                    <Icon className={`h-5 w-5 ${opt.iconClass}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{opt.label}</span>
                      {isActive && (
                        <Badge variant="outline" className="text-xs">
                          Selected
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {opt.description}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>
          {!mounted && (
            <div className="mt-3 text-xs text-muted-foreground">Loading theme…</div>
          )}
        </CardContent>
      </Card>

      {/* Sidebar Visibility */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <LayoutDashboard className="h-5 w-5" />
            Sidebar Visibility
          </CardTitle>
          <CardDescription>
            Choose which top-level menu items appear in your sidebar. Unchecked
            items are hidden for you only.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {ALL_NAV_ITEMS.map((item) => {
              const visible = !draftHidden.includes(item.key)
              const isReadonly = item.key === "hrms"
              return (
                <label
                  key={item.key}
                  className={`flex items-center gap-2 p-2 rounded-lg border ${isReadonly ? "opacity-60 cursor-not-allowed" : "hover:bg-muted cursor-pointer"}`}
                >
                  <Checkbox
                    checked={visible}
                    disabled={isReadonly}
                    onCheckedChange={isReadonly ? undefined : (checked) => {
                      setDraftHidden(
                        checked
                          ? draftHidden.filter((k) => k !== item.key)
                          : [...draftHidden, item.key]
                      )
                    }}
                  />
                  <span className="text-sm font-medium">{item.label}</span>
                </label>
              )
            })}
          </div>
          {ALL_NAV_ITEMS.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-4">
              No menu items available to configure.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Save */}
      <div className="flex justify-end gap-3 pt-2">
        <Button variant="outline" onClick={() => router.back()} disabled={saving}>
          Cancel
        </Button>
        <Button onClick={handleSave} disabled={saving}>
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="h-4 w-4 mr-2" />
              Save Changes
            </>
          )}
        </Button>
      </div>
    </div>
  )
}
