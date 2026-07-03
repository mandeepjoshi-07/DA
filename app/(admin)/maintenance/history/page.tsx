"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  Search, RefreshCw, PlusCircle, CheckCircle, XCircle,
  UserCheck, AlertTriangle, CalendarCheck, Clock, History,
  Loader2, Eye,
} from "lucide-react"
import api from "@/lib/axios"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { ServiceReportDialog, type ServiceReportData } from "@/components/maintenance-flow/service-report-dialog"
import { PaginationControls } from "@/components/ui/pagination-controls"
import { ScrollableTable } from "@/components/ui/scrollable-table"

interface HistoryEntry {
  id: string
  maintenanceRecordId: string | null
  machineContractId: string | null
  event: string
  fromStatus: string | null
  toStatus: string | null
  performedByName: string | null
  metadata: Record<string, unknown> | null
  note: string | null
  createdAt: string
  machineContract: { machineNo: string; clientName: string } | null
  maintenanceRecord: { title: string; equipmentName: string } | null
}

interface Pagination {
  page: number
  limit: number
  totalCount: number
  totalPages: number
  hasNext: boolean
  hasPrev: boolean
}

const EVENT_COLORS: Record<string, string> = {
  created:        "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800",
  completed:      "bg-green-50 text-green-700 border-green-200 dark:bg-green-950/60 dark:text-green-300 dark:border-green-800",
  cancelled:      "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800",
  assigned:       "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800",
  renewed:        "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800",
  expired:        "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800",
  status_changed: "bg-yellow-50 text-yellow-700 border-yellow-200 dark:bg-yellow-950/60 dark:text-yellow-300 dark:border-yellow-800",
  scheduled:      "bg-sky-50 text-sky-600 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800",
  notes_updated:  "bg-gray-50 text-gray-600 border-gray-200 dark:bg-gray-800/60 dark:text-gray-300 dark:border-gray-700",
}

function eventIcon(event: string) {
  switch (event) {
    case "created":        return <PlusCircle    className="h-3.5 w-3.5" />
    case "completed":      return <CheckCircle   className="h-3.5 w-3.5" />
    case "cancelled":      return <XCircle       className="h-3.5 w-3.5" />
    case "assigned":       return <UserCheck     className="h-3.5 w-3.5" />
    case "renewed":        return <RefreshCw     className="h-3.5 w-3.5" />
    case "expired":        return <AlertTriangle className="h-3.5 w-3.5" />
    case "scheduled":      return <CalendarCheck className="h-3.5 w-3.5" />
    case "status_changed": return <RefreshCw     className="h-3.5 w-3.5" />
    default:               return <Clock         className="h-3.5 w-3.5" />
  }
}

function eventLabel(event: string): string {
  return event.split("_").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")
}

function formatStatus(s: string) {
  return s.split("_").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")
}


function getServiceInfo(entry: HistoryEntry): { serviceNo: string; clientName: string } {
  if (entry.machineContract) {
    return { serviceNo: entry.machineContract.machineNo, clientName: entry.machineContract.clientName }
  }
  if (entry.maintenanceRecord) {
    return { serviceNo: "—", clientName: entry.maintenanceRecord.equipmentName || entry.maintenanceRecord.title }
  }
  return { serviceNo: "—", clientName: "—" }
}

function getDetails(entry: HistoryEntry, formatDate: (d: string | Date) => string): string {
  const meta = entry.metadata as any
  switch (entry.event) {
    case "status_changed":
      if (entry.fromStatus && entry.toStatus)
        return `${formatStatus(entry.fromStatus)} → ${formatStatus(entry.toStatus)}`
      break
    case "assigned":
      if (meta?.newAssigneeName) return `Assigned to ${meta.newAssigneeName}`
      break
    case "renewed":
      if (meta?.renewalNumber)
        return `Renewal #${meta.renewalNumber} · New end: ${meta.newEndDate ? formatDate(meta.newEndDate) : "—"}`
      break
    case "expired":
      if (meta?.daysOverdue) return `${meta.daysOverdue} day${meta.daysOverdue > 1 ? "s" : ""} overdue`
      break
    case "completed":
      if (meta?.visitNo) return `Visit S${meta.visitNo} completed${meta.timeTaken ? ` · ${meta.timeTaken}h taken` : ""}`
      break
  }
  return entry.note || "—"
}

export default function MaintenanceHistoryPage() {
  const { formatDate, formatDateTime } = usePreferences()
  const [entries, setEntries]         = useState<HistoryEntry[]>([])
  const [pagination, setPagination]   = useState<Pagination | null>(null)
  const [loading, setLoading]         = useState(false)
  const [page, setPage]               = useState(1)
  const [pageSize, setPageSize]       = useState(10)
  const [search, setSearch]           = useState("")
  const [filterEvent, setFilterEvent] = useState("all")

  // Service report popup
  const [reportLoadingId, setReportLoadingId] = useState<string | null>(null)
  const [serviceReport, setServiceReport] = useState<ServiceReportData | null>(null)
  const [taxConfig, setTaxConfig] = useState<{ taxRateDefault?: number; taxType?: string; taxCountry?: string } | null>(null)

  useEffect(() => {
    fetch("/api/company/tax-config")
      .then(r => r.json())
      .then(d => { if (d.success && d.data) setTaxConfig(d.data) })
      .catch(() => {})
  }, [])

  const fetchEntries = useCallback(async (p: number) => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ page: String(p), limit: String(pageSize) })
      if (filterEvent !== "all") params.set("event", filterEvent)
      if (search.trim()) params.set("search", search.trim())
      const res = await api.get(`/api/maintenance/history?${params}`, { suppressErrorToast: true } as any)
      if (res.data.success) {
        setEntries(res.data.history)
        setPagination(res.data.pagination)
      }
    } catch { /* silent */ }
    finally { setLoading(false) }
  }, [filterEvent, search, pageSize])

  useEffect(() => { setPage(1) }, [filterEvent, search])

  useEffect(() => {
    const t = setTimeout(() => fetchEntries(page), search ? 400 : 0)
    return () => clearTimeout(t)
  }, [fetchEntries, page])

  // Fetch contract and open service report dialog
  async function openServiceReport(entry: HistoryEntry) {
    if (!entry.machineContractId) return
    const meta = entry.metadata as any
    const visitNo = meta?.visitNo
    if (!visitNo) return

    setReportLoadingId(entry.id)
    try {
      const res = await api.get(`/api/maintenance-flow/contracts/${entry.machineContractId}`, { suppressErrorToast: true } as any)
      if (!res.data.success) return
      const contract = res.data.data
      const visits: any[] = (contract.paidConfig as any)?.scheduledVisits || []
      const visit = visits.find((v: any) => v.visitNo === visitNo)
      if (!visit) return

      setServiceReport({
        visit: {
          visitNo,
          completedAt:  visit.completedAt  ?? null,
          timeTaken:    visit.timeTaken    ?? null,
          notes:        visit.notes        ?? null,
          parts:        visit.parts        ?? null,
          beforeImages: visit.beforeImages ?? null,
          afterImages:  visit.afterImages  ?? null,
        },
        label:      `S${visitNo}`,
        clientName: contract.clientName,
        contract:   { paidConfig: contract.paidConfig },
      })
    } catch { /* silent */ }
    finally { setReportLoadingId(null) }
  }

  const totalPages = pagination?.totalPages ?? 1
  const totalCount = pagination?.totalCount ?? 0

  return (
    <div className="space-y-6 p-6">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <History className="h-6 w-6 text-muted-foreground" />
            Maintenance History
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Complete audit trail — every create, update, assign, complete, and renewal
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => fetchEntries(page)} disabled={loading}>
          <RefreshCw className={`mr-1.5 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search client, service no, equipment…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={filterEvent} onValueChange={v => setFilterEvent(v)}>
              <SelectTrigger className="w-full sm:w-[180px]">
                <SelectValue placeholder="All events" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All events</SelectItem>
                <SelectItem value="created">Created</SelectItem>
                <SelectItem value="status_changed">Status Changed</SelectItem>
                <SelectItem value="assigned">Assigned</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
                <SelectItem value="renewed">Renewed</SelectItem>
                <SelectItem value="expired">Expired / Overdue</SelectItem>
                <SelectItem value="notes_updated">Updated</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <CardTitle className="text-base">Activity Log</CardTitle>
          {!loading && totalCount > 0 && (
            <span className="text-xs text-muted-foreground">{totalCount} records</span>
          )}
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : entries.length === 0 ? (
            <div className="py-16 text-center text-sm text-muted-foreground">
              No history records found.
            </div>
          ) : (
            <ScrollableTable>
              <Table className="min-w-[900px]">
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-center w-12">S.N.</TableHead>
                    <TableHead className="w-32">Date &amp; Time</TableHead>
                    <TableHead className="w-28">Service No.</TableHead>
                    <TableHead className="w-36">Client Name</TableHead>
                    <TableHead className="w-32">Event</TableHead>
                    <TableHead>Details</TableHead>
                    <TableHead className="text-right w-32">Amount</TableHead>
                    <TableHead className="w-36">Performed By</TableHead>
                    <TableHead className="text-center w-20">Report</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {entries.map((entry, idx) => {
                    const { serviceNo, clientName } = getServiceInfo(entry)
                    const sn   = (page - 1) * 20 + idx + 1
                    const meta = entry.metadata as any
                    const isVisitCompleted = entry.event === "completed" && !!entry.machineContractId && !!meta?.visitNo

                    return (
                      <TableRow key={entry.id} className="hover:bg-muted/50">
                        <TableCell className="text-center text-xs text-muted-foreground font-medium">{sn}</TableCell>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                          {formatDateTime(entry.createdAt)}
                        </TableCell>
                        <TableCell className="text-sm font-medium">{serviceNo}</TableCell>
                        <TableCell className="text-sm">{clientName}</TableCell>
                        <TableCell>
                          <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2 py-0.5 rounded-full border ${EVENT_COLORS[entry.event] || "bg-gray-50 text-gray-600 border-gray-200 dark:bg-gray-800/60 dark:text-gray-300 dark:border-gray-700"}`}>
                            {eventIcon(entry.event)}
                            {eventLabel(entry.event)}
                          </span>
                        </TableCell>
                        <TableCell className="text-sm text-foreground">{getDetails(entry, formatDate)}</TableCell>
                        <TableCell className="text-right text-sm font-medium whitespace-nowrap">
                          {(() => {
                            if (entry.event !== "completed") return <span className="text-muted-foreground">—</span>
                            const m = entry.metadata as any
                            const svc   = m?.serviceCost != null ? Number(m.serviceCost) : 0
                            const parts = m?.partsTotal  != null ? Number(m.partsTotal)  : 0
                            const total = svc + parts
                            if (total === 0) return <span className="text-muted-foreground">—</span>
                            return (
                              <span className="text-foreground">
                                ₹{total.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                {svc > 0 && parts > 0 && (
                                  <span className="block text-[11px] text-muted-foreground font-normal">
                                    Svc: ₹{svc.toLocaleString("en-IN")} + Parts: ₹{parts.toLocaleString("en-IN")}
                                  </span>
                                )}
                              </span>
                            )
                          })()}
                        </TableCell>
                        <TableCell className="text-sm font-medium">{entry.performedByName || "System"}</TableCell>
                        <TableCell className="text-center">
                          {isVisitCompleted ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 w-7 p-0"
                              disabled={reportLoadingId === entry.id}
                              onClick={() => openServiceReport(entry)}
                              title="View service report"
                            >
                              {reportLoadingId === entry.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Eye className="h-3.5 w-3.5 text-teal-600" />
                              )}
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </ScrollableTable>
          )}

          {/* Pagination */}
          {!loading && totalCount > 0 && (
            <div className="border-t p-4">
              <PaginationControls
                currentPage={page}
                totalPages={totalPages || 1}
                pageSize={pageSize}
                totalItems={totalCount}
                onPageChange={newPage => { setPage(newPage); fetchEntries(newPage) }}
                onPageSizeChange={newSize => { setPageSize(newSize); setPage(1); fetchEntries(1) }}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Service Report Popup */}
      <ServiceReportDialog report={serviceReport} onClose={() => setServiceReport(null)} taxConfig={taxConfig} />
    </div>
  )
}
