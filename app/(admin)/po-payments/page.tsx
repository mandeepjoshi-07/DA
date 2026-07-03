"use client"

import React, { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { toast } from "sonner"
import {
  Search, Plus, MoreHorizontal, Trash2, Eye, Loader2, CreditCard,
  CalendarClock, CheckCircle2, Clock, AlertCircle, Filter,
} from "lucide-react"
import api from "@/lib/axios"
import { format, isPast, isToday } from "date-fns"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { ScrollableTable } from "@/components/ui/scrollable-table"
import { DatePicker } from "@/components/ui/date-picker"

interface PoPaymentEntry {
  id: string
  amount: number
  paymentDate: string
  paymentMethod: string
  referenceNo: string | null
  notes: string | null
  createdAt: string
}

interface PoRecord {
  id: string
  orderNumber: string
  orderDate: string
  status: string
  totalAmount: number
  currency: string
  supplier: { id: string; name: string; paymentTerms: string | null }
  paymentTerms: string | null
  expectedPaymentDate: string | null
  totalPaid: number
  balance: number
  paymentStatus: "paid" | "partial" | "pending"
  payments: PoPaymentEntry[]
}

const PAYMENT_METHODS = [
  "Cash", "Bank Transfer", "NEFT", "RTGS", "IMPS", "UPI", "Cheque", "DD", "Other",
]

const statusConfig = {
  paid:    { label: "Paid",    color: "bg-green-100 text-green-700 border-green-200 dark:bg-green-500/15 dark:text-green-400 dark:border-green-500/30",  icon: CheckCircle2 },
  partial: { label: "Partial", color: "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/30",  icon: Clock },
  pending: { label: "Pending", color: "bg-red-100 text-red-700 border-red-200 dark:bg-red-500/15 dark:text-red-400 dark:border-red-500/30",              icon: AlertCircle },
}

export default function PoPaymentsPage() {
  const { formatDate } = usePreferences()
  const [records, setRecords] = useState<PoRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({
    totalCount: 0, totalPages: 0, hasNext: false, hasPrev: false,
  })
  const LIMIT = 20

  // Add payment modal
  const [addOpen, setAddOpen] = useState(false)
  const [selectedPo, setSelectedPo] = useState<PoRecord | null>(null)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    amount: "",
    paymentDate: format(new Date(), "yyyy-MM-dd"),
    paymentMethod: "Bank Transfer",
    referenceNo: "",
    notes: "",
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  // History modal
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyPo, setHistoryPo] = useState<PoRecord | null>(null)

  // Delete payment
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const fetchRecords = useCallback(async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        search,
        status: statusFilter,
        page: String(page),
        limit: String(LIMIT),
      })
      const res = await api.get(`/api/po-payments?${params}`)
      if (res.data?.success) {
        setRecords(res.data.data)
        setPagination(res.data.pagination)
      } else {
        toast.error(res.data?.error || "Failed to load")
      }
    } catch {
      toast.error("Failed to load PO payments")
    } finally {
      setLoading(false)
    }
  }, [search, statusFilter, page])

  // Reset to page 1 when filters change
  useEffect(() => { setPage(1) }, [search, statusFilter])

  useEffect(() => { fetchRecords() }, [fetchRecords])

  const openAddModal = (po: PoRecord) => {
    setSelectedPo(po)
    setErrors({})
    setForm({
      amount: po.balance > 0 ? String(po.balance.toFixed(2)) : "",
      paymentDate: format(new Date(), "yyyy-MM-dd"),
      paymentMethod: "Bank Transfer",
      referenceNo: "",
      notes: "",
    })
    setAddOpen(true)
  }

  const validateForm = (): boolean => {
    if (!selectedPo) return false
    const errs: Record<string, string> = {}
    const amount = parseFloat(form.amount)

    if (!form.amount || isNaN(amount)) {
      errs.amount = "Amount is required"
    } else if (amount <= 0) {
      errs.amount = "Amount must be greater than 0"
    } else if (amount > selectedPo.balance + 0.01) {
      errs.amount = `Cannot exceed remaining balance of ₹${selectedPo.balance.toFixed(2)}`
    }

    if (!form.paymentDate) {
      errs.paymentDate = "Payment date is required"
    } else if (new Date(form.paymentDate) > new Date()) {
      errs.paymentDate = "Payment date cannot be in the future"
    }

    if (!form.paymentMethod) {
      errs.paymentMethod = "Payment method is required"
    }

    if (form.referenceNo && form.referenceNo.length > 100) {
      errs.referenceNo = "Must be under 100 characters"
    }

    if (form.notes && form.notes.length > 500) {
      errs.notes = "Must be under 500 characters"
    }

    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSave = async () => {
    if (!selectedPo) return
    if (!validateForm()) return

    try {
      setSaving(true)
      const res = await api.post("/api/po-payments", {
        purchaseOrderId: selectedPo.id,
        amount: parseFloat(form.amount),
        paymentDate: form.paymentDate,
        paymentMethod: form.paymentMethod,
        referenceNo: form.referenceNo || undefined,
        notes: form.notes || undefined,
      })
      if (res.data?.success) {
        toast.success("Payment recorded")
        setAddOpen(false)
        fetchRecords()
      } else {
        // Show server-returned field errors inline
        if (res.data?.fieldErrors) {
          setErrors(res.data.fieldErrors)
        }
        toast.error(res.data?.error || "Failed to save")
      }
    } catch (err: any) {
      const fieldErrors = err?.response?.data?.fieldErrors
      if (fieldErrors) setErrors(fieldErrors)
      toast.error(err?.response?.data?.error || "Failed to save payment")
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteId) return
    try {
      setDeleting(true)
      const res = await api.delete(`/api/po-payments/${deleteId}`)
      if (res.data?.success) {
        toast.success("Payment deleted")
        setDeleteId(null)
        fetchRecords()
        // refresh history modal if open
        if (historyPo) {
          setHistoryPo((prev) =>
            prev
              ? { ...prev, payments: prev.payments.filter((p) => p.id !== deleteId) }
              : null
          )
        }
      } else {
        toast.error(res.data?.error || "Failed to delete")
      }
    } catch {
      toast.error("Failed to delete payment")
    } finally {
      setDeleting(false)
    }
  }

  const fmt = (n: number) =>
    new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(n)

  const dueDateBadge = (dateStr: string | null, paymentStatus: string) => {
    if (!dateStr || paymentStatus === "paid") return null
    const date = new Date(dateStr)
    if (isPast(date) && !isToday(date))
      return <span className="text-xs text-red-600 font-medium">Overdue</span>
    if (isToday(date))
      return <span className="text-xs text-amber-600 font-medium">Due today</span>
    return null
  }

  // Summary stats
  const today0 = new Date(); today0.setHours(0, 0, 0, 0)
  const totalDue     = records.reduce((s, r) => s + r.balance, 0)
  const totalPaid    = records.reduce((s, r) => s + r.totalPaid, 0)
  const overdueCount = records.filter(
    (r) =>
      r.paymentStatus !== "paid" &&
      r.expectedPaymentDate !== null &&
      new Date(r.expectedPaymentDate) < today0
  ).length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold">PO Payments</h1>
          <p className="text-muted-foreground">Track payments due on purchase orders</p>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-red-100 dark:bg-red-500/15 p-2"><AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Total Balance Due</p>
                <p className="text-xl font-bold">{fmt(totalDue)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-green-100 dark:bg-green-500/15 p-2"><CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Total Paid</p>
                <p className="text-xl font-bold">{fmt(totalPaid)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card
          className={`cursor-pointer transition-colors ${statusFilter === "overdue" ? "border-red-400 bg-red-50 dark:bg-red-500/10 dark:border-red-500/30" : "hover:border-red-300 dark:hover:border-red-500/50"}`}
          onClick={() => { setStatusFilter(statusFilter === "overdue" ? "all" : "overdue"); setPage(1) }}
        >
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-amber-100 dark:bg-amber-500/15 p-2"><CalendarClock className="h-5 w-5 text-amber-600 dark:text-amber-400" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Overdue POs {statusFilter === "overdue" && <span className="text-red-600 font-medium">(filtered)</span>}</p>
                <p className={`text-xl font-bold ${overdueCount > 0 ? "text-red-600" : ""}`}>{overdueCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Table */}
      <Card>
        <CardHeader>
          <CardTitle>Purchase Orders</CardTitle>
          <CardDescription>Payment status and expected due dates based on supplier payment terms</CardDescription>
        </CardHeader>
        <CardContent>
          {/* Filters */}
          <div className="mb-4 flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by PO number or supplier..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[160px]">
                <Filter className="mr-2 h-4 w-4" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="overdue">Overdue</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="partial">Partial</SelectItem>
                <SelectItem value="paid">Paid</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : records.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">No purchase orders found</div>
          ) : (
            <ScrollableTable>
              <Table className="min-w-[900px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>PO Number</TableHead>
                    <TableHead>Supplier</TableHead>
                    <TableHead>Order Date</TableHead>
                    <TableHead>Payment Terms</TableHead>
                    <TableHead>Expected Payment Date</TableHead>
                    <TableHead>Total Amount</TableHead>
                    <TableHead>Paid</TableHead>
                    <TableHead>Balance</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {records.map((po) => {
                    const cfg = statusConfig[po.paymentStatus]
                    const Icon = cfg.icon
                    const today = new Date(); today.setHours(0, 0, 0, 0)
                    const isOverdue =
                      po.paymentStatus !== "paid" &&
                      po.expectedPaymentDate !== null &&
                      new Date(po.expectedPaymentDate) < today
                    const daysOverdue = isOverdue
                      ? Math.floor((today.getTime() - new Date(po.expectedPaymentDate!).getTime()) / 86400000)
                      : 0
                    return (
                      <TableRow key={po.id}>
                        <TableCell className="font-medium">{po.orderNumber}</TableCell>
                        <TableCell>{po.supplier.name}</TableCell>
                        <TableCell>{formatDate(po.orderDate)}</TableCell>
                        <TableCell>
                          {po.paymentTerms ? (
                            <span className="text-sm">{po.paymentTerms}</span>
                          ) : (
                            <span className="text-muted-foreground text-sm">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {po.expectedPaymentDate ? (
                            <div className="space-y-0.5">
                              <div className="text-sm">{formatDate(po.expectedPaymentDate)}</div>
                              {isOverdue && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-semibold bg-red-100 text-red-700 border border-red-200 dark:bg-red-500/15 dark:text-red-400 dark:border-red-500/30">
                                  <AlertCircle className="h-3 w-3" />
                                  {daysOverdue}d overdue
                                </span>
                              )}
                              {!isOverdue && po.paymentStatus !== "paid" && po.expectedPaymentDate && isToday(new Date(po.expectedPaymentDate)) && (
                                <span className="text-xs text-amber-600 font-medium">Due today</span>
                              )}
                            </div>
                          ) : (
                            <span className="text-muted-foreground text-sm">—</span>
                          )}
                        </TableCell>
                        <TableCell>{fmt(po.totalAmount)}</TableCell>
                        <TableCell className="text-green-700 dark:text-green-400 font-medium">{fmt(po.totalPaid)}</TableCell>
                        <TableCell className={po.balance > 0 ? "text-red-600 dark:text-red-400 font-medium" : "text-muted-foreground"}>
                          {fmt(po.balance)}
                        </TableCell>
                        <TableCell>
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border ${cfg.color}`}>
                            <Icon className="h-3 w-3" />
                            {cfg.label}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onClick={() => {
                                  setHistoryPo(po)
                                  setHistoryOpen(true)
                                }}
                              >
                                <Eye className="mr-2 h-4 w-4" />
                                View Payment History
                              </DropdownMenuItem>
                              {po.paymentStatus !== "paid" && (
                                <DropdownMenuItem onClick={() => openAddModal(po)}>
                                  <Plus className="mr-2 h-4 w-4" />
                                  Add Payment
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </ScrollableTable>
          )}

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Showing {((page - 1) * LIMIT) + 1}–{Math.min(page * LIMIT, pagination.totalCount)} of {pagination.totalCount} records
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => p - 1)}
                  disabled={!pagination.hasPrev || loading}
                >
                  Previous
                </Button>
                <span className="text-sm text-muted-foreground">
                  Page {page} of {pagination.totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={!pagination.hasNext || loading}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Payment Modal */}
      <Dialog open={addOpen} onOpenChange={(v) => { if (!v) setErrors({}); setAddOpen(v) }}>
        <DialogContent className="sm:max-w-lg flex flex-col max-h-[90vh] bg-card border-border gap-0 p-0">
          {/* Static Header */}
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-border shrink-0">
            <DialogTitle className="flex items-center gap-2 text-foreground">
              <CreditCard className="h-5 w-5" />
              Add Payment
            </DialogTitle>
            {selectedPo && (
              <div className="mt-1 space-y-0.5">
                <p className="text-sm text-foreground font-medium">
                  PO {selectedPo.orderNumber} — {selectedPo.supplier.name}
                </p>
                <p className="text-sm text-muted-foreground">
                  Balance: <strong className="text-red-600 dark:text-red-400">{fmt(selectedPo.balance)}</strong>
                </p>
              </div>
            )}
          </DialogHeader>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
            {/* Row 1: Amount + Payment Date */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-foreground">Amount (₹) <span className="text-red-500">*</span></Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={form.amount}
                  className={errors.amount ? "border-red-500 focus-visible:ring-red-500" : ""}
                  onChange={(e) => {
                    setForm((f) => ({ ...f, amount: e.target.value }))
                    setErrors((er) => ({ ...er, amount: "" }))
                  }}
                />
                {errors.amount
                  ? <p className="text-xs text-red-600 dark:text-red-400">{errors.amount}</p>
                  : selectedPo && (
                    <p className="text-xs text-muted-foreground">
                      Due: <strong className="text-foreground">₹{selectedPo.balance.toFixed(2)}</strong>
                    </p>
                  )
                }
              </div>

              <div className="space-y-1.5">
                <Label className="text-foreground">Payment Date <span className="text-red-500">*</span></Label>
                <DatePicker
                  value={form.paymentDate ? new Date(form.paymentDate + "T12:00:00") : undefined}
                  onChange={(d) => {
                    setForm((f) => ({ ...f, paymentDate: d ? d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") : "" }))
                    setErrors((er) => ({ ...er, paymentDate: "" }))
                  }}
                  disabled={(d) => { const t = new Date(); t.setHours(0, 0, 0, 0); return d > t }}
                  buttonClassName={errors.paymentDate ? "border-red-500 focus-visible:ring-red-500" : ""}
                />
                {errors.paymentDate && <p className="text-xs text-red-600 dark:text-red-400">{errors.paymentDate}</p>}
              </div>
            </div>

            {/* Row 2: Payment Method + Reference No */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-foreground">Payment Method <span className="text-red-500">*</span></Label>
                <Select
                  value={form.paymentMethod}
                  onValueChange={(v) => {
                    setForm((f) => ({ ...f, paymentMethod: v }))
                    setErrors((er) => ({ ...er, paymentMethod: "" }))
                  }}
                >
                  <SelectTrigger className={errors.paymentMethod ? "border-red-500" : ""}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-popover border-border">
                    {PAYMENT_METHODS.map((m) => (
                      <SelectItem key={m} value={m}>{m}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.paymentMethod && <p className="text-xs text-red-600 dark:text-red-400">{errors.paymentMethod}</p>}
              </div>

              <div className="space-y-1.5">
                <Label className="text-foreground">Reference / Transaction No</Label>
                <Input
                  placeholder="UTR, cheque no, etc."
                  maxLength={100}
                  value={form.referenceNo}
                  className={errors.referenceNo ? "border-red-500 focus-visible:ring-red-500" : ""}
                  onChange={(e) => {
                    setForm((f) => ({ ...f, referenceNo: e.target.value }))
                    setErrors((er) => ({ ...er, referenceNo: "" }))
                  }}
                />
                {errors.referenceNo && <p className="text-xs text-red-600 dark:text-red-400">{errors.referenceNo}</p>}
              </div>
            </div>

            {/* Row 3: Notes full width */}
            <div className="space-y-1.5">
              <Label className="text-foreground">Notes</Label>
              <Textarea
                placeholder="Any remarks..."
                rows={3}
                maxLength={500}
                value={form.notes}
                className={errors.notes ? "border-red-500 focus-visible:ring-red-500" : ""}
                onChange={(e) => {
                  setForm((f) => ({ ...f, notes: e.target.value }))
                  setErrors((er) => ({ ...er, notes: "" }))
                }}
              />
              <div className="flex justify-between">
                {errors.notes
                  ? <p className="text-xs text-red-600 dark:text-red-400">{errors.notes}</p>
                  : <span />
                }
                <p className="text-xs text-muted-foreground">{form.notes.length}/500</p>
              </div>
            </div>
          </div>

          {/* Static Footer */}
          <DialogFooter className="px-6 py-4 border-t border-border shrink-0">
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payment History Modal */}
      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto bg-card border-border">
          <DialogHeader>
            <DialogTitle>Payment History</DialogTitle>
            <DialogDescription>
              {historyPo && (
                <>
                  PO {historyPo.orderNumber} — {historyPo.supplier.name}
                  &nbsp;|&nbsp; Total: {fmt(historyPo.totalAmount)}
                  &nbsp;|&nbsp; Paid: <span className="text-green-700 dark:text-green-400">{fmt(historyPo.totalPaid)}</span>
                  &nbsp;|&nbsp; Balance: <span className="text-red-600 dark:text-red-400">{fmt(historyPo.balance)}</span>
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          {historyPo && (
            <>
              {historyPo.payments.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">No payments recorded yet</div>
              ) : (
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Method</TableHead>
                        <TableHead>Reference</TableHead>
                        <TableHead>Notes</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {historyPo.payments.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell>{formatDate(p.paymentDate)}</TableCell>
                          <TableCell className="font-medium text-green-700 dark:text-green-400">{fmt(p.amount)}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-xs">{p.paymentMethod}</Badge>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">{p.referenceNo || "—"}</TableCell>
                          <TableCell className="text-sm text-muted-foreground max-w-[150px] truncate">
                            {p.notes || "—"}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-red-600 hover:text-red-700"
                              onClick={() => setDeleteId(p.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              <div className="mt-4 flex justify-end">
                {historyPo.paymentStatus !== "paid" && (
                  <Button
                    onClick={() => {
                      setHistoryOpen(false)
                      openAddModal(historyPo)
                    }}
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Add Payment
                  </Button>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteId}
        title="Delete Payment"
        message="Are you sure you want to delete this payment record? This cannot be undone."
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  )
}
