'use client'

import React, { useState, useEffect } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DatePicker } from '@/components/ui/date-picker'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Loader2, Download } from 'lucide-react'
import api from '@/lib/axios'
import { toast } from 'sonner'
import { ReactPDFGenerator } from '@/lib/utils/react-pdf-generator.jsx'
import { usePreferences } from '@/lib/contexts/preferences-context'

const strToDate = (s: string) => s ? new Date(s + "T12:00:00") : undefined
const dateToStr = (d: Date | undefined) => {
  if (!d) return ""
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

interface PartItem {
  name: string
  qty: number
  unitPrice: number
}

interface InvoiceLineItem {
  description: string
  quantity: number
  unitPrice: number
  totalPrice: number
}

interface TaxConfig {
  taxRateDefault?: number
  taxType?: string
}

interface Props {
  open: boolean
  onClose: () => void
  onSuccess: (inv?: { id: string; invoiceNumber: string }) => void
  contract: any
  type: 'parts' | 'contract'
  visitNo?: number
  visitLabel?: string
  existingInvoiceId?: string
  existingInvoiceNumber?: string
}

function parseParts(raw: any): PartItem[] {
  if (!raw) return []
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (Array.isArray(parsed)) return parsed.map((p: any) => ({
      name: p.name || '',
      qty: Number(p.qty) || 1,
      unitPrice: Number(p.unitPrice ?? p.price) || 0,
    }))
  } catch {}
  return []
}

function genInvoiceNumber(prefix: string) {
  return `${prefix}-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`
}

function getCurrencySymbol(currency: string): string {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency, minimumFractionDigits: 0 })
      .formatToParts(0).find(p => p.type === 'currency')?.value || currency
  } catch { return currency }
}

function fmtAmount(n: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)
  } catch {
    return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  }
}

function getVisits(contract: any): any[] {
  const pc = contract.paidConfig as any
  return Array.isArray(pc?.scheduledVisits) ? pc.scheduledVisits : []
}

export function MaintenanceInvoiceDialog({ open, onClose, onSuccess, contract, type, visitNo, visitLabel, existingInvoiceId: existingIdProp, existingInvoiceNumber: existingNumberProp }: Props) {
  const { getDatePlaceholder } = usePreferences()
  const pc = contract.paidConfig as any

  // Currency from paidConfig.invoiceCurrency (set when contract was linked to an invoice), fallback INR
  const currency: string = (pc?.invoiceCurrency as string) || 'INR'
  const currencySymbol = getCurrencySymbol(currency)

  const contractCost = pc?.cost != null ? Number(pc.cost) : 0

  const targetVisit = visitNo != null ? getVisits(contract).find((v: any) => v.visitNo === visitNo) : undefined

  const buildMachineItems = (): InvoiceLineItem[] => [{
    description: `${contract.machineName}${contract.machineType ? ` (${contract.machineType})` : ''} — ${contract.machineNo}`,
    quantity: 1,
    unitPrice: 0,
    totalPrice: 0,
  }]

  const buildAllVisitParts = (): InvoiceLineItem[] => {
    const allParts: InvoiceLineItem[] = []
    getVisits(contract).forEach((v: any) => {
      const label = `S${v.visitNo}`
      const parts = parseParts(v.parts ?? v.partsReplaced ?? v.serviceEntryParts)
      parts.filter(p => p.unitPrice > 0).forEach(p => {
        allParts.push({
          description: `[${label}] ${p.name}`,
          quantity: Number(p.qty) || 1,
          unitPrice: Number(p.unitPrice) || 0,
          totalPrice: (Number(p.qty) || 1) * (Number(p.unitPrice) || 0),
        })
      })
    })
    return allParts
  }

  const buildVisitParts = (): InvoiceLineItem[] => {
    if (!targetVisit) return [{ description: '', quantity: 1, unitPrice: 0, totalPrice: 0 }]
    const parts = parseParts(targetVisit.parts ?? targetVisit.partsReplaced ?? targetVisit.serviceEntryParts).filter(p => p.unitPrice > 0)
    if (parts.length > 0) {
      return parts.map(p => ({
        description: p.name,
        quantity: Number(p.qty) || 1,
        unitPrice: Number(p.unitPrice) || 0,
        totalPrice: (Number(p.qty) || 1) * (Number(p.unitPrice) || 0),
      }))
    }
    return [{ description: '', quantity: 1, unitPrice: 0, totalPrice: 0 }]
  }

  const today = new Date()
  const due = new Date(today); due.setDate(due.getDate() + 30)

  const [invoiceNumber, setInvoiceNumber] = useState('')
  const [invoiceDate, setInvoiceDate] = useState(dateToStr(today))
  const [dueDate, setDueDate] = useState(dateToStr(due))
  const [name, setName] = useState(contract.clientName || '')
  const [email, setEmail] = useState(contract.clientEmail || contract.client?.email || '')
  const [phone, setPhone] = useState(contract.clientPhone || contract.client?.phone || '')
  const [address, setAddress] = useState(contract.location || contract.client?.address || '')
  const [notes, setNotes] = useState('')
  const [items, setItems] = useState<InvoiceLineItem[]>(() => type === 'contract' ? buildMachineItems() : buildVisitParts())
  const [partItems, setPartItems] = useState<InvoiceLineItem[]>(() => type === 'contract' ? buildAllVisitParts() : [])
  const [loading, setLoading] = useState(false)
  const [taxConfig, setTaxConfig] = useState<TaxConfig | null>(null)
  const [existingInvoiceId, setExistingInvoiceId] = useState<string | null>(null)
  const [checkingExisting, setCheckingExisting] = useState(false)

  useEffect(() => {
    if (!open) return
    const t = new Date()
    const d = new Date(t); d.setDate(d.getDate() + 30)
    setInvoiceNumber('')
    setInvoiceDate(dateToStr(t))
    setDueDate(dateToStr(d))
    setName(contract.clientName || '')
    setEmail(contract.clientEmail || contract.client?.email || '')
    setPhone(contract.clientPhone || contract.client?.phone || '')
    setAddress(contract.location || contract.client?.address || '')
    setNotes('')
    setItems(type === 'contract' ? buildMachineItems() : buildVisitParts())
    setPartItems(type === 'contract' ? buildAllVisitParts() : [])
    setLoading(false)
    setExistingInvoiceId(null)

    // If the page already knows the existing invoice (from billing API response), use it directly
    if (existingIdProp && existingNumberProp) {
      setExistingInvoiceId(existingIdProp)
      setInvoiceNumber(existingNumberProp)
      setCheckingExisting(false)
      return
    }

    // Otherwise query the API (covers newly created invoices within the same session)
    const prefix = type === 'contract' ? 'MNT-CNT-' : `MNT-${visitLabel || 'SVC'}-`
    const newNumberFallback = genInvoiceNumber(type === 'contract' ? 'MNT-CNT' : `MNT-${visitLabel || 'SVC'}`)
    setCheckingExisting(true)
    api.get('/api/invoices', {
      params: { machineContractId: contract.id, invoiceType: 'SERVICE', limit: 100 },
      suppressErrorToast: true,
    } as any)
      .then(r => {
        if (r.data?.success) {
          const invoices: any[] = r.data.data?.items || r.data.data?.invoices || (Array.isArray(r.data.data) ? r.data.data : [])
          const match = invoices.find((inv: any) => inv.invoiceNumber?.startsWith(prefix))
          if (match) {
            setExistingInvoiceId(match.id)
            setInvoiceNumber(match.invoiceNumber)
          } else {
            setInvoiceNumber(newNumberFallback)
          }
        } else {
          setInvoiceNumber(newNumberFallback)
        }
      })
      .catch(() => {
        setInvoiceNumber(newNumberFallback)
      })
      .finally(() => setCheckingExisting(false))
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    api.get('/api/company/tax-config', { suppressErrorToast: true } as any)
      .then(r => { if (r.data?.success) setTaxConfig(r.data.data) })
      .catch(() => {})
  }, [])

  const serviceCostNum = type === 'contract' ? contractCost : 0
  const partItemsTotal = partItems.reduce((s, i) => s + i.totalPrice, 0)
  const subtotal = type === 'contract'
    ? serviceCostNum + partItemsTotal
    : items.reduce((s, i) => s + i.totalPrice, 0)
  const taxRate = taxConfig?.taxRateDefault ? Number(taxConfig.taxRateDefault) : 0
  const taxAmount = subtotal * taxRate / 100
  const grandTotal = subtotal + taxAmount

  const handleDownloadExisting = async () => {
    if (!existingInvoiceId) return
    setLoading(true)
    try {
      const full = await api.get(`/api/invoices/${existingInvoiceId}`)
      if (full.data.success) {
        const inv = full.data.data
        await ReactPDFGenerator.downloadInvoicePDFBackend({
          ...inv,
          receivedAmount: 0,
          company: {
            name:    inv.company?.name    || '',
            email:   inv.company?.email   || '',
            phone:   inv.company?.phone   || '',
            address: inv.company?.address || '',
            logo:    inv.company?.logoUrl || '',
            logoUrl: inv.company?.logoUrl || '',
            currency,
          },
        })
        toast.success('PDF downloaded')
      }
    } catch {
      toast.error('Failed to download PDF')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async () => {
    if (!invoiceDate || !dueDate) {
      toast.error('Invoice date and due date are required')
      return
    }
    if (type === 'parts' && items.some(i => !i.description.trim() || i.unitPrice <= 0)) {
      toast.error('All items must have a description and unit price > 0')
      return
    }
    try {
      setLoading(true)
      const payload = {
        invoiceType: 'SERVICE',
        machineContractId: contract.id,
        invoiceNumber,
        invoiceDate: new Date(invoiceDate + 'T12:00:00').toISOString(),
        dueDate: new Date(dueDate + 'T12:00:00').toISOString(),
        status: 'draft',
        currency,
        clientName: name.trim(),
        clientEmail: email.trim() || undefined,
        clientPhone: phone || '+910000000000',
        clientAddress: address || 'N/A',
        notes: notes || undefined,
        taxRate: taxRate || undefined,
        taxAmount: taxAmount || undefined,
        items: type === 'contract'
          ? [
              ...items.map(i => ({ description: i.description, quantity: i.quantity, unitPrice: 0, totalPrice: 0, receivedAmount: 0 })),
              ...(serviceCostNum > 0 ? [{ description: `Service Charges — ${contract.machineNo}`, quantity: 1, unitPrice: serviceCostNum, totalPrice: serviceCostNum, receivedAmount: 0 }] : []),
              ...partItems.filter(i => i.totalPrice > 0).map(i => ({ description: i.description, quantity: i.quantity, unitPrice: i.unitPrice, totalPrice: i.totalPrice, receivedAmount: 0 })),
            ]
          : items.map(i => ({ description: i.description, quantity: i.quantity, unitPrice: i.unitPrice, totalPrice: i.totalPrice, receivedAmount: 0 })),
        receivedAmount: 0,
      }

      const res = await api.post('/api/invoices', payload)
      if (res.data.success) {
        const wasExisting = res.data.message === 'Invoice already exists'
        toast.success(wasExisting ? 'Invoice already exists — downloading PDF...' : 'Invoice created — downloading PDF...')
        const savedInv = res.data.data
        onSuccess(savedInv?.id ? { id: savedInv.id, invoiceNumber: savedInv.invoiceNumber } : undefined)
        onClose()
        try {
          const invoiceId = res.data.data?.id
          if (invoiceId) {
            const full = await api.get(`/api/invoices/${invoiceId}`)
            if (full.data.success) {
              const inv = full.data.data
              await ReactPDFGenerator.downloadInvoicePDFBackend({
                ...inv,
                receivedAmount: 0,
                company: {
                  name:    inv.company?.name    || '',
                  email:   inv.company?.email   || '',
                  phone:   inv.company?.phone   || '',
                  address: inv.company?.address || '',
                  logo:    inv.company?.logoUrl || '',
                  logoUrl: inv.company?.logoUrl || '',
                  currency,
                },
              })
            }
          }
        } catch {
          toast.error('Invoice created but PDF download failed')
        }
      } else {
        toast.error(res.data.error || 'Failed to create invoice')
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to create invoice')
    } finally {
      setLoading(false)
    }
  }

  const title = type === 'contract'
    ? `Contract Invoice — ${contract.machineNo}`
    : `Parts Invoice — ${contract.machineNo} ${visitLabel || ''}`

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose() }}>
      {/* flex column so header+footer are sticky and only the body scrolls */}
      <DialogContent
        className="max-w-2xl flex flex-col max-h-[90vh] p-0 gap-0"
        onInteractOutside={e => e.preventDefault()}
      >
        {/* ── Static Header ── */}
        <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
          <DialogTitle className="flex items-center gap-2">
            {title}
            <Badge variant="outline" className="text-xs font-normal">
              {type === 'contract' ? 'Service Contract' : `${visitLabel || 'Service'} Parts`}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        {/* ── Scrollable Body ── */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {/* Invoice Meta */}
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label>Invoice Number</Label>
              <div className="relative flex items-center">
                <Input
                  value={checkingExisting ? '' : invoiceNumber}
                  disabled
                  placeholder={checkingExisting ? 'Checking...' : ''}
                  className="disabled:opacity-70 disabled:cursor-not-allowed pr-8"
                />
                {checkingExisting && (
                  <Loader2 className="absolute right-2.5 h-4 w-4 animate-spin text-muted-foreground pointer-events-none" />
                )}
              </div>
            </div>
            <div className="space-y-1">
              <Label>Invoice Date <span className="text-red-500">*</span></Label>
              <DatePicker value={strToDate(invoiceDate)} onChange={d => setInvoiceDate(dateToStr(d))} />
            </div>
            <div className="space-y-1">
              <Label>Due Date <span className="text-red-500">*</span></Label>
              <DatePicker value={strToDate(dueDate)} onChange={d => setDueDate(dateToStr(d))} />
            </div>
          </div>

          {/* Client Info */}
          <div className="bg-muted/40 rounded-lg p-3 space-y-3">
            <p className="text-sm font-medium">Client Details</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Name</Label>
                <Input value={name} disabled className="disabled:opacity-70 disabled:cursor-not-allowed" />
              </div>
              <div className="space-y-1">
                <Label>Email</Label>
                <Input
                  value={email}
                  disabled
                  placeholder="—"
                  className="disabled:opacity-70 disabled:cursor-not-allowed"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Phone</Label>
                <Input
                  value={phone}
                  disabled
                  placeholder="—"
                  className="disabled:opacity-70 disabled:cursor-not-allowed"
                />
              </div>
              <div className="space-y-1">
                <Label>Location</Label>
                <Input
                  value={address}
                  disabled
                  placeholder="—"
                  className="disabled:opacity-70 disabled:cursor-not-allowed"
                />
              </div>
            </div>
          </div>

          {type === 'contract' ? (
            <div className="space-y-3">
              {/* 1. Machine */}
              <div className="space-y-1.5">
                <p className="text-sm font-medium">Machine / Equipment</p>
                <div className="border rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50">
                      <tr><th className="text-left px-3 py-2 font-medium">Item</th></tr>
                    </thead>
                    <tbody>
                      {items.map((item, idx) => (
                        <tr key={idx} className="border-t">
                          <td className="px-3 py-2 text-sm">{item.description}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 2. Service Cost — read-only, pulled from paidConfig.cost */}
              <div className="space-y-1.5">
                <p className="text-sm font-medium">Service Cost ({currencySymbol})</p>
                <div className="flex items-center gap-3 border rounded-lg px-3 py-2.5 bg-muted/20">
                  <span className="text-sm flex-1 text-muted-foreground">Service Charges — {contract.machineNo}</span>
                  <span className="text-sm font-semibold tabular-nums">{fmtAmount(serviceCostNum, currency)}</span>
                </div>
              </div>

              {/* 3. Parts from all visits */}
              {partItems.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-sm font-medium">Part Replacements (from service visits)</p>
                  <div className="border rounded-lg overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="text-left px-3 py-2 font-medium">Part</th>
                          <th className="text-center px-3 py-2 font-medium w-16">Qty</th>
                          <th className="text-right px-3 py-2 font-medium w-32">Unit Price ({currencySymbol})</th>
                          <th className="text-right px-3 py-2 font-medium w-28">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {partItems.map((item, idx) => (
                          <tr key={idx} className="border-t">
                            <td className="px-3 py-2 text-sm">{item.description}</td>
                            <td className="px-3 py-2 text-sm text-center">{item.quantity}</td>
                            <td className="px-3 py-2 text-sm text-right">{fmtAmount(item.unitPrice, currency)}</td>
                            <td className="px-3 py-2 text-sm text-right font-medium whitespace-nowrap">{fmtAmount(item.totalPrice, currency)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Totals */}
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <tbody>
                    <tr className="border-b">
                      <td className="px-3 py-2 text-right text-muted-foreground">Service Cost</td>
                      <td className="px-3 py-2 text-right font-medium w-32 whitespace-nowrap">{fmtAmount(serviceCostNum, currency)}</td>
                    </tr>
                    {partItemsTotal > 0 && (
                      <tr className="border-b">
                        <td className="px-3 py-2 text-right text-muted-foreground">Parts Total</td>
                        <td className="px-3 py-2 text-right font-medium whitespace-nowrap">{fmtAmount(partItemsTotal, currency)}</td>
                      </tr>
                    )}
                    <tr className="border-b">
                      <td className="px-3 py-2 text-right">Subtotal</td>
                      <td className="px-3 py-2 text-right font-semibold whitespace-nowrap">{fmtAmount(subtotal, currency)}</td>
                    </tr>
                    {taxRate > 0 && (
                      <tr className="border-b">
                        <td className="px-3 py-2 text-right text-teal-700">{taxConfig?.taxType || 'Tax'} ({taxRate}%)</td>
                        <td className="px-3 py-2 text-right text-teal-700 whitespace-nowrap">{fmtAmount(taxAmount, currency)}</td>
                      </tr>
                    )}
                    <tr className="bg-muted/30">
                      <td className="px-3 py-2 text-right font-bold">Grand Total</td>
                      <td className="px-3 py-2 text-right font-bold whitespace-nowrap">{fmtAmount(grandTotal, currency)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              {taxRate > 0 && (
                <p className="text-xs text-teal-700 bg-teal-50 border border-teal-200 rounded px-2 py-1">
                  {taxConfig?.taxType || 'Tax'} {taxRate}% will be included as per company settings.
                </p>
              )}
            </div>
          ) : (
            /* PARTS INVOICE */
            <div className="space-y-2">
              <p className="text-sm font-medium">Items ({currencySymbol})</p>
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="text-left px-3 py-2 font-medium">Description</th>
                      <th className="text-center px-3 py-2 font-medium w-16">Qty</th>
                      <th className="text-right px-3 py-2 font-medium w-32">Unit Price ({currencySymbol})</th>
                      <th className="text-right px-3 py-2 font-medium w-32">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, idx) => (
                      <tr key={idx} className="border-t">
                        <td className="px-3 py-2 text-sm">{item.description}</td>
                        <td className="px-3 py-2 text-sm text-center">{item.quantity}</td>
                        <td className="px-3 py-2 text-sm text-right">{fmtAmount(item.unitPrice, currency)}</td>
                        <td className="px-3 py-2 text-sm text-right font-medium whitespace-nowrap">{fmtAmount(item.totalPrice, currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-muted/30 border-t">
                    <tr>
                      <td colSpan={3} className="px-3 py-2 text-right text-sm">Subtotal</td>
                      <td className="px-3 py-2 text-right font-semibold whitespace-nowrap">{fmtAmount(subtotal, currency)}</td>
                    </tr>
                    {taxRate > 0 && (
                      <tr className="border-t">
                        <td colSpan={3} className="px-3 py-2 text-right text-sm text-teal-700">{taxConfig?.taxType || 'Tax'} ({taxRate}%)</td>
                        <td className="px-3 py-2 text-right text-sm text-teal-700 whitespace-nowrap">{fmtAmount(taxAmount, currency)}</td>
                      </tr>
                    )}
                    <tr className="border-t">
                      <td colSpan={3} className="px-3 py-2 text-right font-bold">Grand Total</td>
                      <td className="px-3 py-2 text-right font-bold whitespace-nowrap">{fmtAmount(grandTotal, currency)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              {taxRate > 0 && (
                <p className="text-xs text-teal-700 bg-teal-50 border border-teal-200 rounded px-2 py-1">
                  {taxConfig?.taxType || 'Tax'} {taxRate}% will be included as per company settings.
                </p>
              )}
            </div>
          )}

          {/* Notes */}
          <div className="space-y-1">
            <Label>Notes</Label>
            <Textarea rows={2} placeholder="Optional notes for this invoice" value={notes} onChange={e => setNotes(e.target.value)} />
          </div>
        </div>

        {/* ── Static Footer ── */}
        <DialogFooter className="px-6 py-4 border-t shrink-0">
          <Button variant="outline" onClick={onClose} disabled={loading || checkingExisting}>Cancel</Button>
          {existingInvoiceId ? (
            <Button onClick={handleDownloadExisting} disabled={loading || checkingExisting}>
              {loading
                ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Downloading...</>
                : <><Download className="h-4 w-4 mr-2" /> Download PDF</>}
            </Button>
          ) : (
            <Button onClick={handleSubmit} disabled={loading || checkingExisting}>
              {loading || checkingExisting
                ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> {checkingExisting ? 'Checking...' : 'Creating...'}</>
                : <><Download className="h-4 w-4 mr-2" /> Create & Download PDF</>}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
