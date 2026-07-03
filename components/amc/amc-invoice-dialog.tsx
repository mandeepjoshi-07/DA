'use client'

import React, { useState, useEffect } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DatePicker } from '@/components/ui/date-picker'

const strToDate = (s: string) => s ? new Date(s + "T12:00:00") : undefined
const dateToStr = (d: Date | undefined) => d ? d.toISOString().split("T")[0] : ""
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Loader2, Download } from 'lucide-react'
import api from '@/lib/axios'
import { toast } from 'sonner'
import { ReactPDFGenerator } from '@/lib/utils/react-pdf-generator.jsx'
import { usePreferences } from '@/lib/contexts/preferences-context'

interface AmcRecord {
  id: string
  contractNo: string
  amount: number | null
  currency?: string | null
  amcType: string | null
  startDate: string
  endDate: string
  contactPerson: string | null
  contactPhone: string | null
  contactEmail: string | null
  q1Parts?: string | null
  q2Parts?: string | null
  q3Parts?: string | null
  q4Parts?: string | null
  client: { id: string; name: string; phone: string | null; email?: string | null; address?: string | null } | null
  machines?: Array<{ inventoryItemId: string; serialNumber?: string | null; inventoryItem?: { name: string; brand?: string | null; model?: string | null } }> | null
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
  onSuccess: () => void
  amc: AmcRecord
  type: 'parts' | 'contract'
  quarter?: 'q1' | 'q2' | 'q3' | 'q4'
}

const Q_LABEL: Record<string, string> = { q1: 'Q1', q2: 'Q2', q3: 'Q3', q4: 'Q4' }

function parseParts(raw: string | null | undefined): PartItem[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) return parsed.map((p: any) => ({
      name: p.name,
      qty: Number(p.qty) || 1,
      unitPrice: Number(p.unitPrice ?? p.price) || 0,
    }))
  } catch {}
  return []
}

function genInvoiceNumber(prefix: string) {
  return `${prefix}-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`
}

function getCurrencySymbol(currency: string | null | undefined): string {
  const c = currency || 'INR'
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency: c, minimumFractionDigits: 0 })
      .formatToParts(0).find(p => p.type === 'currency')?.value || c
  } catch { return c }
}

function fmtAmount(n: number, currency: string | null | undefined): string {
  const c = currency || 'INR'
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: c, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)
  } catch {
    return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  }
}

export function AmcInvoiceDialog({ open, onClose, onSuccess, amc, type, quarter }: Props) {
  const { getDatePlaceholder } = usePreferences()
  const currency = amc.currency || 'INR'
  const isINR = currency === 'INR'
  const currencySymbol = getCurrencySymbol(currency)

  const defaultClientName = (amc.client?.name || amc.contactPerson || '').replace(/[^A-Za-z\s]/g, ' ').replace(/\s+/g, ' ').trim()
  const defaultClientEmail = amc.client?.email || amc.contactEmail || ''
  const rawPhone = amc.client?.phone || amc.contactPhone || ''

  // For contract invoice: machine items (no price) + service cost line
  const buildContractMachineItems = (): InvoiceLineItem[] => {
    const machines = amc.machines || []
    if (machines.length > 0) {
      return machines.map(m => {
        const name = m.inventoryItem?.name || 'AC System'
        const brand = m.inventoryItem?.brand
        const model = m.inventoryItem?.model
        const desc = [name, brand, model].filter(Boolean).join(' — ')
        return { description: desc, quantity: 1, unitPrice: 0, totalPrice: 0 }
      })
    }
    return [{ description: `AMC Contract — ${amc.contractNo} (${amc.amcType || 'Annual'})`, quantity: 1, unitPrice: 0, totalPrice: 0 }]
  }

  // All parts across all quarters (for contract invoice bottom section)
  const buildAllQuarterParts = (): InvoiceLineItem[] => {
    const allParts: InvoiceLineItem[] = []
    for (const q of ['q1', 'q2', 'q3', 'q4'] as const) {
      const parts = parseParts((amc as any)[`${q}Parts`])
      parts.forEach(p => {
        allParts.push({
          description: `[${q.toUpperCase()}] ${p.name}`,
          quantity: Number(p.qty) || 1,
          unitPrice: Number(p.unitPrice) || 0,
          totalPrice: (Number(p.qty) || 1) * (Number(p.unitPrice) || 0),
        })
      })
    }
    return allParts
  }

  const buildItems = (): InvoiceLineItem[] => {
    if (type === 'contract') return buildContractMachineItems()
    if (quarter) {
      const parts = parseParts((amc as any)[`${quarter}Parts`])
      if (parts.length > 0) {
        return parts.map(p => ({
          description: p.name,
          quantity: Number(p.qty) || 1,
          unitPrice: Number(p.unitPrice) || 0,
          totalPrice: (Number(p.qty) || 1) * (Number(p.unitPrice) || 0),
        }))
      }
    }
    return [{ description: '', quantity: 1, unitPrice: 0, totalPrice: 0 }]
  }

  const today = new Date()
  const due = new Date(today); due.setDate(due.getDate() + 30)
  const toDateInput = (d: Date) => d.toISOString().split('T')[0]

  const [invoiceNumber, setInvoiceNumber] = useState('')
  const [invoiceDate, setInvoiceDate] = useState(toDateInput(today))
  const [dueDate, setDueDate] = useState(toDateInput(due))

  const [name, setName] = useState(defaultClientName)
  const [email, setEmail] = useState(defaultClientEmail)
  const [phone, setPhone] = useState(rawPhone.startsWith('+') ? rawPhone : rawPhone ? `+91${rawPhone.replace(/\D/g, '').slice(-10)}` : '')
  const [address, setAddress] = useState(amc.client?.address || '')
  const [notes, setNotes] = useState('')
  const [items, setItems] = useState<InvoiceLineItem[]>(buildItems)
  const [serviceCost, setServiceCost] = useState<string>(amc.amount != null ? String(amc.amount) : '')
  const [partItems, setPartItems] = useState<InvoiceLineItem[]>(() => type === 'contract' ? buildAllQuarterParts() : [])
  const [loading, setLoading] = useState(false)
  const [taxConfig, setTaxConfig] = useState<TaxConfig | null>(null)
  const [existingInvoiceId, setExistingInvoiceId] = useState<string | null>(null)
  const [checkingExisting, setCheckingExisting] = useState(false)

  // Reset all state every time the dialog opens + check for existing invoice
  useEffect(() => {
    if (!open) return
    const t = new Date()
    const d = new Date(t); d.setDate(d.getDate() + 30)
    setInvoiceNumber('') // blank until check completes
    setInvoiceDate(t.toISOString().split('T')[0])
    setDueDate(d.toISOString().split('T')[0])
    setName(defaultClientName)
    setEmail(defaultClientEmail)
    setPhone(rawPhone.startsWith('+') ? rawPhone : rawPhone ? `+91${rawPhone.replace(/\D/g, '').slice(-10)}` : '')
    setAddress(amc.client?.address || '')
    setNotes('')
    setItems(buildItems())
    setServiceCost(amc.amount != null ? String(amc.amount) : '')
    setPartItems(type === 'contract' ? buildAllQuarterParts() : [])
    setLoading(false)
    setExistingInvoiceId(null)

    // Check if invoice already exists for this AMC
    const amcPrefix = type === 'contract' ? 'AMC-CNT-' : `AMC-${(quarter || '').toUpperCase()}-`
    const amcNewNumberFallback = genInvoiceNumber(type === 'contract' ? 'AMC-CNT' : `AMC-${(quarter || 'SVC').toUpperCase()}`)
    setCheckingExisting(true)
    api.get(`/api/invoices`, { params: { amcId: amc.id, invoiceType: 'SERVICE', limit: 100 }, suppressErrorToast: true } as any)
      .then(r => {
        if (r.data?.success) {
          const invoices: any[] = r.data.data?.items || r.data.data?.invoices || (Array.isArray(r.data.data) ? r.data.data : [])
          const match = invoices.find((inv: any) => inv.invoiceNumber?.startsWith(amcPrefix))
          if (match) {
            setExistingInvoiceId(match.id)
            setInvoiceNumber(match.invoiceNumber)
          } else {
            setInvoiceNumber(amcNewNumberFallback)
          }
        } else {
          setInvoiceNumber(amcNewNumberFallback)
        }
      })
      .catch(() => {
        setInvoiceNumber(amcNewNumberFallback)
      })
      .finally(() => setCheckingExisting(false))
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isINR) return
    api.get('/api/company/tax-config', { suppressErrorToast: true } as any)
      .then(r => { if (r.data?.success) setTaxConfig(r.data.data) })
      .catch(() => {})
  }, [isINR])

  const updateItem = (idx: number, field: keyof InvoiceLineItem, value: string | number) => {
    setItems(prev => prev.map((item, i) => {
      if (i !== idx) return item
      const updated = { ...item, [field]: value }
      if (field === 'quantity' || field === 'unitPrice') {
        updated.totalPrice = Number(updated.quantity) * Number(updated.unitPrice)
      }
      return updated
    }))
  }

  const addItem = () => {
    setItems(prev => [...prev, { description: '', quantity: 1, unitPrice: 0, totalPrice: 0 }])
  }

  const removeItem = (idx: number) => {
    if (items.length === 1) return
    setItems(prev => prev.filter((_, i) => i !== idx))
  }

  const serviceCostNum = type === 'contract' ? (Number(serviceCost) || 0) : 0
  const partItemsTotal = partItems.reduce((s, i) => s + i.totalPrice, 0)
  const subtotal = type === 'contract'
    ? serviceCostNum + partItemsTotal
    : items.reduce((s, i) => s + i.totalPrice, 0)
  const taxRate = isINR && taxConfig?.taxRateDefault ? Number(taxConfig.taxRateDefault) : 0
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
        amcId: amc.id,
        invoiceNumber,
        invoiceDate: new Date(invoiceDate).toISOString(),
        dueDate: new Date(dueDate).toISOString(),
        status: 'draft',
        currency,
        clientName: name.trim(),
        clientEmail: email.trim() || undefined,
        clientPhone: phone,
        clientAddress: address,
        notes: notes || undefined,
        taxRate: taxRate || undefined,
        taxAmount: taxAmount || undefined,
        items: type === 'contract'
          ? [
              ...items.map(i => ({ description: i.description, quantity: i.quantity, unitPrice: 0, totalPrice: 0, receivedAmount: 0 })),
              ...(serviceCostNum > 0 ? [{ description: `Service Cost — ${amc.contractNo}`, quantity: 1, unitPrice: serviceCostNum, totalPrice: serviceCostNum, receivedAmount: 0 }] : []),
              ...partItems.filter(i => i.totalPrice > 0).map(i => ({ description: i.description, quantity: i.quantity, unitPrice: i.unitPrice, totalPrice: i.totalPrice, receivedAmount: 0 })),
            ]
          : items.map(i => ({ description: i.description, quantity: i.quantity, unitPrice: i.unitPrice, totalPrice: i.totalPrice, receivedAmount: 0 })),
        receivedAmount: 0,
      }

      const res = await api.post('/api/invoices', payload)
      if (res.data.success) {
        toast.success('Invoice created — downloading PDF...')
        onSuccess()
        onClose()

        // Fetch full invoice with company data then download PDF
        try {
          const invoiceId = res.data.data?.id
          if (invoiceId) {
            const full = await api.get(`/api/invoices/${invoiceId}`)
            if (full.data.success) {
              const inv = full.data.data
              const invoiceWithCompany = {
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
              }
              await ReactPDFGenerator.downloadInvoicePDFBackend(invoiceWithCompany)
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
    ? `Contract Invoice — ${amc.contractNo}`
    : `Parts Invoice — ${amc.contractNo} ${quarter ? Q_LABEL[quarter] : ''}`

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose() }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {title}
            <Badge variant="outline" className="text-xs font-normal">
              {type === 'contract' ? 'AMC Contract' : `${quarter ? Q_LABEL[quarter] : 'Service'} Parts`}
            </Badge>
            {!isINR && (
              <Badge variant="secondary" className="text-xs font-normal">{currency}</Badge>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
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
              <Label>Invoice Date<span className="text-red-500">*</span></Label>
              <DatePicker
                value={strToDate(invoiceDate)}
                onChange={(d) => setInvoiceDate(dateToStr(d))}
              />
            </div>
            <div className="space-y-1">
              <Label>Due Date<span className="text-red-500">*</span></Label>
              <DatePicker
                value={strToDate(dueDate)}
                onChange={(d) => setDueDate(dateToStr(d))}
              />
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
                <Input value={email} disabled className="disabled:opacity-70 disabled:cursor-not-allowed" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Phone</Label>
                <Input value={phone} disabled className="disabled:opacity-70 disabled:cursor-not-allowed" />
              </div>
              <div className="space-y-1">
                <Label>Address</Label>
                <Input value={address} disabled className="disabled:opacity-70 disabled:cursor-not-allowed" />
              </div>
            </div>
          </div>

          {type === 'contract' ? (
            /* ── CONTRACT INVOICE layout ── */
            <div className="space-y-3">
              {/* 1. AC Items (machines) — read-only, no price */}
              <div className="space-y-1.5">
                <p className="text-sm font-medium">Installed Items</p>
                <div className="border rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="text-left px-3 py-2 font-medium">Item</th>
                      </tr>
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

              {/* 2. Service Cost */}
              <div className="space-y-1.5">
                <p className="text-sm font-medium">Service Cost {!isINR && <span className="text-xs text-muted-foreground font-normal">({currency})</span>}</p>
                <div className="flex items-center gap-3 border rounded-lg px-3 py-2.5">
                  <span className="text-sm flex-1">AMC Service — {amc.contractNo} ({amc.amcType || 'Annual'})</span>
                  <div className="relative w-36">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">{currencySymbol}</span>
                    <Input
                      type="number" min={0} step={0.01}
                      value={serviceCost}
                      disabled
                      className="pl-7 h-8 text-sm text-right disabled:opacity-70 disabled:cursor-not-allowed"
                      placeholder="0"
                    />
                  </div>
                </div>
              </div>

              {/* 3. Part Replacement Items (from mark-as-done) */}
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
                    {isINR && taxRate > 0 && (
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
              {isINR && taxRate > 0 && (
                <p className="text-xs text-teal-700 bg-teal-50 border border-teal-200 rounded px-2 py-1">
                  {taxConfig?.taxType || 'Tax'} {taxRate}% will be included as per company settings.
                </p>
              )}
            </div>
          ) : (
            /* ── PARTS INVOICE layout ── */
            <div className="space-y-2">
              <p className="text-sm font-medium">
                Items
                {!isINR && <span className="ml-2 text-xs text-muted-foreground font-normal">({currency})</span>}
              </p>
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
                    {isINR && taxRate > 0 && (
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
              {isINR && taxRate > 0 && (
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

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={loading || checkingExisting}>Cancel</Button>
          {existingInvoiceId ? (
            <Button onClick={handleDownloadExisting} disabled={loading || checkingExisting}>
              {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Downloading...</> : <><Download className="h-4 w-4 mr-2" /> Download PDF</>}
            </Button>
          ) : (
            <Button
              onClick={handleSubmit}
              disabled={loading || checkingExisting}
            >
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
