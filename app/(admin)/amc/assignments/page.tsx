"use client"

import { useState, useCallback } from "react"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import { PaginationControls } from "@/components/ui/pagination-controls"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  Loader2, Search, UserPlus, CalendarCheck, ClipboardList, AlertCircle,
} from "lucide-react"
import { ScrollableTable } from "@/components/ui/scrollable-table"
import { AmcAssignDialog } from "@/components/amc/amc-assign-dialog"
import api from "@/lib/axios"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { useDebounce } from "@/hooks/use-debounce"
import { toast } from "sonner"
import { useEffect } from "react"

const QUARTER_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  Q1: { bg: "bg-sky-50",     text: "text-sky-700",     border: "border-sky-300"     },
  Q2: { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-300" },
  Q3: { bg: "bg-amber-50",   text: "text-amber-700",   border: "border-amber-300"   },
  Q4: { bg: "bg-violet-50",  text: "text-violet-700",  border: "border-violet-300"  },
}

function isOverdue(date: string | null | undefined) {
  if (!date) return false
  const today = new Date(); today.setHours(0, 0, 0, 0)
  return new Date(date) < today
}

interface VisitRow {
  amcId: string
  contractNo: string
  customerName: string
  quarter: string
  scheduledDate?: string | null
  quarterStartDate?: string | null
  quarterEndDate?: string | null
}

export default function AmcAssignmentsPage() {
  const { formatDate } = usePreferences()
  const fmtDate = (d: string | null | undefined) => (!d ? "—" : formatDate(new Date(d)))

  const [rows, setRows]         = useState<VisitRow[]>([])
  const [total, setTotal]       = useState(0)
  const [loading, setLoading]   = useState(true)
  const [search, setSearch]     = useState("")
  const debouncedSearch         = useDebounce(search, 300)
  const [page, setPage]         = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const [assignVisit, setAssignVisit] = useState<VisitRow | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (debouncedSearch) params.set("search", debouncedSearch)
      const res = await api.get(`/api/amc/unassigned?${params}`)
      const data: VisitRow[] = res.data.data || []
      data.sort((a, b) => {
        if (!a.scheduledDate && !b.scheduledDate) return 0
        if (!a.scheduledDate) return 1
        if (!b.scheduledDate) return -1
        return new Date(a.scheduledDate).getTime() - new Date(b.scheduledDate).getTime()
      })
      setRows(data)
      setTotal(data.length)
      setPage(1)
    } catch {
      toast.error("Failed to load unassigned visits")
    } finally {
      setLoading(false)
    }
  }, [debouncedSearch])

  useEffect(() => { load() }, [load])

  const pageRows = rows.slice((page - 1) * pageSize, page * pageSize)

  return (
    <div className="p-4 md:p-6 space-y-5">

      {/* Header */}
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-bold flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-primary" />
            Unassigned Visits
          </h1>
          <PageInfoTooltip pageKey="amc-assignments" />
        </div>
        <p className="text-sm text-muted-foreground mt-0.5">
          {loading ? "Loading…" : `${total} unassigned visit${total !== 1 ? "s" : ""} pending`}
        </p>
      </div>

      {/* Search */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              placeholder="Search by customer name or contract number…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <ScrollableTable>
            <Table className="min-w-[750px]">
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4 w-16 text-center">Visit</TableHead>
                  <TableHead>Customer Name</TableHead>
                  <TableHead>Contract No</TableHead>
                  <TableHead>Service Quarter</TableHead>
                  <TableHead>Scheduled Date</TableHead>
                  <TableHead className="text-right pr-4">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-16 text-muted-foreground">
                      <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2" />
                      Loading…
                    </TableCell>
                  </TableRow>
                )}
                {!loading && rows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-16 text-muted-foreground">
                      <CalendarCheck className="h-9 w-9 mx-auto mb-2 opacity-20" />
                      <p className="font-medium">
                        {search ? "No visits match your search" : "All AMC visits are assigned"}
                      </p>
                    </TableCell>
                  </TableRow>
                )}
                {!loading && pageRows.map((row) => {
                  const col = QUARTER_COLORS[row.quarter] || QUARTER_COLORS.Q1
                  const overdue = isOverdue(row.scheduledDate)
                  return (
                    <TableRow
                      key={`${row.amcId}-${row.quarter}`}
                      className={`hover:bg-muted/30 ${overdue ? "bg-red-50/40" : ""}`}
                    >
                      {/* Quarter badge */}
                      <TableCell className="pl-4 text-center">
                        <span className={`inline-flex items-center justify-center w-10 h-7 rounded-full text-xs font-bold border ${col.bg} ${col.text} ${col.border}`}>
                          {row.quarter}
                        </span>
                      </TableCell>

                      {/* Customer */}
                      <TableCell>
                        <p className="text-sm font-semibold text-foreground">{row.customerName}</p>
                      </TableCell>

                      {/* Contract No */}
                      <TableCell>
                        <p className="text-sm font-mono font-medium">{row.contractNo}</p>
                      </TableCell>

                      {/* Service Quarter period */}
                      <TableCell>
                        {row.quarterStartDate || row.quarterEndDate ? (
                          <span className="text-sm text-muted-foreground">
                            {fmtDate(row.quarterStartDate)}
                            {row.quarterStartDate && row.quarterEndDate && <span className="mx-1">–</span>}
                            {fmtDate(row.quarterEndDate)}
                          </span>
                        ) : (
                          <span className="text-sm text-muted-foreground">—</span>
                        )}
                      </TableCell>

                      {/* Scheduled Date */}
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          {overdue && <AlertCircle className="h-3.5 w-3.5 text-red-500 shrink-0" />}
                          <span className={`text-sm font-medium ${overdue ? "text-red-600" : "text-foreground"}`}>
                            {fmtDate(row.scheduledDate)}
                          </span>
                          {overdue && (
                            <span className="text-[10px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded-full font-semibold">
                              Overdue
                            </span>
                          )}
                        </div>
                      </TableCell>

                      {/* Action */}
                      <TableCell className="text-right pr-4">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs gap-1.5"
                          onClick={() => setAssignVisit(row)}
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

          {total > 0 && (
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

      {/* Assign dialog */}
      <AmcAssignDialog
        open={!!assignVisit}
        onOpenChange={(open) => { if (!open) setAssignVisit(null) }}
        visit={assignVisit}
        onSuccess={() => { setAssignVisit(null); load() }}
      />
    </div>
  )
}
