'use client'

import React from 'react'
import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Loader2, Search, Clock, AlertCircle, CheckCircle2, User } from 'lucide-react'
import api from '@/lib/axios'
import { ScrollableTable } from "@/components/ui/scrollable-table"
import { PaginationControls } from '@/components/ui/pagination-controls'
import { usePreferences } from '@/lib/contexts/preferences-context'

const QUARTERS = ['q1', 'q2', 'q3', 'q4'] as const
const Q_LABELS: Record<string, string> = { q1: 'Q1', q2: 'Q2', q3: 'Q3', q4: 'Q4' }

function diffDays(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null
  const today = new Date(); today.setHours(0,0,0,0)
  const d = new Date(dateStr); d.setHours(0,0,0,0)
  return Math.ceil((d.getTime() - today.getTime()) / 86400000)
}

export default function UpcomingServicePage() {
  const { formatDate } = usePreferences()
  const fmt = (d: string | null | undefined) => !d ? '—' : formatDate(d)
  const [amcs, setAmcs] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [search, setSearch] = React.useState('')
  const [filter, setFilter] = React.useState<'all' | 'overdue' | 'this_month'>('all')
  const [page, setPage] = React.useState(1)
  const PAGE_SIZE = 10

  React.useEffect(() => {
    api.get('/api/amc?limit=500').then(r => { if (r.data.success) setAmcs(r.data.data) }).finally(() => setLoading(false))
  }, [])

  const items = React.useMemo(() => {
    const t = search.trim().toLowerCase()
    const today = new Date(); today.setHours(0,0,0,0)
    const thirtyDays = new Date(today); thirtyDays.setDate(thirtyDays.getDate() + 30)

    return amcs.flatMap(amc =>
      QUARTERS.flatMap(q => {
        const svc = amc[`${q}ServicingDate`]
        const status = amc[`${q}Status`]
        const au = amc[`${q}AssignedUser`]
        const billing = amc[`${q}Billing`]
        const billingNotes = amc[`${q}BillingNotes`]
        if (!svc || status === 'done') return []
        const diff = diffDays(svc)
        if (diff === null) return []

        if (filter === 'overdue' && diff >= 0) return []
        if (filter === 'this_month') {
          const d = new Date(svc); d.setHours(0,0,0,0)
          if (d < today || d > thirtyDays) return []
        }

        const name = (amc.client?.name || amc.contractNo).toLowerCase()
        if (t && !name.includes(t) && !amc.contractNo.toLowerCase().includes(t)) return []

        return [{ amc, q, svc, diff, au, billing, billingNotes }]
      })
    ).sort((a, b) => a.diff - b.diff)
  }, [amcs, search, filter])

  // Reset to page 1 when filters/search change
  React.useEffect(() => { setPage(1) }, [search, filter])

  const totalPages = Math.ceil(items.length / PAGE_SIZE)
  const pagedItems = items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const Q_BADGE: Record<string, string> = {
    q1: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400',
    q2: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400',
    q3: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400',
    q4: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400',
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Upcoming Service</h1>
          <p className="text-sm text-muted-foreground mt-0.5">All pending quarterly service visits</p>
        </div>
        <Link href="/amc" className="text-sm text-teal-600 hover:underline">← Dashboard</Link>
      </div>

      {/* Search + Filter */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Search customer..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            <Select value={filter} onValueChange={(v) => setFilter(v as any)}>
              <SelectTrigger className="w-full sm:w-[160px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="overdue">Overdue</SelectItem>
                <SelectItem value="this_month">Next 30 days</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-20">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : items.length === 0 ? (
            <div className="text-center py-20 text-muted-foreground">
              <CheckCircle2 className="h-10 w-10 mx-auto mb-2 opacity-30" />
              <p>No pending service visits found.</p>
            </div>
          ) : (
            <ScrollableTable>
              <Table className="min-w-[800px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Customer</TableHead>
                    <TableHead>Quarter</TableHead>
                    <TableHead>Window</TableHead>
                    <TableHead>Servicing Date</TableHead>
                    <TableHead>Due In</TableHead>
                    <TableHead>Assigned To</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedItems.map(({ amc, q, svc, diff, au }) => (
                    <TableRow key={`${amc.id}_${q}`} className="cursor-default">
                      <TableCell>
                        <p className="font-semibold text-foreground">{amc.client?.name || amc.contractNo}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{amc.contractNo}</p>
                      </TableCell>
                      <TableCell>
                        <Badge className={`font-semibold border-0 ${Q_BADGE[q]}`}>
                          {Q_LABELS[q]}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {fmt(amc[`${q}StartDate`])} – {fmt(amc[`${q}EndDate`])}
                      </TableCell>
                      <TableCell className="text-xs whitespace-nowrap">
                        {fmt(svc)}
                      </TableCell>
                      <TableCell>
                        {diff < 0 ? (
                          <Badge className="bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-400 border-0 gap-1">
                            <AlertCircle className="h-3 w-3" />{Math.abs(diff)}d overdue
                          </Badge>
                        ) : diff === 0 ? (
                          <Badge className="bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-400 border-0 gap-1">
                            <Clock className="h-3 w-3" />Due today
                          </Badge>
                        ) : diff <= 7 ? (
                          <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-400 border-0 gap-1">
                            <Clock className="h-3 w-3" />In {diff}d
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">In {diff} days</span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs">
                        {au ? (
                          <span className="flex items-center gap-1 text-foreground">
                            <User className="h-3 w-3 text-muted-foreground" />
                            {au.firstName} {au.lastName}
                          </span>
                        ) : (
                          <span className="text-muted-foreground italic">Not assigned</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollableTable>
          )}
          {!loading && items.length > PAGE_SIZE && (
            <div className="border-t p-4">
              <PaginationControls
                currentPage={page}
                totalPages={totalPages}
                pageSize={PAGE_SIZE}
                totalItems={items.length}
                onPageChange={setPage}
                onPageSizeChange={() => {}}
                showPageSizeSelector={false}
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
