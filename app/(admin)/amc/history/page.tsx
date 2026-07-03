"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  Search, RefreshCw, History, Loader2,
  PlusCircle, CheckCircle, UserCheck,
  RefreshCcw, Clock, FileEdit, Trash2, Eye,
  FileText, CheckCircle2, Package,
} from "lucide-react"
import api from "@/lib/axios"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { ScrollableTable } from "@/components/ui/scrollable-table"
import { PaginationControls } from "@/components/ui/pagination-controls"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

interface AmcHistoryEntry {
  id: string
  amcId: string
  event: string
  quarter: string | null
  fromStatus: string | null
  toStatus: string | null
  performedByName: string | null
  metadata: Record<string, unknown> | null
  note: string | null
  createdAt: string
  amc: {
    contractNo: string
    contactPerson: string | null
    clientCompanyName: string | null
    client: { name: string } | null
  } | null
}

interface Pagination {
  page: number; limit: number; totalCount: number
  totalPages: number; hasNext: boolean; hasPrev: boolean
}

interface QuarterReport {
  contractNo: string
  clientName: string
  quarter: string
  completedAt: string | null
  timeTaken: number | null
  notes: string | null
  parts: { name: string; qty: number; price: number }[]
  before: string[]
  after: string[]
}

const EVENT_COLORS: Record<string, string> = {
  created:        "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-400 dark:border-blue-500/30",
  updated:        "bg-gray-50 text-gray-600 border-gray-300 dark:bg-muted dark:text-muted-foreground dark:border-border",
  deleted:        "bg-red-50 text-red-700 border-red-200 dark:bg-red-500/15 dark:text-red-400 dark:border-red-500/30",
  status_changed: "bg-yellow-50 text-yellow-700 border-yellow-200 dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/30",
  assigned:       "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/15 dark:text-purple-400 dark:border-purple-500/30",
  quarter_done:   "bg-green-50 text-green-700 border-green-200 dark:bg-green-500/15 dark:text-green-400 dark:border-green-500/30",
  renewed:        "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-400 dark:border-indigo-500/30",
}

function eventIcon(event: string) {
  switch (event) {
    case "created":        return <PlusCircle  className="h-3.5 w-3.5" />
    case "updated":        return <FileEdit    className="h-3.5 w-3.5" />
    case "deleted":        return <Trash2      className="h-3.5 w-3.5" />
    case "status_changed": return <RefreshCw   className="h-3.5 w-3.5" />
    case "assigned":       return <UserCheck   className="h-3.5 w-3.5" />
    case "quarter_done":   return <CheckCircle className="h-3.5 w-3.5" />
    case "renewed":        return <RefreshCcw  className="h-3.5 w-3.5" />
    default:               return <Clock       className="h-3.5 w-3.5" />
  }
}

function eventLabel(event: string): string {
  const map: Record<string, string> = {
    created: "Created", updated: "Updated", deleted: "Deleted",
    status_changed: "Status Changed", assigned: "Assigned",
    quarter_done: "Quarter Done", renewed: "Renewed",
  }
  return map[event] ?? event.split("_").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")
}

function formatStatus(s: string) {
  return s.split("_").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")
}

function getClientName(entry: AmcHistoryEntry): string {
  if (entry.amc?.client?.name) return entry.amc.client.name
  if (entry.amc?.clientCompanyName) return entry.amc.clientCompanyName
  if (entry.amc?.contactPerson) return entry.amc.contactPerson
  const meta = entry.metadata as any
  if (meta?.clientName) return meta.clientName
  return "—"
}

function getDetails(entry: AmcHistoryEntry, formatDate: (d: string | Date) => string): string {
  const meta = entry.metadata as any
  switch (entry.event) {
    case "created":
      return `Type: ${meta?.amcType ?? "—"}`
    case "status_changed":
      if (entry.fromStatus && entry.toStatus)
        return `${formatStatus(entry.fromStatus)} → ${formatStatus(entry.toStatus)}`
      break
    case "assigned":
      if (entry.quarter) return `${entry.quarter.toUpperCase()} assigned`
      break
    case "quarter_done":
      return [
        entry.quarter ? `${entry.quarter.toUpperCase()} completed` : "",
        meta?.timeTaken ? (meta.timeTaken >= 60 ? `${Math.floor(meta.timeTaken / 60)}h ${meta.timeTaken % 60}m taken` : `${meta.timeTaken} min taken`) : "",
        meta?.partsCount > 0 ? `${meta.partsCount} part(s)` : "",
        meta?.partsTotal > 0 ? `₹${Number(meta.partsTotal).toLocaleString("en-IN")}` : "",
      ].filter(Boolean).join("  ·  ")
    case "deleted":
      return `Contract deleted`
    case "renewed":
      return meta?.newEndDate
        ? `Renewed until ${formatDate(meta.newEndDate)}`
        : "Contract renewed"
  }
  return entry.note || "—"
}

// ── AMC Quarter Report Dialog ────────────────────────────────────────────────
function AmcQuarterReportDialog({ report, onClose }: { report: QuarterReport | null; onClose: () => void }) {
  const { formatDate } = usePreferences()
  const fmt = (d: string | null | undefined) => !d ? "—" : formatDate(d)
  if (!report) return null
  const partsTotal = report.parts.reduce((s, p) => s + p.qty * Number(p.price), 0)

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col overflow-hidden" onOpenAutoFocus={e => e.preventDefault()}>
        <DialogHeader className="shrink-0">
          <DialogTitle className="flex items-center gap-2 text-base">
            <FileText className="h-5 w-5 text-teal-600" />
            Service Report — {report.quarter.toUpperCase()} · {report.clientName}
            <span className="text-xs font-normal text-muted-foreground ml-1">({report.contractNo})</span>
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-5 py-2">

          {/* Completion summary */}
          <div className="bg-green-50 border border-green-200 rounded-lg p-3 space-y-1.5 dark:bg-green-500/10 dark:border-green-500/30">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400 shrink-0" />
              <p className="text-sm font-semibold text-green-700 dark:text-green-400">Completed on {fmt(report.completedAt)}</p>
            </div>
            {report.timeTaken != null && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground pl-6">
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {report.timeTaken >= 60
                    ? `${Math.floor(report.timeTaken / 60)}h ${report.timeTaken % 60}m taken`
                    : `${report.timeTaken} min taken`}
                </span>
              </div>
            )}
            {report.notes && (
              <p className="text-sm text-muted-foreground italic pl-6">{report.notes}</p>
            )}
          </div>

          {/* Parts */}
          {report.parts.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 border-b pb-2">
                <Package className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                <p className="text-sm font-semibold text-amber-700 dark:text-amber-400">Parts / Items Used</p>
              </div>
              <div className="rounded-lg border overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-muted/40 border-b">
                      <th className="text-left px-3 py-2 text-xs font-semibold text-muted-foreground">Item</th>
                      <th className="text-center px-3 py-2 text-xs font-semibold text-muted-foreground w-16">Qty</th>
                      <th className="text-right px-3 py-2 text-xs font-semibold text-muted-foreground w-24">Price</th>
                      <th className="text-right px-3 py-2 text-xs font-semibold text-muted-foreground w-24">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.parts.map((p, i) => (
                      <tr key={i} className="border-b last:border-0">
                        <td className="px-3 py-2 font-medium">{p.name}</td>
                        <td className="px-3 py-2 text-center text-muted-foreground">{p.qty}</td>
                        <td className="px-3 py-2 text-right text-muted-foreground">₹{Number(p.price).toLocaleString("en-IN")}</td>
                        <td className="px-3 py-2 text-right font-semibold">₹{(p.qty * Number(p.price)).toLocaleString("en-IN")}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-muted/30">
                      <td colSpan={3} className="px-3 py-2 text-sm font-semibold text-right">Grand Total</td>
                      <td className="px-3 py-2 text-right font-bold text-base">₹{partsTotal.toLocaleString("en-IN")}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {/* Before photos */}
          {(["before", "after"] as const).map(imgType => {
            const imgs = imgType === "before" ? report.before : report.after
            const label = imgType === "before" ? "Before Service Photos" : "After Service Photos"
            const dot   = imgType === "before" ? "bg-blue-500 dark:bg-blue-400" : "bg-emerald-500 dark:bg-emerald-400"
            const color = imgType === "before" ? "text-blue-700 dark:text-blue-400" : "text-emerald-700 dark:text-emerald-400"
            return (
              <div key={imgType} className="space-y-2">
                <div className="flex items-center gap-2 border-b pb-2">
                  <div className={`h-2.5 w-2.5 rounded-full ${dot}`} />
                  <p className={`text-sm font-semibold ${color}`}>{label}</p>
                  <span className="text-xs text-muted-foreground">({imgs.length})</span>
                </div>
                {imgs.length === 0 ? (
                  <p className="text-sm text-muted-foreground italic py-2 text-center">No {imgType} photos uploaded</p>
                ) : (
                  <div className="flex flex-wrap gap-3">
                    {imgs.map((src, i) => (
                      <div key={i} className="w-28 h-28 rounded-lg overflow-hidden border shrink-0">
                        <img src={src} alt={`${imgType} ${i + 1}`} className="w-full h-full object-cover" />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>

        <DialogFooter className="shrink-0 pt-2 border-t">
          <Button variant="outline" onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Main Page ────────────────────────────────────────────────────────────────
export default function AmcHistoryPage() {
  const { formatDate, formatDateTime } = usePreferences()
  const fmt = (d: string | null | undefined) => !d ? "—" : formatDate(d)
  const [entries, setEntries]         = useState<AmcHistoryEntry[]>([])
  const [pagination, setPagination]   = useState<Pagination | null>(null)
  const [loading, setLoading]         = useState(false)
  const [page, setPage]               = useState(1)
  const [search, setSearch]           = useState("")
  const [filterEvent, setFilterEvent] = useState("all")

  const [reportLoadingId, setReportLoadingId] = useState<string | null>(null)
  const [quarterReport, setQuarterReport]     = useState<QuarterReport | null>(null)

  const fetchEntries = useCallback(async (p: number) => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ page: String(p), limit: "20" })
      if (filterEvent !== "all") params.set("event", filterEvent)
      if (search.trim()) params.set("search", search.trim())
      const res = await api.get(`/api/amc/history?${params}`, { suppressErrorToast: true } as any)
      if (res.data.success) {
        setEntries(res.data.history)
        setPagination(res.data.pagination)
      }
    } catch { /* silent */ }
    finally { setLoading(false) }
  }, [filterEvent, search])

  useEffect(() => { setPage(1) }, [filterEvent, search])
  useEffect(() => {
    const t = setTimeout(() => fetchEntries(page), search ? 400 : 0)
    return () => clearTimeout(t)
  }, [fetchEntries, page])

  async function openQuarterReport(entry: AmcHistoryEntry) {
    if (!entry.quarter) return
    setReportLoadingId(entry.id)
    try {
      const res = await api.get(`/api/amc/${entry.amcId}`, { suppressErrorToast: true } as any)
      if (!res.data.success) return
      const amc = res.data.data
      const q = entry.quarter

      const parseParts = (raw: string | null): any[] => {
        if (!raw) return []
        try { return JSON.parse(raw) } catch { return [] }
      }
      const parsePhotos = (raw: string | null): string[] => {
        if (!raw) return []
        try {
          const arr = JSON.parse(raw)
          return arr.map((p: any) => (typeof p === "string" ? p : p.url ?? p.src ?? "")).filter(Boolean)
        } catch { return [] }
      }

      setQuarterReport({
        contractNo:  amc.contractNo,
        clientName:  amc.client?.name || amc.contactPerson || amc.contractNo,
        quarter:     q,
        completedAt: amc[`${q}CompletedAt`] ?? null,
        timeTaken:   amc[`${q}TimeTaken`]   ?? null,
        notes:       amc[`${q}CompletionNotes`] ?? null,
        parts:       parseParts(amc[`${q}Parts`]),
        before:      parsePhotos(amc[`${q}BeforePhotos`]),
        after:       parsePhotos(amc[`${q}AfterPhotos`]),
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
            AMC History
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Complete audit trail — every create, edit, quarter completion, and renewal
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
                placeholder="Search client, contract no…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={filterEvent} onValueChange={v => setFilterEvent(v)}>
              <SelectTrigger className="w-full sm:w-[190px]">
                <SelectValue placeholder="All events" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All events</SelectItem>
                <SelectItem value="created">Created</SelectItem>
                <SelectItem value="updated">Updated</SelectItem>
                <SelectItem value="deleted">Deleted</SelectItem>
                <SelectItem value="status_changed">Status Changed</SelectItem>
                <SelectItem value="assigned">Assigned</SelectItem>
                <SelectItem value="quarter_done">Quarter Done</SelectItem>
                <SelectItem value="renewed">Renewed</SelectItem>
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
                    <TableHead className="w-12 text-center">S.N.</TableHead>
                    <TableHead className="w-36">Date & Time</TableHead>
                    <TableHead className="w-32">Contract No.</TableHead>
                    <TableHead className="w-36">Client Name</TableHead>
                    <TableHead className="w-32">Event</TableHead>
                    <TableHead>Details</TableHead>
                    <TableHead className="w-36">Performed By</TableHead>
                    <TableHead className="w-20 text-center">Report</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {entries.map((entry, idx) => {
                    const sn = (page - 1) * 20 + idx + 1
                    const isQuarterDone = entry.event === "quarter_done" && !!entry.quarter
                    return (
                      <TableRow key={entry.id} className="hover:bg-muted/50">
                        <TableCell className="text-center text-xs text-muted-foreground font-medium">{sn}</TableCell>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                          {formatDateTime(entry.createdAt)}
                        </TableCell>
                        <TableCell className="font-medium">
                          {entry.amc?.contractNo ?? (entry.metadata as any)?.contractNo ?? "—"}
                        </TableCell>
                        <TableCell>{getClientName(entry)}</TableCell>
                        <TableCell>
                          <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2 py-0.5 rounded-full border ${EVENT_COLORS[entry.event] ?? "bg-gray-50 text-gray-600 border-gray-200 dark:bg-muted dark:text-muted-foreground dark:border-border"}`}>
                            {eventIcon(entry.event)}
                            {eventLabel(entry.event)}
                            {entry.quarter && (
                              <span className="font-bold">{entry.quarter.toUpperCase()}</span>
                            )}
                          </span>
                        </TableCell>
                        <TableCell className="text-foreground">{getDetails(entry, formatDate)}</TableCell>
                        <TableCell className="font-medium">{entry.performedByName || "System"}</TableCell>
                        <TableCell className="text-center">
                          {isQuarterDone ? (
                            <Button
                              variant="ghost" size="sm" className="h-7 w-7 p-0"
                              disabled={reportLoadingId === entry.id}
                              onClick={() => openQuarterReport(entry)}
                              title="View service report"
                            >
                              {reportLoadingId === entry.id
                                ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                : <Eye className="h-3.5 w-3.5 text-teal-600" />}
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

          {!loading && totalCount > 0 && (
            <div className="border-t p-4">
              <PaginationControls
                currentPage={page}
                totalPages={totalPages}
                pageSize={20}
                totalItems={totalCount}
                onPageChange={setPage}
                onPageSizeChange={() => {}}
                showPageSizeSelector={false}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quarter Report Dialog */}
      <AmcQuarterReportDialog report={quarterReport} onClose={() => setQuarterReport(null)} />
    </div>
  )
}
