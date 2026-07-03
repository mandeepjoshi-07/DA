"use client"

import { useState, useEffect, useMemo } from "react"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Wrench, Bell, CalendarCheck, IndianRupee,
  AlertTriangle, Plus, Clock, CheckCircle2, AlertCircle,
  ChevronRight,
} from "lucide-react"
import api from "@/lib/axios"
import Link from "next/link"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { RegisterMachineModal } from "@/components/maintenance-flow/register-machine-modal"
import { ScrollableTable } from "@/components/ui/scrollable-table"
import { AddServiceModal } from "@/components/maintenance-flow/add-service-modal"

// ── helpers ──────────────────────────────────────────────────────────────────

function fmtCurrency(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 0,
  }).format(amount)
}


function visitStatus(date: string | null, status?: string | null) {
  if (status === "done") return "done"
  if (!date) return "notset"
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const d = new Date(date); d.setHours(0, 0, 0, 0)
  const diff = Math.ceil((d.getTime() - today.getTime()) / 86400000)
  if (diff < 0) return "overdue"
  if (diff === 0) return "today"
  if (diff <= 7) return "soon"
  return "upcoming"
}

const VISIT_COLORS = [
  { border: "border-sky-300 dark:border-sky-600",     bg: "bg-sky-50 dark:bg-sky-900/30",     text: "text-sky-700 dark:text-sky-300" },
  { border: "border-emerald-300 dark:border-emerald-600", bg: "bg-emerald-50 dark:bg-emerald-900/30", text: "text-emerald-700 dark:text-emerald-300" },
  { border: "border-amber-300 dark:border-amber-600",   bg: "bg-amber-50 dark:bg-amber-900/30", text: "text-amber-700 dark:text-amber-300" },
  { border: "border-rose-300 dark:border-rose-600",    bg: "bg-rose-50 dark:bg-rose-900/30",   text: "text-rose-700 dark:text-rose-300" },
  { border: "border-violet-300 dark:border-violet-600",  bg: "bg-violet-50 dark:bg-violet-900/30", text: "text-violet-700 dark:text-violet-300" },
  { border: "border-orange-300 dark:border-orange-600",  bg: "bg-orange-50 dark:bg-orange-900/30", text: "text-orange-700 dark:text-orange-300" },
]

function VisitBadge({ date, status, visitNo }: { date: string | null; status?: string | null; visitNo: number }) {
  const { formatDate } = usePreferences()
  const fmt = (d: string | null | undefined) => !d ? "—" : formatDate(d)
  const s = visitStatus(date, status)
  const col = VISIT_COLORS[(visitNo - 1) % VISIT_COLORS.length]

  if (s === "done")
    return (
      <div className="flex flex-col items-center gap-0.5">
        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-green-100 text-green-700 border border-green-300 dark:bg-green-900/40 dark:text-green-300 dark:border-green-600">S{visitNo}</span>
        <span className="text-[9px] text-green-600 dark:text-green-400 font-semibold whitespace-nowrap">✓ {fmt(date)}</span>
      </div>
    )
  if (s === "notset") return (
    <div className="flex flex-col items-center gap-0.5">
      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full border border-dashed border-muted-foreground/30 text-muted-foreground/40">S{visitNo}</span>
      <span className="text-[9px] text-muted-foreground/40">—</span>
    </div>
  )
  if (s === "overdue") return (
    <div className="flex flex-col items-center gap-0.5">
      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${col.bg} ${col.text} border ${col.border}`}>S{visitNo}</span>
      <span className="text-[9px] text-red-600 dark:text-red-400 font-semibold whitespace-nowrap">{fmt(date)}</span>
    </div>
  )
  if (s === "today") return (
    <div className="flex flex-col items-center gap-0.5">
      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${col.bg} ${col.text} border ${col.border}`}>S{visitNo}</span>
      <span className="text-[9px] text-red-500 font-semibold whitespace-nowrap">{fmt(date)}</span>
    </div>
  )
  return (
    <div className="flex flex-col items-center gap-0.5">
      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${col.bg} ${col.text} border ${col.border}`}>S{visitNo}</span>
      <span className="text-[9px] text-muted-foreground whitespace-nowrap">{fmt(date)}</span>
    </div>
  )
}

// ── main ─────────────────────────────────────────────────────────────────────

export default function MaintenanceFlowDashboard() {
  const { formatDate } = usePreferences()
  const fmt = (d: string | null | undefined) => !d ? "—" : formatDate(d)
  const fmtFull = fmt
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [showRegister, setShowRegister] = useState(false)
  const [showAddService, setShowAddService] = useState(false)
  const [showChoice, setShowChoice] = useState(false)

  function load() {
    setLoading(true)
    api.get("/api/maintenance-flow/dashboard")
      .then(r => setData(r.data.data))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const maxVisits = useMemo(() => {
    if (!data?.contracts) return 12
    let max = 0
    for (const c of data.contracts) {
      const visits = (c.paidConfig as any)?.scheduledVisits || []
      if (visits.length > max) max = visits.length
    }
    return Math.min(Math.max(max, 4), 12)
  }, [data])

  const stats = [
    {
      label: "Total Services",
      value: data?.totalContracts ?? 0,
      sub: `${data?.activeContracts ?? 0} active`,
      icon: Wrench,
      color: "text-blue-600 dark:text-blue-400",
    },
    {
      label: "Total Value",
      value: fmtCurrency(data?.totalValue ?? 0),
      sub: "Contract value",
      icon: IndianRupee,
      color: "text-emerald-600 dark:text-emerald-400",
    },
    {
      label: "Upcoming (60d)",
      value: data?.upcoming60dCount ?? 0,
      sub: "Visits due soon",
      icon: CalendarCheck,
      color: "text-violet-600 dark:text-violet-400",
    },
    {
      label: "Alerts",
      value: data?.alertMachines?.length ?? 0,
      sub: "Machines needing attention",
      icon: Bell,
      color: "text-amber-600 dark:text-amber-400",
    },
  ]

  if (loading) {
    return (
      <div className="p-4 md:p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div className="space-y-1.5">
            <div className="h-7 w-48 rounded-lg bg-muted animate-pulse" />
            <div className="h-4 w-72 rounded bg-muted animate-pulse" />
          </div>
          <div className="h-9 w-28 rounded-lg bg-muted animate-pulse" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1,2,3,4].map(i => <div key={i} className="h-24 rounded-xl bg-muted animate-pulse" />)}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-72 rounded-xl bg-muted animate-pulse" />
          <div className="h-72 rounded-xl bg-muted animate-pulse" />
        </div>
        <div className="h-96 rounded-xl bg-muted animate-pulse" />
      </div>
    )
  }

  return (
    <div className="p-4 md:p-6 space-y-5">

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold tracking-tight">Maintenance</h1>
            <PageInfoTooltip pageKey="maintenance-flow" />
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">Service contracts, scheduling and visit tracking</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/maintenance-flow/register">
            <Button size="sm" variant="outline">
              <Wrench className="h-4 w-4 mr-1.5" />
              All Services
            </Button>
          </Link>
        </div>
      </div>

      {/* ── Stat Cards ─────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map(s => (
          <div key={s.label} className="bg-card border rounded-lg p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-muted-foreground">{s.label}</span>
              <s.icon className={`h-4 w-4 ${s.color}`} />
            </div>
            <p className={`font-bold text-3xl leading-tight`}>{s.value}</p>
            {s.sub && <p className="text-xs text-muted-foreground mt-1">{s.sub}</p>}
          </div>
        ))}
      </div>

      {/* ── Upcoming + Alerts ──────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

        {/* Upcoming Services */}
        <Card className="border">
          <CardHeader className="pb-2 pt-4 px-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <CalendarCheck className="h-4 w-4 text-violet-500" />
                Upcoming Services
                <span className="text-xs font-normal text-muted-foreground">(next 60 days)</span>
              </CardTitle>
              {(data?.upcoming60dCount ?? 0) > 10 && (
                <Link href="/maintenance-flow/register">
                  <span className="text-xs text-primary flex items-center gap-0.5 hover:underline">
                    View all <ChevronRight className="h-3 w-3" />
                  </span>
                </Link>
              )}
            </div>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            {!data?.upcomingVisits?.length ? (
              <div className="text-center py-8 text-muted-foreground">
                <CalendarCheck className="h-8 w-8 mx-auto mb-2 opacity-20" />
                <p className="text-sm">No upcoming visits in next 60 days</p>
              </div>
            ) : (
              <div className="space-y-1.5">
                {data.upcomingVisits.map((v: any, idx: number) => {
                  const col = VISIT_COLORS[(v.visitNo - 1) % VISIT_COLORS.length]
                  const today = new Date(); today.setHours(0,0,0,0)
                  const vd = new Date(v.date); vd.setHours(0,0,0,0)
                  const diff = Math.ceil((vd.getTime() - today.getTime()) / 86400000)
                  const isToday = diff === 0
                  const isSoon = diff <= 7
                  return (
                    <div key={idx} className={`flex items-center justify-between rounded-lg px-3 py-2.5 border ${
                      isToday
                        ? "border-red-200 bg-red-50 dark:border-red-700/50 dark:bg-red-900/20"
                        : isSoon
                          ? "border-amber-200 bg-amber-50 dark:border-amber-700/50 dark:bg-amber-900/20"
                          : "border-border bg-muted/30 dark:bg-muted/10"
                    }`}>
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${col.bg} ${col.text} border ${col.border}`}>S{v.visitNo}</span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-foreground truncate">{v.clientName}</p>
                          <p className="text-xs text-muted-foreground truncate">{v.machineName || v.machineNo}</p>
                        </div>
                      </div>
                      <div className="text-right shrink-0 ml-2">
                        <p className={`text-xs font-bold ${
                          isToday ? "text-red-600 dark:text-red-400"
                          : isSoon ? "text-amber-600 dark:text-amber-400"
                          : "text-muted-foreground"
                        }`}>
                          {isToday ? "Today" : diff === 1 ? "Tomorrow" : fmtFull(v.date)}
                        </p>
                        {v.assignedName && <p className="text-[10px] text-muted-foreground mt-0.5">{v.assignedName}</p>}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Alerts */}
        <Card className="border dark:border-border">
          <CardHeader className="pb-2 pt-4 px-4">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Bell className="h-4 w-4 text-amber-500 dark:text-amber-400" />
              Alerts
              {(data?.alertMachines?.length ?? 0) > 0 && (
                <span className="ml-1 text-xs font-semibold text-white bg-red-500 dark:bg-red-600 rounded-full px-1.5 py-0.5 leading-none">{data.alertMachines.length}</span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            {!data?.alertMachines?.length ? (
              <div className="text-center py-8 text-muted-foreground">
                <CheckCircle2 className="h-8 w-8 mx-auto mb-2 opacity-20 text-green-500" />
                <p className="text-sm">No alerts right now</p>
              </div>
            ) : (
              <div className="space-y-2">
                {data.alertMachines.map((m: any) => {
                  const label = m.statusResult?.displayLabel || m.statusResult?.label || "Alert"
                  const isExpired = m.statusResult?.label === "expired"
                  const isOverdue = m.statusResult?.label === "paid-required"
                  const isCritical = isExpired || isOverdue
                  return (
                    <div key={m.id} className={`flex items-center justify-between rounded-lg px-3 py-2.5 border ${
                      isCritical
                        ? "border-red-200 bg-red-50 dark:border-red-500/25 dark:bg-red-500/10"
                        : "border-amber-200 bg-amber-50 dark:border-amber-500/25 dark:bg-amber-500/10"
                    }`}>
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className={`shrink-0 h-7 w-7 rounded-md flex items-center justify-center ${
                          isCritical
                            ? "bg-red-100 dark:bg-red-500/20"
                            : "bg-amber-100 dark:bg-amber-500/20"
                        }`}>
                          {isCritical
                            ? <AlertCircle className="h-3.5 w-3.5 text-red-600 dark:text-red-400" />
                            : <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                          }
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-foreground truncate leading-tight">{m.clientName}</p>
                          <p className="text-xs text-muted-foreground truncate">{m.machineName || m.machineNo}</p>
                        </div>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 ml-2 whitespace-nowrap ${
                        isCritical
                          ? "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300"
                          : "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"
                      }`}>
                        {label}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Service Calendar ───────────────────────────────────────────────── */}
      <Card className="border dark:border-border">
        <CardHeader className="pb-0 pt-4 px-4">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Clock className="h-4 w-4 text-blue-500 dark:text-blue-400" />
              Service Calendar
              <span className="text-xs font-normal text-muted-foreground">— all visit schedules</span>
            </CardTitle>
            <Link href="/maintenance-flow/register">
              <span className="text-xs text-primary flex items-center gap-0.5 hover:underline">
                Manage <ChevronRight className="h-3 w-3" />
              </span>
            </Link>
          </div>
        </CardHeader>
        <CardContent className="p-0 mt-3">
          {!data?.contracts?.length ? (
            <div className="text-center py-12 text-muted-foreground px-4">
              <Wrench className="h-8 w-8 mx-auto mb-2 opacity-20" />
              <p className="text-sm">No services added yet</p>
            </div>
          ) : (
            <ScrollableTable>
              <table className="w-full text-xs border-collapse min-w-[900px]">
                <thead>
                  <tr className="border-y border-border bg-muted/50 dark:bg-muted/20">
                    <th className="text-left px-4 py-2.5 font-semibold text-muted-foreground whitespace-nowrap sticky left-0 bg-muted/50 dark:bg-muted/20 border-r border-border min-w-[170px]">Client / Service</th>
                    <th className="text-left px-3 py-2.5 font-semibold text-muted-foreground whitespace-nowrap min-w-[80px] border-r border-border">Status</th>
                    {Array.from({ length: maxVisits }, (_, i) => (
                      <th key={i} className="text-center px-2 py-2.5 font-semibold text-muted-foreground whitespace-nowrap w-[68px]">
                        <span className="inline-flex items-center justify-center h-5 w-7 rounded bg-muted dark:bg-muted/50 text-[10px] font-bold text-muted-foreground">S{i + 1}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.contracts.map((c: any, ci: number) => {
                    const pc = c.paidConfig as any
                    const visits: any[] = pc?.scheduledVisits || []
                    const doneCount = visits.filter((v: any) => v.status === "done").length
                    const isActive = c.status === "active" || c.status === "paid-active"

                    return (
                      <tr key={c.id} className={`border-b border-border transition-colors hover:bg-muted/30 dark:hover:bg-muted/10 ${
                        ci % 2 === 0 ? "bg-card" : "bg-muted/20 dark:bg-muted/5"
                      }`}>
                        <td className="px-4 py-3 sticky left-0 border-r border-border bg-inherit">
                          <p className="font-semibold text-foreground truncate max-w-[150px] leading-tight">{c.clientName}</p>
                          <p className="text-muted-foreground truncate max-w-[150px] text-[11px] mt-0.5">{c.machineName || c.machineNo}</p>
                          {pc?.invoiceNumber && <p className="text-muted-foreground/50 text-[10px] mt-0.5 font-mono">{pc.invoiceNumber}</p>}
                        </td>
                        <td className="px-3 py-3 border-r border-border">
                          <div className="flex flex-col gap-1">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold w-fit ${
                              isActive
                                ? "bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-400"
                                : "bg-muted text-muted-foreground"
                            }`}>
                              {isActive ? "● Active" : c.status}
                            </span>
                            {visits.length > 0 && (
                              <span className="text-[10px] text-muted-foreground">{doneCount}/{visits.length} done</span>
                            )}
                          </div>
                        </td>
                        {Array.from({ length: maxVisits }, (_, vi) => {
                          const v = visits[vi]
                          return (
                            <td key={vi} className="text-center px-1 py-3">
                              {v ? (
                                <VisitBadge date={v.date} status={v.status} visitNo={v.visitNo} />
                              ) : (
                                <span className="text-muted-foreground/20 text-[10px]">—</span>
                              )}
                            </td>
                          )
                        })}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </ScrollableTable>
          )}
        </CardContent>
      </Card>

      <RegisterMachineModal
        open={showRegister}
        onOpenChange={setShowRegister}
        onCreated={load}
      />
      <AddServiceModal
        open={showAddService}
        onOpenChange={setShowAddService}
        onCreated={load}
      />
    </div>
  )
}
