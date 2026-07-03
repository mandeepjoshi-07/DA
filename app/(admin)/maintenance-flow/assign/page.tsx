"use client"

import { useState, useEffect, useCallback } from "react"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import { PaginationControls } from "@/components/ui/pagination-controls"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Loader2, Search, UserPlus, CalendarCheck, ClipboardList, AlertCircle, Check, ChevronDown } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import api from "@/lib/axios"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { toast } from "sonner"
import { useDebounce } from "@/hooks/use-debounce"
import { ScrollableTable } from "@/components/ui/scrollable-table"

const VISIT_COLORS = [
  { border: "border-sky-300",     bg: "bg-sky-50",     text: "text-sky-700"     },
  { border: "border-emerald-300", bg: "bg-emerald-50", text: "text-emerald-700" },
  { border: "border-amber-300",   bg: "bg-amber-50",   text: "text-amber-700"   },
  { border: "border-rose-300",    bg: "bg-rose-50",    text: "text-rose-700"    },
  { border: "border-violet-300",  bg: "bg-violet-50",  text: "text-violet-700"  },
  { border: "border-orange-300",  bg: "bg-orange-50",  text: "text-orange-700"  },
]


function isOverdue(date: string | null) {
  if (!date) return false
  const today = new Date(); today.setHours(0, 0, 0, 0)
  return new Date(date) < today
}

export default function AssignmentsPage() {
  const { formatDate } = usePreferences()
  const fmtDate = (d: string | null) => !d ? "—" : formatDate(d)
  // Flat list: one row per unassigned visit
  const [rows, setRows]         = useState<any[]>([])
  const [total, setTotal]       = useState(0)
  const [loading, setLoading]   = useState(true)
  const [search, setSearch]     = useState("")
  const debouncedSearch         = useDebounce(search, 300)
  const [page, setPage]         = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const [assigning, setAssigning]             = useState<any | null>(null)
  const [selectedWorkers, setSelectedWorkers] = useState<string[]>([])
  const [pickerOpen, setPickerOpen]           = useState(false)
  const [workers, setWorkers]                 = useState<any[]>([])
  const [saving, setSaving]                   = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (debouncedSearch) params.set("search", debouncedSearch)
      const r = await api.get(`/api/maintenance-flow/unassigned-visits?${params}`)
      // Flatten service groups into individual visit rows
      const flat: any[] = []
      for (const s of (r.data.data || [])) {
        for (const v of s.unassigned) {
          flat.push({
            contractId:       s.contractId,
            machineNo:        s.machineNo,
            machineName:      s.machineName,
            clientName:       s.clientName,
            installationDate: s.installationDate,
            endDate:          s.endDate,
            visitNo:          v.visitNo,
            date:             v.date,
          })
        }
      }
      // Sort: overdue first, then by date
      flat.sort((a, b) => {
        if (!a.date && !b.date) return 0
        if (!a.date) return 1
        if (!b.date) return -1
        return new Date(a.date).getTime() - new Date(b.date).getTime()
      })
      setRows(flat)
      setTotal(flat.length)
      setPage(1)
    } catch {
      toast.error("Failed to load")
    } finally {
      setLoading(false)
    }
  }, [debouncedSearch])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    api.get("/api/users?limit=200&role=worker,technician", { suppressErrorToast: true } as any)
      .then(r => setWorkers(r.data.data || r.data.users || []))
      .catch(() => {})
  }, [])

  async function handleAssign() {
    if (!assigning || selectedWorkers.length === 0) return
    const names = selectedWorkers.map(id => {
      const w = workers.find(w => w.id === id)
      return w ? `${w.firstName} ${w.lastName}`.trim() : ""
    }).filter(Boolean)
    setSaving(true)
    try {
      await api.patch(
        `/api/maintenance-flow/contracts/${assigning.contractId}/assign-visit`,
        { visitNo: assigning.visitNo, technicianIds: selectedWorkers, technicianNames: names }
      )
      toast.success(`S${assigning.visitNo} assigned to ${names.join(", ")}`)
      setAssigning(null)
      setSelectedWorkers([])
      load()
    } catch {
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="p-4 md:p-6 space-y-5">

      {/* Header */}
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-bold flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-primary" />
            Unassigned Visits
          </h1>
          <PageInfoTooltip pageKey="maintenance-flow-assign" />
        </div>
        <p className="text-sm text-muted-foreground mt-0.5">
          {loading ? "Loading..." : `${total} unassigned visit${total !== 1 ? "s" : ""} pending`}
        </p>
      </div>

      {/* Search */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                placeholder="Search customer or service no..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
        <ScrollableTable>
        <Table className="min-w-[900px]">
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4 w-14 text-center">Visit</TableHead>
              <TableHead>Customer Name</TableHead>
              <TableHead>Service No</TableHead>
              <TableHead>Service Period</TableHead>
              <TableHead>Scheduled Date</TableHead>
              <TableHead className="text-right pr-4">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-16 text-muted-foreground">
                  <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2" />
                  Loading...
                </TableCell>
              </TableRow>
            )}
            {!loading && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-16 text-muted-foreground">
                  <CalendarCheck className="h-9 w-9 mx-auto mb-2 opacity-20" />
                  <p className="font-medium">
                    {search ? "No visits match your search" : "All visits are assigned"}
                  </p>
                </TableCell>
              </TableRow>
            )}
            {rows.slice((page - 1) * pageSize, page * pageSize).map((row, idx) => {
              const col = VISIT_COLORS[(row.visitNo - 1) % VISIT_COLORS.length]
              const overdue = isOverdue(row.date)
              return (
                <TableRow key={`${row.contractId}-${row.visitNo}`} className={`hover:bg-muted/30 ${overdue ? "bg-red-50/40 dark:bg-red-900/10" : ""}`}>

                  {/* Visit badge */}
                  <TableCell className="pl-4 text-center">
                    <span className={`inline-flex items-center justify-center w-10 h-7 rounded-full text-xs font-bold border ${col.bg} ${col.text} ${col.border}`}>
                      S{row.visitNo}
                    </span>
                  </TableCell>

                  {/* Customer */}
                  <TableCell>
                    <p className="text-sm font-semibold text-foreground">{row.clientName}</p>
                    {row.machineName && <p className="text-xs text-muted-foreground">{row.machineName}</p>}
                  </TableCell>

                  {/* Service No */}
                  <TableCell>
                    <p className="text-sm font-mono font-medium">{row.machineNo}</p>
                  </TableCell>

                  {/* Service Period */}
                  <TableCell>
                    {(() => {
                      const effectiveEnd = row.endDate
                        ? row.endDate
                        : row.installationDate
                          ? new Date(new Date(row.installationDate).setFullYear(new Date(row.installationDate).getFullYear() + 1)).toISOString()
                          : null
                      return (
                        <>
                          <span className="text-sm text-foreground font-medium">{fmtDate(row.installationDate)}</span>
                          <span className="mx-1.5 text-muted-foreground text-xs">to</span>
                          <span className="text-sm text-foreground font-medium">{fmtDate(effectiveEnd)}</span>
                        </>
                      )
                    })()}
                  </TableCell>

                  {/* Date */}
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      {overdue && <AlertCircle className="h-3.5 w-3.5 text-red-500 shrink-0" />}
                      <span className={`text-sm font-medium ${overdue ? "text-red-600 dark:text-red-400" : "text-foreground"}`}>
                        {fmtDate(row.date)}
                      </span>
                      {overdue && <span className="text-[10px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded-full font-semibold">Overdue</span>}
                    </div>
                  </TableCell>

                  {/* Action */}
                  <TableCell className="text-right pr-4">
                    <Button
                      size="sm" variant="outline"
                      className="h-8 text-xs gap-1.5"
                      onClick={() => { setAssigning(row); setSelectedWorkers([]) }}
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Assign
                    </Button>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
        </ScrollableTable>
        {total > pageSize && (
          <div className="border-t p-4">
            <PaginationControls
              currentPage={page}
              totalPages={Math.ceil(total / pageSize)}
              pageSize={pageSize}
              totalItems={total}
              onPageChange={setPage}
              onPageSizeChange={(size) => { setPageSize(size); setPage(1) }}
            />
          </div>
        )}
        </CardContent>
      </Card>

      {/* Assign Dialog */}
      <Dialog open={!!assigning} onOpenChange={o => { if (!o) { setAssigning(null); setSelectedWorkers([]) } }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-primary" />
              Assign Technician
            </DialogTitle>
          </DialogHeader>
          {assigning && (
            <div className="space-y-4 py-1">
              <div className="rounded-lg border bg-muted/30 px-4 py-3 space-y-1 text-sm">
                {(() => {
                  const col = VISIT_COLORS[(assigning.visitNo - 1) % VISIT_COLORS.length]
                  return (
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${col.bg} ${col.text} ${col.border}`}>
                        S{assigning.visitNo}
                      </span>
                      <span className="font-semibold">{assigning.machineNo}</span>
                    </div>
                  )
                })()}
                <p className="font-medium">{assigning.clientName}</p>
                {assigning.machineName && <p className="text-xs text-muted-foreground">{assigning.machineName}</p>}
                <p className="text-xs text-muted-foreground">
                  Scheduled: <span className={isOverdue(assigning.date) ? "text-red-500 font-semibold" : ""}>{fmtDate(assigning.date)}</span>
                </p>
              </div>
              <div className="space-y-1.5">
                <Label>Assign to <span className="text-destructive">*</span></Label>
                {workers.length === 0 ? (
                  <p className="text-sm text-muted-foreground italic">No workers / technicians found</p>
                ) : (
                  <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        className={`flex w-full h-10 items-center justify-between rounded-md border border-input bg-background px-3 text-sm text-left focus:outline-none ${selectedWorkers.length === 0 ? "text-muted-foreground" : "text-foreground"}`}
                      >
                        <span className="truncate flex-1">
                          {selectedWorkers.length === 0
                            ? "Select technician(s)..."
                            : selectedWorkers.length === 1
                              ? (() => { const w = workers.find(w => w.id === selectedWorkers[0]); return w ? `${w.firstName} ${w.lastName}`.trim() : selectedWorkers[0] })()
                              : `${selectedWorkers.length} technicians selected`}
                        </span>
                        <ChevronDown className="h-4 w-4 shrink-0 ml-2 text-muted-foreground" />
                      </button>
                    </PopoverTrigger>
                    <PopoverContent className="w-72 p-1" align="start">
                      <div className="max-h-52 overflow-y-auto space-y-0.5">
                        {workers.map(w => {
                          const checked = selectedWorkers.includes(w.id)
                          const name = `${w.firstName} ${w.lastName}`.trim() || w.email
                          return (
                            <button
                              key={w.id}
                              type="button"
                              onClick={() => setSelectedWorkers(prev => checked ? prev.filter(x => x !== w.id) : [...prev, w.id])}
                              className={`flex w-full items-center gap-2 rounded px-2 py-2 text-sm text-left hover:bg-muted transition-colors ${checked ? "bg-primary/5" : ""}`}
                            >
                              <div className={`h-4 w-4 rounded border flex items-center justify-center shrink-0 ${checked ? "bg-primary border-primary" : "border-muted-foreground"}`}>
                                {checked && <Check className="h-3 w-3 text-white" />}
                              </div>
                              <span className="truncate">{name}</span>
                              {w.role && <span className="ml-auto text-xs text-muted-foreground capitalize shrink-0">({w.role})</span>}
                            </button>
                          )
                        })}
                      </div>
                      {selectedWorkers.length > 0 && (
                        <button type="button" onClick={() => setSelectedWorkers([])} className="w-full mt-1 text-xs text-muted-foreground hover:text-destructive text-center py-1.5 border-t">
                          Clear all
                        </button>
                      )}
                    </PopoverContent>
                  </Popover>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssigning(null)}>Cancel</Button>
            <Button onClick={handleAssign} disabled={selectedWorkers.length === 0 || saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Assign
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
