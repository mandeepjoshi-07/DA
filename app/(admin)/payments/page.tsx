"use client"

import React, { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ScrollableTable } from "@/components/ui/scrollable-table"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"

import { Textarea } from "@/components/ui/textarea"
import { toast } from "sonner"
import { usePagination } from "@/hooks/use-pagination"
import { PaginationControls } from "@/components/ui/pagination-controls"
import { LoadingSkeleton } from "@/components/ui/loading-skeleton"
import { Plus, Search, Filter, MoreHorizontal, Eye, Edit, Trash2, DollarSign, Calendar, FileText, ArrowUpDown } from 'lucide-react'
import { useDebounce } from "@/hooks/use-debounce"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { DatePicker } from "@/components/ui/date-picker"
import { CalculationType, formatToPrecision } from "@/lib/constants/decimal-precision"

interface Payment {
  id: string
  amountReceived: number
  paymentDate: string
  paymentMethod: string
  referenceNo?: string
  notes?: string
  createdAt: string
  invoice: {
    id: string
    invoiceNumber: string
    total: number
    status: string
    project?: {
      id: string
      name: string
      clientName?: string
    }
  }
}

interface PaymentStats {
  totalPayments: number
  totalAmount: number
  thisMonth: number
  lastMonth: number
}

export default function PaymentsPage() {
  const router = useRouter()
  const { formatDate } = useFormatting()
  const [payments, setPayments] = useState<Payment[]>([])
  const [stats, setStats] = useState<PaymentStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const debouncedSearch = useDebounce(searchTerm, 500)
  const [methodFilter, setMethodFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")

  // Sorting states
  const [sortField, setSortField] = useState<keyof Payment | null>(null)
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc")

  // Dialog states
  const [addPaymentDialog, setAddPaymentDialog] = useState(false)
  const [editPaymentDialog, setEditPaymentDialog] = useState<{ open: boolean; payment: Payment | null }>({
    open: false,
    payment: null,
  })
  const [deletePaymentDialog, setDeletePaymentDialog] = useState<{ open: boolean; payment: Payment | null }>({
    open: false,
    payment: null,
  })

  const [paymentData, setPaymentData] = useState<{
    invoiceId: string
    amountReceived: number
    paymentDate: Date | undefined
    paymentMethod: string
    referenceNo: string
    notes: string
  }>({
    invoiceId: "",
    amountReceived: 0,
    paymentDate: new Date(),
    paymentMethod: "",
    referenceNo: "",
    notes: "",
  })

  const [editPaymentData, setEditPaymentData] = useState<{
    amountReceived: number
    paymentDate: Date | undefined
    paymentMethod: string
    referenceNo: string
    notes: string
  }>({
    amountReceived: 0,
    paymentDate: undefined,
    paymentMethod: "",
    referenceNo: "",
    notes: "",
  })

  const { page: currentPage, setPage: goToPage } = usePagination()

  // Calculate total pages based on payments data
  const totalPages = Math.ceil(payments.length / 10) // Assuming 10 items per page

  // Pagination handlers
  const goToNextPage = () => {
    if (currentPage < totalPages) {
      goToPage(currentPage + 1)
    }
  }

  const goToPreviousPage = () => {
    if (currentPage > 1) {
      goToPage(currentPage - 1)
    }
  }

  // Load payments on component mount
  useEffect(() => {
    loadPayments()
    loadStats()
  }, [debouncedSearch, methodFilter, statusFilter, sortField, sortDirection, currentPage])

  const loadPayments = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: "10",
        search: debouncedSearch,
        method: methodFilter,
        status: statusFilter,
        sortBy: sortField || "paymentDate",
        sortOrder: sortDirection,
      })

      const response = await fetch(`/api/payments?${params}`)
      const data = await response.json()

      if (data.success) {
        setPayments(data.data.payments)
        // Update pagination if needed
      } else {
        toast.error(data.error || "Failed to load payments")
      }
    } catch (error) {
      console.error("Error loading payments:", error)
      toast.error("Failed to load payments")
    } finally {
      setLoading(false)
    }
  }

  const loadStats = async () => {
    try {
      const response = await fetch("/api/payments/stats")
      const data = await response.json()

      if (data.success) {
        setStats(data.data)
      }
    } catch (error) {
      console.error("Error loading payment stats:", error)
    }
  }

  const handleAddPayment = async () => {
    if (!paymentData.invoiceId || !paymentData.amountReceived || !paymentData.paymentMethod) {
      toast.error("Validation Error - Please fill in all required fields")
      return
    }

    try {
      const response = await fetch("/api/payments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "create",
          ...paymentData,
          paymentDate: paymentData.paymentDate
            ? paymentData.paymentDate.getFullYear() + "-" + String(paymentData.paymentDate.getMonth() + 1).padStart(2, "0") + "-" + String(paymentData.paymentDate.getDate()).padStart(2, "0")
            : "",
        }),
      })

      const data = await response.json()

      if (data.success) {
        toast.success("Payment added successfully")
        setAddPaymentDialog(false)
        setPaymentData({
          invoiceId: "",
          amountReceived: 0,
          paymentDate: new Date(),
          paymentMethod: "",
          referenceNo: "",
          notes: "",
        })
        loadPayments()
        loadStats()
      } else {
        toast.error(data.error || "Failed to add payment")
      }
    } catch (error) {
      console.error("Error adding payment:", error)
      toast.error("Failed to add payment")
    }
  }

  const handleEditPayment = async () => {
    if (!editPaymentDialog.payment) return

    try {
      const response = await fetch(`/api/payments/${editPaymentDialog.payment.id}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "update",
          ...editPaymentData,
          paymentDate: editPaymentData.paymentDate
            ? editPaymentData.paymentDate.getFullYear() + "-" + String(editPaymentData.paymentDate.getMonth() + 1).padStart(2, "0") + "-" + String(editPaymentData.paymentDate.getDate()).padStart(2, "0")
            : "",
        }),
      })

      const data = await response.json()

      if (data.success) {
        toast.success("Payment updated successfully")
        setEditPaymentDialog({ open: false, payment: null })
        loadPayments()
        loadStats()
      } else {
        toast.error(data.error || "Failed to update payment")
      }
    } catch (error) {
      console.error("Error updating payment:", error)
      toast.error("Failed to update payment")
    }
  }

  const handleDeletePayment = async () => {
    if (!deletePaymentDialog.payment) return

    try {
      const response = await fetch(`/api/payments/${deletePaymentDialog.payment.id}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "delete",
        }),
      })

      const data = await response.json()

      if (data.success) {
        toast.success("Payment deleted successfully")
        setDeletePaymentDialog({ open: false, payment: null })
        loadPayments()
        loadStats()
      } else {
        toast.error(data.error || "Failed to delete payment")
      }
    } catch (error) {
      console.error("Error deleting payment:", error)
      toast.error("Failed to delete payment")
    }
  }

  const openEditDialog = (payment: Payment) => {
    setEditPaymentData({
      amountReceived: payment.amountReceived,
      paymentDate: payment.paymentDate ? new Date(payment.paymentDate.split('T')[0] + "T12:00:00") : undefined,
      paymentMethod: payment.paymentMethod,
      referenceNo: payment.referenceNo || "",
      notes: payment.notes || "",
    })
    setEditPaymentDialog({ open: true, payment })
  }

  const openDeleteDialog = (payment: Payment) => {
    setDeletePaymentDialog({ open: true, payment })
  }

  const handleSort = (field: keyof Payment) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc")
    } else {
      setSortField(field)
      setSortDirection("asc")
    }
  }

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      paid: { label: "Paid", variant: "default" as const },
      partially_paid: { label: "Partially Paid", variant: "secondary" as const },
      sent: { label: "Sent", variant: "outline" as const },
      draft: { label: "Draft", variant: "outline" as const },
      overdue: { label: "Overdue", variant: "destructive" as const },
    }

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.draft
    return <Badge variant={config.variant}>{config.label}</Badge>
  }

  const getMethodBadge = (method: string) => {
    return <Badge variant="outline">{method.replace('_', ' ').toUpperCase()}</Badge>
  }

  if (loading && payments.length === 0) {
    return <LoadingSkeleton />
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Payments</h1>
          <p className="text-muted-foreground">
            Manage and track all payment transactions
          </p>
        </div>
        <Button onClick={() => setAddPaymentDialog(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Add Payment
        </Button>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Payments</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalPayments}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Amount</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                ${formatToPrecision(stats.totalAmount, CalculationType.CURRENCY)}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">This Month</CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                ${formatToPrecision(stats.thisMonth, CalculationType.CURRENCY)}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Last Month</CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                ${formatToPrecision(stats.lastMonth, CalculationType.CURRENCY)}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-col gap-4 md:flex-row md:items-center">
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search payments..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8 w-full md:w-[300px]"
                />
              </div>
              <select value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)} className="w-full md:w-[180px] flex h-10 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50">
                <option value="all">All Methods</option>
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="check">Check</option>
                <option value="credit_card">Credit Card</option>
              </select>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-full md:w-[180px] flex h-10 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50">
                <option value="all">All Statuses</option>
                <option value="paid">Paid</option>
                <option value="partially_paid">Partially Paid</option>
                <option value="sent">Sent</option>
                <option value="draft">Draft</option>
                <option value="overdue">Overdue</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Payments Table */}
      <Card>
        <CardHeader>
          <CardTitle>Payment History</CardTitle>
          <CardDescription>
            All payment transactions across your invoices
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <LoadingSkeleton />
          ) : payments.length === 0 ? (
            <div className="text-center py-8">
              <DollarSign className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No payments found</h3>
              <p className="text-muted-foreground mb-4">
                {searchTerm || methodFilter !== "all" || statusFilter !== "all"
                  ? "Try adjusting your filters to see more results."
                  : "Get started by adding your first payment."}
              </p>
              {!searchTerm && methodFilter === "all" && statusFilter === "all" && (
                <Button onClick={() => setAddPaymentDialog(true)}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Payment
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <ScrollableTable>
              <Table className="min-w-[900px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>
                      <Button
                        variant="ghost"
                        onClick={() => handleSort("paymentDate")}
                        className="h-auto p-0 font-semibold"
                      >
                        Date
                        <ArrowUpDown className="ml-2 h-4 w-4" />
                      </Button>
                    </TableHead>
                    <TableHead>Invoice</TableHead>
                    <TableHead>Project</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>
                      <Button
                        variant="ghost"
                        onClick={() => handleSort("amountReceived")}
                        className="h-auto p-0 font-semibold"
                      >
                        Amount
                        <ArrowUpDown className="ml-2 h-4 w-4" />
                      </Button>
                    </TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell>
                        {formatDate(payment.paymentDate)}
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/invoices/${payment.invoice.id}`}
                          className="font-medium text-blue-600 hover:underline"
                        >
                          {payment.invoice.invoiceNumber}
                        </Link>
                      </TableCell>
                      <TableCell>
                        {payment.invoice.project ? (
                          <Link
                            href={`/projects/${payment.invoice.project.id}`}
                            className="text-muted-foreground hover:underline"
                          >
                            {payment.invoice.project.name}
                          </Link>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>{getMethodBadge(payment.paymentMethod)}</TableCell>
                      <TableCell className="font-medium">
                        ${formatToPrecision(payment.amountReceived, CalculationType.CURRENCY)}
                      </TableCell>
                      <TableCell>
                        {payment.referenceNo || "-"}
                      </TableCell>
                      <TableCell>{getStatusBadge(payment.invoice.status)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditDialog(payment)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openDeleteDialog(payment)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              </ScrollableTable>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex justify-center">
                  <PaginationControls
                    currentPage={currentPage}
                    totalPages={totalPages}
                    pageSize={10}
                    totalItems={payments.length}
                    onPageChange={goToPage}
                    onPageSizeChange={(newSize) => {
                      // Handle page size change if needed
                      console.log('Page size changed to:', newSize)
                    }}
                  />
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Payment Dialog */}
      <Dialog open={addPaymentDialog} onOpenChange={setAddPaymentDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Payment</DialogTitle>
            <DialogDescription>
              Record a new payment transaction
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="invoiceId">Invoice <span className="text-red-500">*</span></Label>
              <Input
                id="invoiceId"
                placeholder="Invoice ID"
                value={paymentData.invoiceId}
                onChange={(e) => setPaymentData({ ...paymentData, invoiceId: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="amountReceived">Amount <span className="text-red-500">*</span></Label>
              <Input
                id="amountReceived"
                type="number"
                step="0.01"
                placeholder="0.00"
                value={paymentData.amountReceived}
                onChange={(e) => setPaymentData({ ...paymentData, amountReceived: Number(e.target.value) })}
              />
            </div>
            <div className="space-y-2">
              <Label>Payment Date <span className="text-red-500">*</span></Label>
              <DatePicker
                value={paymentData.paymentDate}
                onChange={(d) => setPaymentData({ ...paymentData, paymentDate: d })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="paymentMethod">Payment Method <span className="text-red-500">*</span></Label>
              <select
                value={paymentData.paymentMethod}
                onChange={(e) => setPaymentData({ ...paymentData, paymentMethod: e.target.value })}
                className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="" disabled>Select method</option>
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="check">Check</option>
                <option value="credit_card">Credit Card</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="referenceNo">Reference Number</Label>
              <Input
                id="referenceNo"
                placeholder="Optional reference number"
                value={paymentData.referenceNo}
                onChange={(e) => setPaymentData({ ...paymentData, referenceNo: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                placeholder="Optional notes"
                value={paymentData.notes}
                onChange={(e) => setPaymentData({ ...paymentData, notes: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddPaymentDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddPayment}>
              Add Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Payment Dialog */}
      <Dialog open={editPaymentDialog.open} onOpenChange={(open) => setEditPaymentDialog({ open, payment: null })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Payment</DialogTitle>
            <DialogDescription>
              Update payment details
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="editAmountReceived">Amount <span className="text-red-500">*</span></Label>
              <Input
                id="editAmountReceived"
                type="number"
                step="0.01"
                placeholder="0.00"
                value={editPaymentData.amountReceived}
                onChange={(e) => setEditPaymentData({ ...editPaymentData, amountReceived: Number(e.target.value) })}
              />
            </div>
            <div className="space-y-2">
              <Label>Payment Date <span className="text-red-500">*</span></Label>
              <DatePicker
                value={editPaymentData.paymentDate}
                onChange={(d) => setEditPaymentData({ ...editPaymentData, paymentDate: d })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="editPaymentMethod">Payment Method <span className="text-red-500">*</span></Label>
              <select
                value={editPaymentData.paymentMethod}
                onChange={(e) => setEditPaymentData({ ...editPaymentData, paymentMethod: e.target.value })}
                className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="" disabled>Select method</option>
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="check">Check</option>
                <option value="credit_card">Credit Card</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="editReferenceNo">Reference Number</Label>
              <Input
                id="editReferenceNo"
                placeholder="Optional reference number"
                value={editPaymentData.referenceNo}
                onChange={(e) => setEditPaymentData({ ...editPaymentData, referenceNo: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="editNotes">Notes</Label>
              <Textarea
                id="editNotes"
                placeholder="Optional notes"
                value={editPaymentData.notes}
                onChange={(e) => setEditPaymentData({ ...editPaymentData, notes: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditPaymentDialog({ open: false, payment: null })}>
              Cancel
            </Button>
            <Button onClick={handleEditPayment}>
              Update Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Payment Dialog */}
      <Dialog open={deletePaymentDialog.open} onOpenChange={(open) => setDeletePaymentDialog({ open, payment: null })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Payment</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this payment? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletePaymentDialog({ open: false, payment: null })}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeletePayment}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

