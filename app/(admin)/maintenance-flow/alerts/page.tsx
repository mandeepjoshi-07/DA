"use client"

import { useState, useEffect } from "react"
import { Bell, AlertTriangle, Clock } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { MachineStatusBadge } from "@/components/maintenance-flow/machine-status-badge"
import { MachineDetailDrawer } from "@/components/maintenance-flow/machine-detail-drawer"
import api from "@/lib/axios"

export default function AlertsPage() {
  const { formatDate } = usePreferences()
  const [alerts, setAlerts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  useEffect(() => {
    api.get("/api/maintenance-flow/alerts")
      .then((r) => setAlerts(r.data.data || []))
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="p-6 space-y-4">
        <h1 className="text-xl font-bold flex items-center gap-2"><Bell className="h-5 w-5 text-yellow-500" />Alerts</h1>
        <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="h-20 rounded-xl bg-muted animate-pulse" />)}</div>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-5">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2"><Bell className="h-5 w-5 text-yellow-500" />Alerts</h1>
        <p className="text-sm text-muted-foreground">{alerts.length} machine{alerts.length !== 1 ? "s" : ""} need{alerts.length === 1 ? "s" : ""} attention</p>
      </div>

      {alerts.length === 0 && (
        <div className="text-center py-20 text-muted-foreground">
          <Bell className="h-12 w-12 mx-auto mb-4 opacity-30" />
          <p className="text-lg font-medium">No alerts right now</p>
          <p className="text-sm">All machines are within their free service period.</p>
        </div>
      )}

      <div className="space-y-3">
        {alerts.map((m) => {
          const r = m.statusResult
          return (
            <div
              key={m.id}
              className="border rounded-xl p-4 flex items-center justify-between gap-4 hover:bg-muted/30 cursor-pointer"
              onClick={() => setSelectedId(m.id)}
            >
              <div className="flex items-center gap-4">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${r.label === "expired" ? "bg-red-100" : "bg-yellow-100"}`}>
                  {r.label === "expired" ? <AlertTriangle className="h-5 w-5 text-red-600" /> : <Clock className="h-5 w-5 text-yellow-600" />}
                </div>
                <div>
                  <p className="font-medium">{m.machineNo} — {m.machineName}</p>
                  <p className="text-sm text-muted-foreground">{m.clientName} {m.location ? `· ${m.location}` : ""}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Free period expiry: {formatDate(r.freeExpiry)}
                    {r.daysUntilFreeExpiry > 0 ? ` (${r.daysUntilFreeExpiry} days left)` : " (Expired)"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="text-right text-sm">
                  <p className="text-muted-foreground">{r.servicesUsed} / {m.freeServiceCount} visits used</p>
                </div>
                <MachineStatusBadge status={r.label} displayLabel={r.displayLabel} color={r.color} bgColor={r.bgColor} />
              </div>
            </div>
          )
        })}
      </div>

      <MachineDetailDrawer contractId={selectedId} onClose={() => setSelectedId(null)} />
    </div>
  )
}
