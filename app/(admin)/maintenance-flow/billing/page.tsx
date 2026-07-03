'use client'

import React from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Loader2, CheckCircle2, Clock, AlertCircle, FileText, Receipt } from 'lucide-react'
import api from '@/lib/axios'
import { MaintenanceInvoiceDialog } from '@/components/maintenance/maintenance-invoice-dialog'
import { PaginationControls } from '@/components/ui/pagination-controls'
import { usePreferences } from '@/lib/contexts/preferences-context'

// Same color pattern as AMC Q1–Q4, cycling for S1, S2, S3...
const VISIT_BORDERS = [
  'border-sky-400',
  'border-emerald-500',
  'border-amber-400',
  'border-red-400',
  'border-violet-500',
  'border-pink-400',
  'border-indigo-400',
  'border-teal-500',
]

function diffDays(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const d = new Date(dateStr); d.setHours(0, 0, 0, 0)
  return Math.ceil((d.getTime() - today.getTime()) / 86400000)
}

function hasParts(visit: any): boolean {
  // parts stored as "parts" (admin route) or "partsReplaced" (legacy) or in serviceEntryParts (worker checkout)
  const raw = visit.parts ?? visit.partsReplaced ?? visit.serviceEntryParts
  if (!raw) return false
  try {
    const p = typeof raw === 'string' ? JSON.parse(raw) : raw
    return Array.isArray(p) && p.length > 0 && p.some((x: any) => x.name && (Number(x.unitPrice ?? x.price) || 0) > 0)
  } catch { return false }
}

function getVisits(contract: any): any[] {
  const pc = contract.paidConfig as any
  return Array.isArray(pc?.scheduledVisits) ? pc.scheduledVisits : []
}

interface InvoiceDialogState {
  open: boolean
  contract: any | null
  type: 'parts' | 'contract'
  visitNo?: number
  visitLabel?: string
  existingInvoiceId?: string
  existingInvoiceNumber?: string
}

export default function MaintenanceBillingPage() {
  const { formatDate } = usePreferences()
  const fmt = (d: string | null | undefined) => !d ? '—' : formatDate(d)

  const [contracts, setContracts] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [page, setPage] = React.useState(1)
  const [pageSize, setPageSize] = React.useState(10)
  const [pagination, setPagination] = React.useState<{ total: number; page: number; limit: number; totalPages: number } | null>(null)
  const [dialog, setDialog] = React.useState<InvoiceDialogState>({ open: false, contract: null, type: 'contract' })
  const [createdInvoiceKeys, setCreatedInvoiceKeys] = React.useState<Set<string>>(new Set())
  // Map: key → { id, invoiceNumber } for passing existing invoice directly to dialog
  const [invoiceMap, setInvoiceMap] = React.useState<Record<string, { id: string; invoiceNumber: string }>>({})

  const markCreated = (contractId: string, type: 'contract' | 'parts', visitLabel?: string, inv?: { id: string; invoiceNumber: string }) => {
    const key = type === 'contract' ? `${contractId}-contract` : `${contractId}-${visitLabel}`
    setCreatedInvoiceKeys(prev => new Set(prev).add(key))
    if (inv) setInvoiceMap(prev => ({ ...prev, [key]: inv }))
  }

  const isInvoiceCreated = (contractId: string, type: 'contract' | 'parts', visitLabel?: string) => {
    const key = type === 'contract' ? `${contractId}-contract` : `${contractId}-${visitLabel}`
    return createdInvoiceKeys.has(key)
  }

  const getExistingInvoice = (contractId: string, type: 'contract' | 'parts', visitLabel?: string) => {
    const key = type === 'contract' ? `${contractId}-contract` : `${contractId}-${visitLabel}`
    return invoiceMap[key] || null
  }

  const fetchContracts = React.useCallback((p: number, size: number) => {
    setLoading(true)
    api.get('/api/maintenance-flow/contracts/billing', { params: { page: p, limit: size } })
      .then(r => {
        if (r.data.success) {
          setContracts(r.data.data)
          setPagination(r.data.pagination || null)

          // Build invoice keys + map from invoices already on each contract
          const keys = new Set<string>()
          const map: Record<string, { id: string; invoiceNumber: string }> = {}
          r.data.data.forEach((c: any) => {
            c.invoices?.forEach((inv: any) => {
              if (inv.invoiceNumber?.startsWith('MNT-CNT-')) {
                const key = `${c.id}-contract`
                keys.add(key)
                map[key] = { id: inv.id, invoiceNumber: inv.invoiceNumber }
              } else {
                const m = inv.invoiceNumber?.match(/^MNT-(S\d+)-/)
                if (m) {
                  const key = `${c.id}-${m[1]}`
                  keys.add(key)
                  map[key] = { id: inv.id, invoiceNumber: inv.invoiceNumber }
                }
              }
            })
          })
          setCreatedInvoiceKeys(keys)
          setInvoiceMap(map)
        }
      })
      .finally(() => setLoading(false))
  }, [])

  React.useEffect(() => { fetchContracts(page, pageSize) }, [fetchContracts, page, pageSize])

  const allVisitsDone = (contract: any) => {
    const visits = getVisits(contract)
    return visits.length > 0 && visits.every((v: any) => v.status === 'done')
  }

  const startIdx = (page - 1) * pageSize

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Billing</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Service billing status across all maintenance contracts</p>
        </div>
        <Link href="/maintenance-flow" className="text-sm text-teal-600 hover:underline">← Dashboard</Link>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : contracts.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">No maintenance records found.</div>
      ) : (
        <>
          <div className="space-y-4">
            {contracts.map((contract, idx) => {
              const visits = getVisits(contract)
              const pc = contract.paidConfig as any

              return (
                <Card key={contract.id}>
                  <CardContent className="p-5">
                    {/* Header row — same layout as AMC */}
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <p className="font-semibold">{startIdx + idx + 1}. {contract.clientName}</p>
                        <p className="text-xs text-muted-foreground">
                          {contract.machineNo} | {contract.machineName}
                          {contract.machineType ? ` | ${contract.machineType}` : ''}
                          {` | Installed: ${fmt(contract.installationDate)}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {pc?.cost != null && (
                          <p className="text-sm font-semibold">
                            ₹{Number(pc.cost).toLocaleString('en-IN')}
                          </p>
                        )}
                        {isInvoiceCreated(contract.id, 'contract') ? (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs gap-1 border-blue-300 text-blue-700 hover:bg-blue-50 dark:border-blue-500/30 dark:text-blue-400 dark:hover:bg-blue-500/15"
                            onClick={() => {
                              const ex = getExistingInvoice(contract.id, 'contract')
                              setDialog({ open: true, contract, type: 'contract', existingInvoiceId: ex?.id, existingInvoiceNumber: ex?.invoiceNumber })
                            }}
                          >
                            <Receipt className="h-3.5 w-3.5" />
                            Download Contract PDF
                          </Button>
                        ) : allVisitsDone(contract) ? (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs gap-1 border-blue-300 text-blue-700 hover:bg-blue-50 dark:border-blue-500/30 dark:text-blue-400 dark:hover:bg-blue-500/15"
                            onClick={() => setDialog({ open: true, contract, type: 'contract' })}
                          >
                            <Receipt className="h-3.5 w-3.5" />
                            Contract Invoice
                          </Button>
                        ) : visits.length > 0 ? (
                          <span className="text-xs text-muted-foreground italic">All visits done required</span>
                        ) : null}
                      </div>
                    </div>

                    {/* Visit cards — S1, S2, S3... exact same card structure as AMC Q1–Q4 */}
                    {visits.length === 0 ? (
                      <p className="text-sm text-muted-foreground italic">No service visits configured.</p>
                    ) : (
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        {visits.map((v: any, vi: number) => {
                          const visitLabel = `S${v.visitNo}`
                          const borderColor = VISIT_BORDERS[vi % VISIT_BORDERS.length]
                          const isDone = v.status === 'done'
                          const diff = diffDays(v.date)
                          const isOverdue = !isDone && v.date && diff !== null && diff < 0
                          const partsAvailable = hasParts(v)
                          const billing = v.billing || null
                          const billingNotes = v.billingNotes || null

                          return (
                            <div key={v.visitNo} className={`border-l-4 ${borderColor} rounded-r-lg bg-muted/20 p-3`}>
                              <div className="flex items-center justify-between mb-2">
                                <span className="font-semibold text-sm">{visitLabel}</span>
                                {isDone
                                  ? <CheckCircle2 className="h-4 w-4 text-green-600" />
                                  : isOverdue
                                    ? <AlertCircle className="h-4 w-4 text-red-500" />
                                    : v.date ? <Clock className="h-4 w-4 text-amber-500" /> : null}
                              </div>
                              <div className="text-xs space-y-0.5 text-muted-foreground">
                                <p>Servicing: {fmt(v.date)}</p>
                                <p>Status: <span className={isDone ? 'text-green-600 font-medium' : isOverdue ? 'text-red-600 font-medium' : ''}>
                                  {isDone ? 'Done' : isOverdue ? 'Overdue' : diff !== null ? `In ${diff}d` : 'Not set'}
                                </span></p>
                                {billing && <p>Billing: <span className="text-foreground">{billing}</span></p>}
                                {billingNotes && <p className="italic">{billingNotes}</p>}
                                {!billing && <p className="italic opacity-60">No billing notes</p>}
                              </div>
                              {partsAvailable && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="mt-2 h-6 w-full text-xs gap-1 border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-500/30 dark:text-emerald-400 dark:hover:bg-emerald-500/15"
                                  onClick={() => {
                                    const ex = getExistingInvoice(contract.id, 'parts', visitLabel)
                                    setDialog({ open: true, contract, type: 'parts', visitNo: v.visitNo, visitLabel, existingInvoiceId: ex?.id, existingInvoiceNumber: ex?.invoiceNumber })
                                  }}
                                >
                                  <FileText className="h-3 w-3" />
                                  {isInvoiceCreated(contract.id, 'parts', visitLabel) ? 'Download PDF' : 'Parts Invoice'}
                                </Button>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>

          {pagination && pagination.total > 0 && (
            <PaginationControls
              currentPage={pagination.page}
              totalPages={pagination.totalPages}
              pageSize={pageSize}
              totalItems={pagination.total}
              onPageChange={newPage => { setPage(newPage); fetchContracts(newPage, pageSize) }}
              onPageSizeChange={newSize => { setPageSize(newSize); setPage(1); fetchContracts(1, newSize) }}
            />
          )}
        </>
      )}

      {dialog.open && dialog.contract && (
        <MaintenanceInvoiceDialog
          open={dialog.open}
          onClose={() => setDialog(s => ({ ...s, open: false }))}
          onSuccess={(inv?: { id: string; invoiceNumber: string }) => {
            if (dialog.contract) markCreated(dialog.contract.id, dialog.type, dialog.visitLabel, inv)
            setDialog(s => ({ ...s, open: false }))
            fetchContracts(page, pageSize)
          }}
          contract={dialog.contract}
          type={dialog.type}
          visitNo={dialog.visitNo}
          visitLabel={dialog.visitLabel}
          existingInvoiceId={dialog.existingInvoiceId}
          existingInvoiceNumber={dialog.existingInvoiceNumber}
        />
      )}
    </div>
  )
}
