"use client"

import React, { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Checkbox } from "@/components/ui/checkbox"
import {
  ArrowLeft,
  Building2,
  Layers,
  Lock,
  Loader2,
  Save,
  Settings as SettingsIcon,
  Sliders,
} from "lucide-react"
import { toast } from "sonner"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { CURRENCIES, UNIT_SYSTEMS, UnitSystem } from "@/lib/constants/preferences"
import { ALL_STAGE_NAMES } from "@/lib/constants/work-stages"

// Live preview helpers — format using the user's DRAFT selection rather than
// the saved preferences, so the previews update as soon as a different
// format/currency is picked.
function previewDate(date: Date, pattern: string): string {
  const pad = (n: number) => String(n).padStart(2, "0")
  const yyyy = date.getFullYear()
  const mm = pad(date.getMonth() + 1)
  const dd = pad(date.getDate())
  switch (pattern) {
    case "DD/MM/YYYY":   return `${dd}/${mm}/${yyyy}`
    case "YYYY-MM-DD":   return `${yyyy}-${mm}-${dd}`
    case "DD.MM.YYYY":   return `${dd}.${mm}.${yyyy}`
    case "YYYY/MM/DD":   return `${yyyy}/${mm}/${dd}`
    case "MM/DD/YYYY":
    default:             return `${mm}/${dd}/${yyyy}`
  }
}

function previewCurrency(amount: number, currencyCode: string): string {
  const def = CURRENCIES.find((c) => c.value === currencyCode)
  const symbol = def?.symbol || currencyCode
  // Locale matches what the rest of the app uses for INR; keep simple and
  // explicit so the preview always reflects the chosen currency immediately.
  const locale = currencyCode === "INR" ? "en-IN" : "en-US"
  const formatted = amount.toLocaleString(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return `${symbol}${formatted}`
}

const DEFAULT_HVAC = {
  hvacGlassFactor: 0.56,
  hvacWallFactor: 0.36,
  hvacRoofFactor: 0.55,
  hvacPartitionFactor: 0.32,
  hvacGlassPartitionFactor: 1.13,
  hvacAdpSelected: 54,
  hvacAdpIndicated: 55,
}

interface CompanyShape {
  name: string
  email: string
  phone: string
  address: string
  city: string
  state: string
  zipCode: string
  website: string
  logoUrl: string
}

const EMPTY_COMPANY: CompanyShape = {
  name: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  state: "",
  zipCode: "",
  website: "",
  logoUrl: "",
}

export default function SystemSettingsPage() {
  const router = useRouter()
  const {
    preferences,
    updatePreferences,
    formatDate,
    formatCurrency,
    isLoading: prefsLoading,
  } = usePreferences()

  const [loadingCompany, setLoadingCompany] = useState(true)
  const [saving, setSaving] = useState(false)
  // Pass-through fields kept so the company update validation stays happy.
  const [companyBase, setCompanyBase] = useState<CompanyShape>(EMPTY_COMPANY)

  // Work-stage permission state — moved from /settings.
  const [workStageSettings, setWorkStageSettings] = useState({
    workStagesEnabled: true,
    workStagePermissionEnabled: false,
    allowedWorkStages: [] as string[],
    usedStages: [] as string[],
    canToggleWorkStages: true,
    isLoading: true,
  })

  // Local drafts — committed only on Save.
  const [hvac, setHvac] = useState(DEFAULT_HVAC)
  const [draftPrefs, setDraftPrefs] = useState({
    timezone: "America/New_York",
    dateFormat: "MM/DD/YYYY",
    currency: "USD",
    language: "en",
    unitSystem: UnitSystem.IMPERIAL as string,
  })

  // Load company on mount — captures both HVAC factors and the required
  // pass-through fields (name, email, etc.) needed by the update endpoint.
  useEffect(() => {
    const load = async () => {
      try {
        setLoadingCompany(true)
        const res = await fetch("/api/company")
        const data = await res.json()
        if (data?.success && data?.company) {
          const c = data.company
          setCompanyBase({
            name: c.name || "",
            email: c.email || "",
            phone: c.phone || "",
            address: c.address || "",
            city: c.city || "",
            state: c.state || "",
            zipCode: c.zipCode || "",
            website: c.website || "",
            logoUrl: c.logoUrl || "",
          })
          setHvac({
            hvacGlassFactor: c.hvacGlassFactor != null ? Number(c.hvacGlassFactor) : DEFAULT_HVAC.hvacGlassFactor,
            hvacWallFactor: c.hvacWallFactor != null ? Number(c.hvacWallFactor) : DEFAULT_HVAC.hvacWallFactor,
            hvacRoofFactor: c.hvacRoofFactor != null ? Number(c.hvacRoofFactor) : DEFAULT_HVAC.hvacRoofFactor,
            hvacPartitionFactor: c.hvacPartitionFactor != null ? Number(c.hvacPartitionFactor) : DEFAULT_HVAC.hvacPartitionFactor,
            hvacGlassPartitionFactor: c.hvacGlassPartitionFactor != null ? Number(c.hvacGlassPartitionFactor) : DEFAULT_HVAC.hvacGlassPartitionFactor,
            hvacAdpSelected: c.hvacAdpSelected != null ? Number(c.hvacAdpSelected) : DEFAULT_HVAC.hvacAdpSelected,
            hvacAdpIndicated: c.hvacAdpIndicated != null ? Number(c.hvacAdpIndicated) : DEFAULT_HVAC.hvacAdpIndicated,
          })
        } else {
          toast.error(data?.error || "Failed to load company data")
        }
      } catch (e) {
        console.error("Failed to load company:", e)
        toast.error("Failed to load company data")
      } finally {
        setLoadingCompany(false)
      }
    }
    load()
  }, [])

  // Sync system-prefs draft when context arrives.
  useEffect(() => {
    if (!prefsLoading) {
      setDraftPrefs({
        timezone: preferences.timezone || "America/New_York",
        dateFormat: preferences.dateFormat || "MM/DD/YYYY",
        currency: preferences.currency || "USD",
        language: preferences.language || "en",
        unitSystem: (preferences.unitSystem as string) || UnitSystem.IMPERIAL,
      })
    }
  }, [preferences, prefsLoading])

  // Load work-stage settings on mount.
  useEffect(() => {
    const fetchWorkStageSettings = async () => {
      try {
        const res = await fetch("/api/settings/work-stages")
        const data = await res.json()
        if (data?.success) {
          setWorkStageSettings((prev) => ({
            ...prev,
            workStagesEnabled: data.data.workStagesEnabled,
            workStagePermissionEnabled: data.data.workStagePermissionEnabled,
            allowedWorkStages: data.data.allowedWorkStages || [],
            usedStages: data.data.usedStages || [],
            canToggleWorkStages: data.data.canToggleWorkStages,
          }))
        } else {
          console.error("work-stages settings load failed:", data?.error)
        }
      } catch (e) {
        console.error("work-stages settings request failed:", e)
      } finally {
        setWorkStageSettings((prev) => ({ ...prev, isLoading: false }))
      }
    }
    fetchWorkStageSettings()
  }, [])

  // Stage checkbox toggle — never allows unchecking a locked (used) stage.
  const handleStageToggle = (stageName: string, checked: boolean) => {
    if (!checked && workStageSettings.usedStages.includes(stageName)) return
    setWorkStageSettings((prev) => ({
      ...prev,
      allowedWorkStages: checked
        ? [...prev.allowedWorkStages, stageName]
        : prev.allowedWorkStages.filter((s) => s !== stageName),
    }))
  }

  const handleSave = async () => {
    if (hvac.hvacGlassFactor > 1) {
      toast.error("Glass factor cannot exceed 1.0")
      return
    }
    try {
      setSaving(true)

      // Persist HVAC factors via the dedicated raw-SQL endpoint.
      const hvacRes = await fetch("/api/system-settings/hvac", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hvacGlassFactor: Number(hvac.hvacGlassFactor),
          hvacWallFactor: Number(hvac.hvacWallFactor),
          hvacRoofFactor: Number(hvac.hvacRoofFactor),
          hvacPartitionFactor: Number(hvac.hvacPartitionFactor),
          hvacGlassPartitionFactor: Number(hvac.hvacGlassPartitionFactor),
          hvacAdpSelected: Number(hvac.hvacAdpSelected),
          hvacAdpIndicated: Number(hvac.hvacAdpIndicated),
        }),
      })
      const hvacData = await hvacRes.json()
      if (!hvacData?.success) {
        toast.error(hvacData?.error || "Failed to save HVAC factors")
        return
      }

      // Persist system preferences via the existing context method.
      try {
        await updatePreferences({
          timezone: draftPrefs.timezone,
          dateFormat: draftPrefs.dateFormat,
          currency: draftPrefs.currency,
          language: draftPrefs.language,
          unitSystem: draftPrefs.unitSystem as any,
        })
      } catch (e) {
        console.error("System preferences save failed:", e)
        toast.error("HVAC factors saved, but system preferences failed to save")
        return
      }

      // Persist work stage settings — always include locked (used) stages so
      // the server never thinks they were removed.
      try {
        const wsRes = await fetch("/api/settings/work-stages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            workStagesEnabled: workStageSettings.workStagesEnabled,
            workStagePermissionEnabled: workStageSettings.workStagePermissionEnabled,
            allowedWorkStages: [
              ...new Set([
                ...workStageSettings.usedStages,
                ...workStageSettings.allowedWorkStages,
              ]),
            ],
          }),
        })
        const wsData = await wsRes.json()
        if (!wsData?.success) {
          toast.error(wsData?.error || "Failed to save work stage settings")
          return
        }
      } catch (e) {
        console.error("Work stage settings save failed:", e)
        toast.error("HVAC factors and preferences saved, but work stage settings failed to save")
        return
      }

      toast.success("System settings saved")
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
            <h1 className="text-3xl font-bold tracking-tight">System Settings</h1>
            <p className="text-muted-foreground">
              HVAC defaults and global system preferences for your company.
            </p>
          </div>
        </div>
      </div>

      {/* HVAC Calculator Default Factors */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sliders className="h-5 w-5" />
            HVAC Calculator Default Factors
          </CardTitle>
          <CardDescription>
            These values will be used as default factors in the HVAC calculator. You can override them per row on the calculator page.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loadingCompany ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin" />
              <span className="ml-2">Loading factors...</span>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="hvacGlassFactor">Glass Factor</Label>
                <Input
                  id="hvacGlassFactor"
                  type="number"
                  step="0.01"
                  min="0"
                  max="1"
                  value={hvac.hvacGlassFactor}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value)
                    if (!isNaN(val) && val > 1) return
                    setHvac((prev) => ({ ...prev, hvacGlassFactor: isNaN(val) ? 0 : val }))
                  }}
                  placeholder="0.56"
                  className={hvac.hvacGlassFactor > 1 ? "border-red-500" : ""}
                />
                {hvac.hvacGlassFactor > 1 && (
                  <p className="text-xs text-red-500">Glass factor cannot exceed 1.0</p>
                )}
                <p className="text-xs text-muted-foreground">Default: 0.56 — applies to all glass direction rows (max 1.0)</p>
              </div>

              <div className="space-y-1">
                <Label htmlFor="hvacWallFactor">Wall Factor</Label>
                <Input
                  id="hvacWallFactor"
                  type="number"
                  step="0.01"
                  value={hvac.hvacWallFactor}
                  onChange={(e) => setHvac((prev) => ({ ...prev, hvacWallFactor: parseFloat(e.target.value) || 0 }))}
                  placeholder="0.36"
                />
                <p className="text-xs text-muted-foreground">Default: 0.36 — applies to all wall direction rows</p>
              </div>

              <div className="space-y-1">
                <Label htmlFor="hvacRoofFactor">Roof Factor</Label>
                <Input
                  id="hvacRoofFactor"
                  type="number"
                  step="0.01"
                  value={hvac.hvacRoofFactor}
                  onChange={(e) => setHvac((prev) => ({ ...prev, hvacRoofFactor: parseFloat(e.target.value) || 0 }))}
                  placeholder="0.55"
                />
                <p className="text-xs text-muted-foreground">Default: 0.55 — applies to roof sun & shaded rows</p>
              </div>

              <div className="space-y-1">
                <Label htmlFor="hvacPartitionFactor">Partition / Ceiling / Floor Factor</Label>
                <Input
                  id="hvacPartitionFactor"
                  type="number"
                  step="0.01"
                  value={hvac.hvacPartitionFactor}
                  onChange={(e) => setHvac((prev) => ({ ...prev, hvacPartitionFactor: parseFloat(e.target.value) || 0 }))}
                  placeholder="0.32"
                />
                <p className="text-xs text-muted-foreground">Default: 0.32 — applies to partition, ceiling, floor rows</p>
              </div>

              <div className="space-y-1">
                <Label htmlFor="hvacGlassPartitionFactor">All Glass Partition Factor</Label>
                <Input
                  id="hvacGlassPartitionFactor"
                  type="number"
                  step="0.01"
                  value={hvac.hvacGlassPartitionFactor}
                  onChange={(e) => setHvac((prev) => ({ ...prev, hvacGlassPartitionFactor: parseFloat(e.target.value) || 0 }))}
                  placeholder="1.13"
                />
                <p className="text-xs text-muted-foreground">Default: 1.13 — applies to all-glass row in partitions tab</p>
              </div>

              <div className="space-y-1">
                <Label htmlFor="hvacAdpSelected">Selected ADP (°F)</Label>
                <Input
                  id="hvacAdpSelected"
                  type="number"
                  step="1"
                  value={hvac.hvacAdpSelected}
                  onChange={(e) => setHvac((prev) => ({ ...prev, hvacAdpSelected: parseFloat(e.target.value) || 0 }))}
                  placeholder="54"
                />
                <p className="text-xs text-muted-foreground">Default: 54 — pre-fills Selected ADP on calculator</p>
              </div>

              <div className="space-y-1">
                <Label htmlFor="hvacAdpIndicated">Indicated ADP (°F)</Label>
                <Input
                  id="hvacAdpIndicated"
                  type="number"
                  step="1"
                  value={hvac.hvacAdpIndicated}
                  onChange={(e) => setHvac((prev) => ({ ...prev, hvacAdpIndicated: parseFloat(e.target.value) || 0 }))}
                  placeholder="55"
                />
                <p className="text-xs text-muted-foreground">Default: 55 — pre-fills Indicated ADP on calculator</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* System Preferences */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <SettingsIcon className="h-5 w-5" />
            System Preferences
          </CardTitle>
          <CardDescription>
            Regional and display settings used across the application.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {prefsLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin" />
              <span className="ml-2">Loading preferences...</span>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="timezone">Timezone</Label>
                  <select
                    id="timezone"
                    value={draftPrefs.timezone}
                    onChange={(e) => setDraftPrefs({ ...draftPrefs, timezone: e.target.value })}
                    disabled
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {((typeof Intl !== "undefined" && (Intl as any).supportedValuesOf)
                      ? (Intl as any).supportedValuesOf("timeZone")
                      : [
                          "UTC",
                          "America/New_York",
                          "America/Los_Angeles",
                          "Europe/London",
                          "Europe/Berlin",
                          "Asia/Kolkata",
                          "Asia/Dubai",
                          "Asia/Tokyo",
                          "Australia/Sydney",
                        ]
                    ).map((tz: string) => (
                      <option key={tz} value={tz}>{tz}</option>
                    ))}
                  </select>
                  <p className="text-xs text-muted-foreground">
                    Current time: {previewDate(new Date(), draftPrefs.dateFormat)}{" "}
                    {(() => {
                      try {
                        return new Date().toLocaleTimeString("en-US", {
                          timeZone: draftPrefs.timezone,
                        })
                      } catch {
                        return ""
                      }
                    })()}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="dateFormat">Date Format</Label>
                  <select
                    id="dateFormat"
                    value={draftPrefs.dateFormat}
                    onChange={(e) => setDraftPrefs({ ...draftPrefs, dateFormat: e.target.value })}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {["MM/DD/YYYY", "DD/MM/YYYY", "YYYY-MM-DD", "DD.MM.YYYY", "YYYY/MM/DD"].map(
                      (df) => (
                        <option key={df} value={df}>{df}</option>
                      )
                    )}
                  </select>
                  <p className="text-xs text-muted-foreground">
                    Preview: {previewDate(new Date(), draftPrefs.dateFormat)}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="currency">Currency</Label>
                  <select
                    id="currency"
                    value={draftPrefs.currency}
                    onChange={(e) => setDraftPrefs({ ...draftPrefs, currency: e.target.value })}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {CURRENCIES.map((currency) => (
                      <option key={currency.value} value={currency.value}>
                        {currency.label} ({currency.symbol})
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-muted-foreground">
                    Preview: {previewCurrency(1234.56, draftPrefs.currency)}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="language">Language</Label>
                  <select
                    id="language"
                    value={draftPrefs.language}
                    onChange={(e) => setDraftPrefs({ ...draftPrefs, language: e.target.value })}
                    disabled
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="en">English</option>
                  </select>
                  <p className="text-xs text-muted-foreground">
                    Interface language for the application
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="unitSystem">Unit System</Label>
                <select
                  id="unitSystem"
                  value={draftPrefs.unitSystem}
                  onChange={(e) => setDraftPrefs({ ...draftPrefs, unitSystem: e.target.value })}
                  disabled
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="" disabled>Select unit system</option>
                  {UNIT_SYSTEMS.map((unit) => (
                    <option key={unit.value} value={unit.value}>
                      {unit.label}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-muted-foreground">
                  Locked at company level — change via company settings.
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Work Stages Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Layers className="h-5 w-5" />
            Work Stages Configuration
          </CardTitle>
          <CardDescription>
            Control which workflow stages are created when a new project is added.
            Stage selections are locked once they are used in existing projects.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {workStageSettings.isLoading ? (
            <div className="flex items-center justify-center py-6">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : (
            <>
              {/* Toggle 1 — Enable Work Stages */}
              <div className="flex items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                  <p className="text-sm font-medium">Enable Work Stages</p>
                  <p className="text-xs text-muted-foreground">
                    When OFF, no workflow stages will be created for new projects.
                    {!workStageSettings.canToggleWorkStages && (
                      <span className="ml-1 text-amber-600 font-medium">
                        (Locked — company already has projects)
                      </span>
                    )}
                  </p>
                </div>
                <Switch
                  checked={workStageSettings.workStagesEnabled}
                  disabled={!workStageSettings.canToggleWorkStages}
                  onCheckedChange={(checked) =>
                    setWorkStageSettings((prev) => ({ ...prev, workStagesEnabled: checked }))
                  }
                />
              </div>

              {/* Toggle 2 — Custom Stage Selection */}
              {workStageSettings.workStagesEnabled && (
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium">Enable Custom Stage Selection</p>
                    <p className="text-xs text-muted-foreground">
                      When ON, only the stages you select below will be created in new projects.
                      When OFF, all 13 stages are created (default behaviour).
                    </p>
                  </div>
                  <Switch
                    checked={workStageSettings.workStagePermissionEnabled}
                    onCheckedChange={(checked) =>
                      setWorkStageSettings((prev) => ({ ...prev, workStagePermissionEnabled: checked }))
                    }
                  />
                </div>
              )}

              {/* Stage Checkboxes */}
              {workStageSettings.workStagesEnabled && workStageSettings.workStagePermissionEnabled && (
                <div className="space-y-2">
                  <p className="text-sm font-medium">Select stages to include in new projects</p>
                  {workStageSettings.usedStages.length > 0 && (
                    <p className="flex items-center gap-1 text-xs text-amber-600">
                      <Lock className="h-3 w-3" />
                      Stages marked with a lock are already used in existing projects and cannot be removed.
                    </p>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {ALL_STAGE_NAMES.map((stageName) => {
                      const isUsed = workStageSettings.usedStages.includes(stageName)
                      const isChecked =
                        isUsed || workStageSettings.allowedWorkStages.includes(stageName)
                      return (
                        <label
                          key={stageName}
                          className={`flex items-center gap-2 rounded-lg border p-2.5 text-sm ${
                            isUsed
                              ? "bg-amber-50 border-amber-200 cursor-not-allowed"
                              : "hover:bg-muted cursor-pointer"
                          }`}
                        >
                          <Checkbox
                            checked={isChecked}
                            disabled={isUsed}
                            onCheckedChange={(checked) =>
                              handleStageToggle(stageName, !!checked)
                            }
                          />
                          <span className={isUsed ? "text-amber-700" : ""}>{stageName}</span>
                          {isUsed && <Lock className="ml-auto h-3 w-3 text-amber-500" />}
                        </label>
                      )
                    })}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {workStageSettings.allowedWorkStages.length === 0 && workStageSettings.usedStages.length === 0
                      ? "No stages selected — new projects will have no workflow stages."
                      : `${new Set([...workStageSettings.usedStages, ...workStageSettings.allowedWorkStages]).size} stage(s) selected for new projects.`}
                  </p>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Save */}
      <div className="flex justify-end gap-3 pt-2">
        <Button variant="outline" onClick={() => router.back()} disabled={saving}>
          Cancel
        </Button>
        <Button
          onClick={handleSave}
          disabled={saving || prefsLoading || loadingCompany}
        >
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
