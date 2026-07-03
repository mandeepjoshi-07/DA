'use client'

import React from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Loader2, CheckCircle2, Clock, AlertCircle, FileText, Receipt } from 'lucide-react'
import api from '@/lib/axios'
import { AmcInvoiceDialog } from '@/components/amc/amc-invoice-dialog'
import { PaginationControls } from '@/components/ui/pagination-controls'
import { usePreferences } from '@/lib/contexts/preferences-context'

const QUARTERS = ['q1','q2','q3','q4'] as const
const Q_LABELS: Record<string, string> = { q1: 'Q1', q2: 'Q2', q3: 'Q3', q4: 'Q4' }
const Q_BORDER: Record<string, string> = { q1: 'border-sky-400', q2: 'border-emerald-500', q3: 'border-amber-400', q4: 'border-red-400' }


function diffDays(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null
  const today = new Date(); today.setHours(0,0,0,0)
  const d = new Date(dateStr); d.setHours(0,0,0,0)
  return Math.ceil((d.getTime() - today.getTime()) / 86400000)
}

function fmtCurrency(amount: number | null, currency: string | null | undefined): string {
  if (amount == null) return '—'
  const c = currency || 'INR'
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: c, minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(amount)
  } catch {
    return `₹${amount.toLocaleString('en-IN')}`
  }
}

function hasParts(amc: any, q: string): boolean {
  const raw = amc[`${q}Parts`]
  if (!raw) return false
  try { const p = JSON.parse(raw); return Array.isArray(p) && p.length > 0 } catch { return false }
}

interface InvoiceDialogState {
  open: boolean
  amc: any | null
  type: 'parts' | 'contract'
  quarter?: 'q1' | 'q2' | 'q3' | 'q4'
}

export default function BillingPage() {
  const { formatDate } = usePreferences()
  const fmt = (d: string | null | undefined) => !d ? '—' : formatDate(d)
  const [amcs, setAmcs] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [page, setPage] = React.useState(1)
  const [pageSize, setPageSize] = React.useState(10)
  const [pagination, setPagination] = React.useState<{ total: number; page: number; limit: number; totalPages: number } | null>(null)
  const [dialog, setDialog] = React.useState<InvoiceDialogState>({ open: false, amc: null, type: 'contract' })
  // Keys: `${amcId}-contract` or `${amcId}-q1` etc — built from existing SERVICE invoices
  const [createdInvoiceKeys, setCreatedInvoiceKeys] = React.useState<Set<string>>(new Set())

  const markCreated = (amcId: string, type: 'contract' | 'parts', quarter?: string) => {
    const key = type === 'contract' ? `${amcId}-contract` : `${amcId}-${quarter}`
    setCreatedInvoiceKeys(prev => new Set(prev).add(key))
  }

  const isInvoiceCreated = (amcId: string, type: 'contract' | 'parts', quarter?: string) => {
    const key = type === 'contract' ? `${amcId}-contract` : `${amcId}-${quarter}`
    return createdInvoiceKeys.has(key)
  }

  // Fetch all SERVICE invoices once and build the created-keys set
  const fetchExistingInvoices = React.useCallback(async () => {
    try {
      const r = await api.get('/api/invoices', {
        params: { invoiceType: 'SERVICE', limit: 500 },
        suppressErrorToast: true,
      } as any)
      if (r.data?.success) {
        const invoices: any[] = r.data.data?.items || r.data.data?.invoices || (Array.isArray(r.data.data) ? r.data.data : [])
        const keys = new Set<string>()
        invoices.forEach((inv: any) => {
          if (!inv.amcId) return
          const num: string = inv.invoiceNumber || ''
          if (num.startsWith('AMC-CNT-')) {
            keys.add(`${inv.amcId}-contract`)
          } else {
            const m = num.match(/^AMC-(Q[1-4])-/)
            if (m) keys.add(`${inv.amcId}-${m[1].toLowerCase()}`)
          }
        })
        setCreatedInvoiceKeys(keys)
      }
    } catch { /* silent */ }
  }, [])

  const fetchAmcs = React.useCallback((p: number, size: number) => {
    setLoading(true)
    api.get('/api/amc', { params: { page: p, limit: size } })
      .then(r => {
        if (r.data.success) {
          setAmcs(r.data.data)
          setPagination(r.data.pagination || null)
        }
      })
      .finally(() => setLoading(false))
  }, [])

  React.useEffect(() => { fetchExistingInvoices() }, [fetchExistingInvoices])

  React.useEffect(() => { fetchAmcs(page, pageSize) }, [fetchAmcs, page, pageSize])

  const openPartsInvoice = (amc: any, q: typeof QUARTERS[number]) => {
    setDialog({ open: true, amc, type: 'parts', quarter: q })
  }

  const openContractInvoice = (amc: any) => {
    setDialog({ open: true, amc, type: 'contract' })
  }

  const allQuartersDone = (amc: any) =>
    QUARTERS.every(q => amc[`${q}Status`] === 'done')

  const startIdx = (page - 1) * pageSize

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Billing</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Quarterly billing status across all AMC contracts</p>
        </div>
        <Link href="/amc" className="text-sm text-teal-600 hover:underline">← Dashboard</Link>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : amcs.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">No AMC records found.</div>
      ) : (
        <>
          <div className="space-y-4">
            {amcs.map((amc, idx) => (
              <Card key={amc.id}>
                <CardContent className="p-5">
                {/* AMC header row */}
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <p className="font-semibold">{startIdx + idx + 1}. {amc.client?.name || amc.contractNo}</p>
                    <p className="text-xs text-muted-foreground">{amc.contractNo} | {fmt(amc.startDate)} – {fmt(amc.endDate)} | {amc.amcType}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold">{fmtCurrency(amc.amount, amc.currency)}</p>
                    {isInvoiceCreated(amc.id, 'contract') ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs gap-1 border-blue-300 text-blue-700 hover:bg-blue-50 dark:border-blue-500/30 dark:text-blue-400 dark:hover:bg-blue-500/15"
                        onClick={() => openContractInvoice(amc)}
                      >
                        <Receipt className="h-3.5 w-3.5" />
                        Download Contract PDF
                      </Button>
                    ) : allQuartersDone(amc) ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs gap-1 border-blue-300 text-blue-700 hover:bg-blue-50 dark:border-blue-500/30 dark:text-blue-400 dark:hover:bg-blue-500/15"
                        onClick={() => openContractInvoice(amc)}
                      >
                        <Receipt className="h-3.5 w-3.5" />
                        Contract Invoice
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground italic">All quarters done required</span>
                    )}
                  </div>
                </div>

                {/* Quarter cards */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {QUARTERS.map(q => {
                    const status = amc[`${q}Status`]
                    const billing = amc[`${q}Billing`]
                    const billingNotes = amc[`${q}BillingNotes`]
                    const svc = amc[`${q}ServicingDate`]
                    const diff = diffDays(svc)
                    const isDone = status === 'done'
                    const isOverdue = !isDone && svc && diff !== null && diff < 0
                    const partsAvailable = hasParts(amc, q)

                    return (
                      <div key={q} className={`border-l-4 ${Q_BORDER[q]} rounded-r-lg bg-muted/20 p-3`}>
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-semibold text-sm">{Q_LABELS[q]}</span>
                          {isDone
                            ? <CheckCircle2 className="h-4 w-4 text-green-600" />
                            : isOverdue
                              ? <AlertCircle className="h-4 w-4 text-red-500" />
                              : svc ? <Clock className="h-4 w-4 text-amber-500" /> : null}
                        </div>
                        <div className="text-xs space-y-0.5 text-muted-foreground">
                          <p>Servicing: {fmt(svc)}</p>
                          <p>Status: <span className={isDone ? 'text-green-600 font-medium' : isOverdue ? 'text-red-600 font-medium' : ''}>{isDone ? 'Done' : isOverdue ? 'Overdue' : diff !== null ? `In ${diff}d` : 'Not set'}</span></p>
                          {billing && <p>Billing: <span className="text-foreground">{billing}</span></p>}
                          {billingNotes && <p className="italic">{billingNotes}</p>}
                          {!billing && <p className="italic opacity-60">No billing notes</p>}
                        </div>
                        {partsAvailable && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="mt-2 h-6 w-full text-xs gap-1 border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-500/30 dark:text-emerald-400 dark:hover:bg-emerald-500/15"
                            onClick={() => openPartsInvoice(amc, q)}
                          >
                            <FileText className="h-3 w-3" />
                            {isInvoiceCreated(amc.id, 'parts', q) ? 'Download PDF' : 'Parts Invoice'}
                          </Button>
                        )}
                      </div>
                    )
                  })}
                </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {pagination && pagination.total > 0 && (
            <PaginationControls
                currentPage={pagination.page}
                totalPages={pagination.totalPages}
                pageSize={pageSize}
                totalItems={pagination.total}
                onPageChange={newPage => { setPage(newPage); fetchAmcs(newPage, pageSize) }}
                onPageSizeChange={newSize => { setPageSize(newSize); setPage(1); fetchAmcs(1, newSize) }}
              />
          )}
        </>
      )}

      {dialog.open && dialog.amc && (
        <AmcInvoiceDialog
          open={dialog.open}
          onClose={() => setDialog(s => ({ ...s, open: false }))}
          onSuccess={() => {
            if (dialog.amc) markCreated(dialog.amc.id, dialog.type, dialog.quarter)
            setDialog(s => ({ ...s, open: false }))
            fetchExistingInvoices()
          }}
          amc={dialog.amc}
          type={dialog.type}
          quarter={dialog.quarter}
        />
      )}
    </div>
  )
}
