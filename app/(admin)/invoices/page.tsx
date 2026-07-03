"use client"

import React, { useState, useEffect, useRef } from "react"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"

import { Textarea } from "@/components/ui/textarea"
import { toast } from "sonner"
import api from "@/lib/axios"
import { usePagination } from "@/hooks/use-pagination"
import { PaginationControls } from "@/components/ui/pagination-controls"
import { LoadingSkeleton } from "@/components/ui/loading-skeleton"
import { Plus, Search, Filter, MoreHorizontal, Eye, Edit, Download, CreditCard, Copy, Send, FileText, ArrowUpDown, ArrowUp, ArrowDown, Loader2, X, Upload, XCircle, ExternalLink, Mail, Phone, MapPin, Building2, StickyNote, User, FolderOpen, Wrench } from 'lucide-react'
import { useDebounce } from "@/hooks/use-debounce"
import { useCurrency } from "@/hooks/use-currency"
import { useFeatureLimits } from "@/hooks/use-feature-limits"
import { FeatureModule } from "@/lib/enums/feature-module"
import { UpgradeModal } from "@/components/upgrade-modal"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { InvoiceService, type Invoice, type InvoiceStats } from "@/lib/services/invoice.service"
import { InvoicePDFGenerator, type InvoicePDFData } from "@/lib/utils/pdf-generator"
import { ReactPDFGenerator } from "@/lib/utils/react-pdf-generator"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { DatePicker } from "@/components/ui/date-picker"
import { CURRENCIES } from "@/lib/constants/preferences"
import { useSubscription } from "@/hooks/use-subscription"
import { PlanWarningDialog } from "@/components/plan-warning-dialog"
import { ScrollableTable } from "@/components/ui/scrollable-table"
import { isSubscriptionActive } from "@/lib/utils/subscription-utils"
import { InvoiceTypeSelector, type InvoiceType } from "@/components/invoice/invoice-type-selector"

const invoiceService = new InvoiceService()

export default function InvoicesPage() {
  const router = useRouter()
  const { formatCurrencyShort, formatDate } = useFormatting()
  const { preferences } = usePreferences()

  const formatAmountWithCurrency = (amount: number, currencyCode?: string | null) => {
    const code = currencyCode || preferences?.currency || 'INR'
    const curr = CURRENCIES.find(c => c.value === code)
    const symbol = curr?.symbol || '₹'
    const locale = code === 'INR' ? 'en-IN' : 'en-US'
    return `${symbol}${Number(amount).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  }

  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [stats, setStats] = useState<InvoiceStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingTaxConfig, setLoadingTaxConfig] = useState(true)
  const [taxConfig, setTaxConfig] = useState<{
    taxRateDefault?: number
    taxType?: string
  } | null>(null)
  const [searchTerm, setSearchTerm] = useState("")
  const debouncedSearch = useDebounce(searchTerm, 500)
  const [statusFilter, setStatusFilter] = useState("all")
  const [typeFilter, setTypeFilter] = useState("all")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")

  // Sorting states
  const [sortField, setSortField] = useState<keyof Invoice | null>(null)
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc")
  const [markPaidDialog, setMarkPaidDialog] = useState<{ open: boolean; invoice: Invoice | null }>({
    open: false,
    invoice: null,
  })
  const [markingAsPaid, setMarkingAsPaid] = useState(false)
  const [addPaymentDialog, setAddPaymentDialog] = useState<{ open: boolean; invoice: Invoice | null }>({
    open: false,
    invoice: null,
  })
  const [addingPayment, setAddingPayment] = useState(false)
  const [cancelDialog, setCancelDialog] = useState<{ open: boolean; invoice: Invoice | null }>({ open: false, invoice: null })
  const [cancelling, setCancelling] = useState(false)
  const [paymentData, setPaymentData] = useState({
    paymentDate: new Date().toISOString().split('T')[0],
    paymentMethod: "",
    paymentReference: "",
    notes: "",
  })
  const [partialPaymentData, setPartialPaymentData] = useState({
    paymentAmount: 0,
    paymentDate: new Date().toISOString().split('T')[0],
    paymentMethod: "",
    paymentReference: "",
    notes: "",
  })

  // Feature limits
   // Feature limits
  const { canCreate, getCurrentCount, getLimit, showUpgradeModal, loading: limitsLoading } = useFeatureLimits()
  const [showUpgradeModalState, setShowUpgradeModalState] = useState(false)
  const [isTypeSelectorOpen, setIsTypeSelectorOpen] = useState(false)
  const [templateTypeDialog, setTemplateTypeDialog] = useState(false)
  const { subscription } = useSubscription()
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false)

  // Bulk upload state
  const [bulkUploadLoading, setBulkUploadLoading] = useState(false)
  const [templateLoading, setTemplateLoading] = useState(false)
  const [bulkErrorDialog, setBulkErrorDialog] = useState(false)
  const [bulkErrors, setBulkErrors] = useState<Array<{ row: number; message: string }>>([])
  const [bulkErrorSummary, setBulkErrorSummary] = useState("")

  // Client details popup — opened from the Client column in the grid.
  const [clientDetail, setClientDetail] = useState<{
    open: boolean
    loading: boolean
    error: string | null
    /** Server-fetched Client record (when project.clientId exists). */
    data: any | null
    /** Always-available denormalized info from the project. */
    fallback: { name: string; email?: string | null; phone?: string | null } | null
  }>({ open: false, loading: false, error: null, data: null, fallback: null })

  const openClientDetail = async (invoice: Invoice) => {
    const project = (invoice as any).project
    const fallback = project
      ? {
          name: project.clientName || "Client",
          email: project.clientEmail || null,
          phone: project.clientPhone || null,
        }
      : null
    const clientId = project?.clientId

    if (!clientId) {
      // No linked Client record — just show what's stored on the project.
      setClientDetail({ open: true, loading: false, error: null, data: null, fallback })
      return
    }

    setClientDetail({ open: true, loading: true, error: null, data: null, fallback })
    try {
      const res: any = await api.get(`/api/clients/${clientId}`)
      const data = res?.data
      if (data?.success && data?.data) {
        setClientDetail({ open: true, loading: false, error: null, data: data.data, fallback })
      } else {
        // Fall back to project-level info instead of an error toast.
        setClientDetail({ open: true, loading: false, error: null, data: null, fallback })
      }
    } catch {
      setClientDetail({ open: true, loading: false, error: null, data: null, fallback })
    }
  }
  const bulkUploadInputRef = useRef<HTMLInputElement>(null)

  const handleDownloadTemplate = async (type: "PROJECT" | "INDIVIDUAL" | "SERVICE") => {
    try {
      setTemplateLoading(true)
      setTemplateTypeDialog(false)
      const res = await fetch(`/api/invoices/template?type=${type}`, { credentials: "include" })
      if (!res.ok) throw new Error("Failed to download template")
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `invoices_template_${type.toLowerCase()}.xlsx`
      a.click()
      URL.revokeObjectURL(url)
      toast.success("Template downloaded")
    } catch {
      toast.error("Failed to download template")
    } finally {
      setTemplateLoading(false)
    }
  }

  const handleBulkUploadClick = () => {
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true)
      return
    }
    const input = bulkUploadInputRef.current
    if (!input) return
    setTimeout(() => { input.click() }, 0)
  }

  const handleBulkUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return

    const name = (file.name || "").toLowerCase()
    if (!name.endsWith(".xlsx") && !name.endsWith(".xls")) {
      toast.error("Please select an Excel file (.xlsx or .xls)")
      return
    }
    if (file.size > 500 * 1024) {
      toast.error("File must be under 500 KB (use fewer rows to avoid timeout)")
      return
    }

    try {
      setBulkUploadLoading(true)
      const formData = new FormData()
      formData.append("file", file)

      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 120000)

      const res = await fetch("/api/invoices/bulk-upload", {
        method: "POST",
        credentials: "include",
        body: formData,
        signal: controller.signal,
      })
      clearTimeout(timeoutId)

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        const msg = data.error || "Bulk upload failed"
        const errors = data.errors as Array<{ row: number; message: string }> | undefined
        if (errors?.length) {
          setBulkErrors(errors)
          setBulkErrorSummary(msg)
          setBulkErrorDialog(true)
        } else {
          toast.error(msg)
        }
        return
      }

      const { created = 0 } = data.data || {}
      toast.success(data.message || `Bulk upload complete: ${created} created.`)
      loadInvoices()
    } catch (err: any) {
      if (err?.name === "AbortError") {
        toast.error("Upload timed out. Try a smaller file or fewer rows.")
      } else {
        toast.error("Bulk upload failed")
      }
    } finally {
      setBulkUploadLoading(false)
    }
  }

  const handleDownloadBulkErrors = () => {
    const lines: string[] = []
    lines.push("=".repeat(60))
    lines.push("  BULK UPLOAD ERROR REPORT — INVOICES & PAYMENTS")
    lines.push("=".repeat(60))
    lines.push(`  Generated : ${formatDate(new Date().toISOString())}`)
    lines.push(`  Summary   : ${bulkErrorSummary}`)
    lines.push(`  Total Errors: ${bulkErrors.length}`)
    lines.push("=".repeat(60))
    lines.push("")

    const byRow = new Map<number, string[]>()
    for (const e of bulkErrors) {
      if (!byRow.has(e.row)) byRow.set(e.row, [])
      byRow.get(e.row)!.push(e.message)
    }

    for (const [row, messages] of Array.from(byRow.entries()).sort((a, b) => a[0] - b[0])) {
      lines.push(`ROW ${row}:`)
      messages.forEach((m, i) => lines.push(`  ${i + 1}. ${m}`))
      lines.push("")
    }

    lines.push("-".repeat(60))
    lines.push("  HOW TO FIX:")
    lines.push("  1. Open your Excel file.")
    lines.push("  2. Go to each row listed above and fix the issue.")
    lines.push("  3. Save the file and re-upload.")
    lines.push("-".repeat(60))

    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `bulk_upload_errors_${Date.now()}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  const {
    page: currentPage,
    setPage,
  } = usePagination()

  const loadInvoices = async () => {
    try {
      setLoading(true)
      const response: any = await invoiceService.getInvoices({
        page: currentPage.toString(),
        limit: "20",
        search: debouncedSearch || undefined,
        status: statusFilter !== "all" ? statusFilter : undefined,
        invoiceType: typeFilter !== "all" ? typeFilter.toUpperCase() : undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        sortBy: "createdAt",
        sortOrder: "desc",
      })

      const body = response?.data
      if (body?.success) {
        setInvoices(body.data?.items ?? body.data?.invoices ?? [])
      } else if (body) {
        toast.error(body.error || body.message || "Failed to load invoices")
        setInvoices([])
      }
    } catch (error: any) {
      // Axios interceptor already shows a toast for non-2xx responses;
      // log the underlying error so we can diagnose without double-toasting the user.
      console.error("loadInvoices failed:", error?.response?.data || error?.message || error)
      setInvoices([])
    } finally {
      setLoading(false)
    }
  }

  const loadStats = async () => {
    try {
      const response: any = await invoiceService.getInvoiceStats()
      if (response.data.success && response.data) {
        setStats(response.data.data)
      }
    } catch (error) {
      console.error("Failed to load stats:", error)
    }
  }

  useEffect(() => {
    loadInvoices()
  }, [currentPage, debouncedSearch, statusFilter, typeFilter, dateFrom, dateTo])

  useEffect(() => {
    loadStats()
  }, [])

  // Load tax configuration
  useEffect(() => {
    const loadTaxConfig = async () => {
      try {
        setLoadingTaxConfig(true)
        const response = await fetch('/api/company/tax-config')
        const data = await response.json()

        if (data.success && data.data) {
          setTaxConfig(data.data)
        } else {
          setTaxConfig(null)
        }
      } catch (error) {
        console.error('Failed to fetch tax configuration:', error)
        setTaxConfig(null)
      } finally {
        setLoadingTaxConfig(false)
      }
    }
    loadTaxConfig()
  }, [])

  // Helper function to get tax amount for display — only for INR invoices
  const getInvoiceTaxAmount = (invoice: Invoice) => {
    const invoiceAny = invoice as any
    const currency = invoiceAny.currency || "INR"
    // Tax only applies to INR currency
    if (currency !== "INR") return 0

    if (invoiceAny.tax && Number(invoiceAny.tax) > 0) {
      return Number(invoiceAny.tax)
    }

    // Fallback: calculate from company tax config (INR only)
    if (taxConfig?.taxRateDefault && invoice.subtotal) {
      const subtotal = Number(invoice.subtotal)
      const taxRate = Number(taxConfig.taxRateDefault)
      return Math.round(subtotal * (taxRate / 100) * 100) / 100
    }

    return 0
  }

  // Sorting functions
  const handleSort = (field: keyof Invoice) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc")
    } else {
      setSortField(field)
      setSortDirection("asc")
    }
  }

  // Sort invoices
  const sortedInvoices = React.useMemo(() => {
    if (!sortField) return invoices

    return [...invoices].sort((a, b) => {
      let aValue: any = a[sortField]
      let bValue: any = b[sortField]

      // Handle different data types
      if (sortField === "total" || sortField === "subtotal") {
        aValue = aValue || 0
        bValue = bValue || 0
      } else if (sortField === "issueDate" || sortField === "dueDate" || sortField === "paymentDate") {
        aValue = aValue ? new Date(aValue).getTime() : 0
        bValue = bValue ? new Date(bValue).getTime() : 0
      } else if (sortField === "clientName") {
        aValue = a.clientName || ""
        bValue = b.clientName || ""
      } else if (sortField === "project") {
        aValue = a.project?.name || ""
        bValue = b.project?.name || ""
      } else {
        // String fields
        aValue = (aValue || "").toString().toLowerCase()
        bValue = (bValue || "").toString().toLowerCase()
      }

      if (aValue < bValue) return sortDirection === "asc" ? -1 : 1
      if (aValue > bValue) return sortDirection === "asc" ? 1 : -1
      return 0
    })
  }, [invoices, sortField, sortDirection])

  const handleMarkAsPaid = async () => {
    if (!markPaidDialog.invoice) return

    try {
      setMarkingAsPaid(true)
      const response: any = await invoiceService.markAsPaid(markPaidDialog.invoice.id, paymentData)

      if (response?.data?.success) {
        toast.success(response?.data?.message || "Invoice marked as paid successfully. Received amount set to full total.")
        setMarkPaidDialog({ open: false, invoice: null })
        setPaymentData({
          paymentDate: new Date().toISOString().split('T')[0],
          paymentMethod: "",
          paymentReference: "",
          notes: "",
        })
        loadInvoices()
        loadStats()
      } else {
        toast.error(response?.data?.message || response?.data?.error || "Failed to mark invoice as paid")
      }
    } catch (error) {
      toast.error("Failed to mark invoice as paid")
    } finally {
      setMarkingAsPaid(false)
    }
  }

  const handleAddPayment = async () => {
    if (!addPaymentDialog.invoice || !partialPaymentData.paymentAmount || !partialPaymentData.paymentMethod) return

    try {
      setAddingPayment(true)
      const response: any = await invoiceService.addPayment(addPaymentDialog.invoice.id, partialPaymentData)

      if (response?.data?.success) {
        toast.success(response?.data?.message || "Payment recorded successfully.")
        setAddPaymentDialog({ open: false, invoice: null })
        setPartialPaymentData({
          paymentAmount: 0,
          paymentDate: new Date().toISOString().split('T')[0],
          paymentMethod: "",
          paymentReference: "",
          notes: "",
        })
        loadInvoices()
        loadStats()
      } else {
        toast.error(response?.data?.message || response?.data?.error || "Failed to record payment")
      }
    } catch (error) {
      toast.error("Failed to record payment")
    } finally {
      setAddingPayment(false)
    }
  }

  const handleCancelInvoice = async () => {
    if (!cancelDialog.invoice) return
    try {
      setCancelling(true)
      const res = await fetch(`/api/invoices/${cancelDialog.invoice.id}/cancel`, { method: "POST" })
      const data = await res.json()
      if (data.success) {
        toast.success("Invoice cancelled successfully")
        setCancelDialog({ open: false, invoice: null })
        loadInvoices()
        loadStats()
      } else {
        toast.error(data.error || "Failed to cancel invoice")
      }
    } catch {
      toast.error("Failed to cancel invoice")
    } finally {
      setCancelling(false)
    }
  }

  const handleDuplicate = async (invoiceId: string) => {
    try {
      const response: any = await invoiceService.duplicateInvoice(invoiceId)

      if (response?.data?.success) {
        toast.success(response?.data?.message || "Invoice duplicated successfully")
        loadInvoices()
      } else {
        toast.error(response?.data?.message || response?.data?.error || "Failed to duplicate invoice")
      }
    } catch (error) {
      toast.error("Failed to duplicate invoice")
    }
  }

  const handleDownloadPDF = async (invoice: Invoice) => {
    try {
      // Use real company data from the API response
      const invoiceWithCompany: InvoicePDFData = {
        ...invoice,
        company: {
          name: (invoice as any).company?.name || "Company Name",
          email: (invoice as any).company?.email || "info@company.com",
          phone: (invoice as any).company?.phone || "",
          address: (invoice as any).company?.address || "",
          logo: (invoice as any).company?.logoUrl || "", // Use the actual logo URL from the API
          logoUrl: (invoice as any).company?.logoUrl || "", // Also set logoUrl for compatibility
          currency: preferences?.currency || "USD"
        },
        dateFormat: preferences?.dateFormat,
      }

      await ReactPDFGenerator.downloadInvoicePDFBackend(invoiceWithCompany)

      toast.success("PDF downloaded successfully")
    } catch (error) {
      console.error("PDF generation error:", error)
      toast.error("Failed to generate PDF")
    }
  }

  const getStatusColor = (status: string): string => {
    switch (status) {
      case "paid":
        return "bg-green-100 text-green-800"
      case "sent":
        return "bg-blue-100 text-blue-800"
      case "partially_paid":
        return "bg-orange-100 text-orange-800"
      case "draft":
        return "bg-gray-100 text-gray-800"
      case "overdue":
        return "bg-red-100 text-red-800"
      case "cancelled":
        return "bg-red-100 text-red-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  const formatStatus = (status: string) => {
    return status.charAt(0).toUpperCase() + status.slice(1)
  }

  // Handle create invoice button click with limit check
  const handleCreateInvoiceClick = async () => {
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true)
      return
    }
    if (!(await canCreate(FeatureModule.FINANCIAL))) {
      setShowUpgradeModalState(true)
      return
    }
    setIsTypeSelectorOpen(true)
  }

  if (loading && invoices.length === 0) {
    return <LoadingSkeleton />
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold tracking-tight">Invoices & Payments</h1>
            <PageInfoTooltip pageKey="invoices" />
          </div>
          <p className="text-muted-foreground">Manage project invoices, track payments, and monitor billing status.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" onClick={() => setTemplateTypeDialog(true)} disabled={templateLoading}>
            {templateLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            <span className="ml-1 hidden sm:inline">{templateLoading ? "Downloading…" : "Download Template"}</span>
          </Button>
          <input ref={bulkUploadInputRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={handleBulkUploadFile} />
          <Button variant="outline" onClick={handleBulkUploadClick} disabled={bulkUploadLoading}>
            {bulkUploadLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            <span className="ml-1 hidden sm:inline">{bulkUploadLoading ? "Uploading…" : "Bulk Upload"}</span>
          </Button>
          <Button onClick={handleCreateInvoiceClick}>
            <Plus className="mr-2 h-4 w-4" />
            Create Invoice
          </Button>
        </div>
      </div>



      {/* Financial Stats */}
      {stats && (() => {
        const isMultiCurrency = stats.revenueByCurrency && stats.revenueByCurrency.length > 1
        const isPendingMultiCurrency = stats.pendingByCurrency && stats.pendingByCurrency.length > 1
        const isOverdueMultiCurrency = stats.overdueByCurrency && stats.overdueByCurrency.length > 1
        const visibleCardCount = [!isMultiCurrency, !isPendingMultiCurrency, !isOverdueMultiCurrency, true].filter(Boolean).length
        const gridCols = visibleCardCount === 4 ? 'lg:grid-cols-4' : visibleCardCount === 3 ? 'lg:grid-cols-3' : visibleCardCount === 2 ? 'lg:grid-cols-2' : 'lg:grid-cols-1'
        return (
        <div className="space-y-4">
        <div className={`grid gap-4 grid-cols-1 sm:grid-cols-2 ${gridCols}`}>
          {!isMultiCurrency && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">{formatCurrencyShort(stats.totalRevenue)}</div>
                <p className="text-xs text-muted-foreground">From paid and partially paid invoices</p>
              </CardContent>
            </Card>
          )}
          {!isPendingMultiCurrency && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Pending Payments</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-orange-600">{formatCurrencyShort(stats.pendingAmount)}</div>
                <p className="text-xs text-muted-foreground">Awaiting payment</p>
              </CardContent>
            </Card>
          )}
          {!isOverdueMultiCurrency && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Overdue Amount</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-red-600">{formatCurrencyShort(stats.overdueAmount)}</div>
                <p className="text-xs text-muted-foreground">Past due date</p>
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Total Invoices</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalInvoices}</div>
              <p className="text-xs text-muted-foreground">This year</p>
            </CardContent>
          </Card>
        </div>

        {/* Multi-currency breakdown rows */}
        {(
          (stats.revenueByCurrency && stats.revenueByCurrency.length > 1) ||
          (stats.pendingByCurrency && stats.pendingByCurrency.length > 1) ||
          (stats.overdueByCurrency && stats.overdueByCurrency.length > 1)
        ) && (
          <div className="w-full rounded-xl border bg-card overflow-hidden shadow-sm">
            {/* Header */}
            <div className="px-5 py-3 border-b bg-muted/30">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Breakdown by Currency</p>
            </div>

            <div className="divide-y">
              {stats.revenueByCurrency && stats.revenueByCurrency.length > 1 && (
                <div className="flex items-start gap-4 px-5 py-4">
                  <div className="flex items-center gap-2 min-w-[160px]">
                    <span className="inline-block w-2.5 h-2.5 rounded-full bg-green-500 shrink-0" />
                    <span className="text-xs font-semibold text-muted-foreground">Revenue</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {stats.revenueByCurrency.map(({ currency, amount }) => {
                      const curr = CURRENCIES.find(c => c.value === currency)
                      const symbol = curr?.symbol || currency
                      const locale = currency === 'INR' ? 'en-IN' : 'en-US'
                      const formatted = Number(amount).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                      return (
                        <div key={currency} className="flex items-center gap-3 bg-secondary rounded-lg px-4 py-2.5 border border-border">
                          <span className="text-xs font-bold text-muted-foreground bg-muted rounded px-1.5 py-0.5 border border-border">{currency}</span>
                          <span className="text-sm font-bold text-foreground">{symbol}{formatted}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {stats.pendingByCurrency && stats.pendingByCurrency.length > 1 && (
                <div className="flex items-start gap-4 px-5 py-4">
                  <div className="flex items-center gap-2 min-w-[160px]">
                    <span className="inline-block w-2.5 h-2.5 rounded-full bg-orange-500 shrink-0" />
                    <span className="text-xs font-semibold text-muted-foreground">Pending Payments</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {stats.pendingByCurrency.map(({ currency, amount }) => {
                      const curr = CURRENCIES.find(c => c.value === currency)
                      const symbol = curr?.symbol || currency
                      const locale = currency === 'INR' ? 'en-IN' : 'en-US'
                      const formatted = Number(amount).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                      return (
                        <div key={currency} className="flex items-center gap-3 bg-secondary rounded-lg px-4 py-2.5 border border-border">
                          <span className="text-xs font-bold text-muted-foreground bg-muted rounded px-1.5 py-0.5 border border-border">{currency}</span>
                          <span className="text-sm font-bold text-foreground">{symbol}{formatted}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {stats.overdueByCurrency && stats.overdueByCurrency.length > 1 && (
                <div className="flex items-start gap-4 px-5 py-4">
                  <div className="flex items-center gap-2 min-w-[160px]">
                    <span className="inline-block w-2.5 h-2.5 rounded-full bg-red-500 shrink-0" />
                    <span className="text-xs font-semibold text-muted-foreground">Overdue Amount</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {stats.overdueByCurrency.map(({ currency, amount }) => {
                      const curr = CURRENCIES.find(c => c.value === currency)
                      const symbol = curr?.symbol || currency
                      const locale = currency === 'INR' ? 'en-IN' : 'en-US'
                      const formatted = Number(amount).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                      return (
                        <div key={currency} className="flex items-center gap-3 bg-secondary rounded-lg px-4 py-2.5 border border-border">
                          <span className="text-xs font-bold text-muted-foreground bg-muted rounded px-1.5 py-0.5 border border-border">{currency}</span>
                          <span className="text-sm font-bold text-foreground">{symbol}{formatted}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
        </div>
        )
      })()}

      {/* Search and Filters */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex gap-2 items-center flex-wrap">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search invoices, projects, or clients..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }} className="w-[140px] h-10 rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring">
              <option value="all">All Status</option>
              <option value="draft">Draft</option>
              <option value="sent">Sent</option>
              <option value="paid">Paid</option>
              <option value="overdue">Overdue</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1) }} className="w-[130px] h-10 rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring">
              <option value="all">All Types</option>
              <option value="project">Project</option>
              <option value="individual">Individual</option>
              <option value="service">Service</option>
            </select>
            <DatePicker
              value={dateFrom ? new Date(dateFrom + "T12:00:00") : undefined}
              onChange={(d) => { setDateFrom(d ? d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") : ""); setPage(1) }}
              disabled={dateTo ? (d) => d > new Date(dateTo + "T23:59:59") : undefined}
              buttonClassName="w-[150px] h-9 text-sm"
              fullWidth={false}
            />
            <DatePicker
              value={dateTo ? new Date(dateTo + "T12:00:00") : undefined}
              onChange={(d) => { setDateTo(d ? d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") : ""); setPage(1) }}
              disabled={dateFrom ? (d) => d < new Date(dateFrom + "T00:00:00") : undefined}
              buttonClassName="w-[150px] h-9 text-sm"
              fullWidth={false}
            />
            {(searchTerm || statusFilter !== "all" || typeFilter !== "all" || dateFrom || dateTo) && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchTerm("")
                  setStatusFilter("all")
                  setTypeFilter("all")
                  setDateFrom("")
                  setDateTo("")
                  setPage(1)
                }}
              >
                <X className="mr-1 h-4 w-4" />
                Clear
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Invoices Table */}
      <Card>

        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : (
            <>
              <ScrollableTable>
              <Table className="min-w-[900px]">
                <TableHeader>
                  <TableRow>
                    <TableHead
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleSort("invoiceNumber")}
                    >
                      <div className="flex items-center gap-2">
                        Invoice
                        {sortField === "invoiceNumber" ? (
                          sortDirection === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />
                        ) : (
                          <ArrowUpDown className="h-4 w-4 opacity-50" />
                        )}
                      </div>
                    </TableHead>
                    <TableHead
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleSort("project")}
                    >
                      <div className="flex items-center gap-2">
                        Project
                        {sortField === "project" ? (
                          sortDirection === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />
                        ) : (
                          <ArrowUpDown className="h-4 w-4 opacity-50" />
                        )}
                      </div>
                    </TableHead>
                    <TableHead
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleSort("clientName")}
                    >
                      <div className="flex items-center gap-2">
                        Client
                        {sortField === "clientName" ? (
                          sortDirection === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />
                        ) : (
                          <ArrowUpDown className="h-4 w-4 opacity-50" />
                        )}
                      </div>
                    </TableHead>
                    <TableHead
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleSort("total")}
                    >
                      <div className="flex items-center gap-2">
                        Amount
                        {sortField === "total" ? (
                          sortDirection === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />
                        ) : (
                          <ArrowUpDown className="h-4 w-4 opacity-50" />
                        )}
                      </div>
                    </TableHead>
                    <TableHead
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleSort("status")}
                    >
                      <div className="flex items-center gap-2">
                        Status
                        {sortField === "status" ? (
                          sortDirection === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />
                        ) : (
                          <ArrowUpDown className="h-4 w-4 opacity-50" />
                        )}
                      </div>
                    </TableHead>
                    <TableHead
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleSort("dueDate")}
                    >
                      <div className="flex items-center gap-2">
                        Due Date
                        {sortField === "dueDate" ? (
                          sortDirection === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />
                        ) : (
                          <ArrowUpDown className="h-4 w-4 opacity-50" />
                        )}
                      </div>
                    </TableHead>
                    {/* <TableHead
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleSort("paymentDate")}
                    >
                      <div className="flex items-center gap-2">
                        Payment
                        {sortField === "paymentDate" ? (
                          sortDirection === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />
                        ) : (
                          <ArrowUpDown className="h-4 w-4 opacity-50" />
                        )}
                      </div>
                    </TableHead> */}
                    <TableHead className="w-[50px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedInvoices.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-12 text-muted-foreground">
                        {searchTerm || statusFilter !== "all" || typeFilter !== "all"
                          ? "No invoices match your filters."
                          : "No invoices yet. Create your first invoice to get started."}
                      </TableCell>
                    </TableRow>
                  )}
                  {sortedInvoices.map((invoice) => (
                    <TableRow key={invoice.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">{invoice.invoiceNumber}</div>
                          <div className="text-sm text-muted-foreground">
                            {formatDate(new Date(invoice.issueDate))}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {invoice.project?.id ? (
                          <Link
                            href={`/projects/${invoice.project.id}`}
                            className="font-medium text-blue-600 hover:underline inline-flex items-center gap-1"
                            title={`Open ${invoice.project.name}`}
                          >
                            {invoice.project.name}
                            <ExternalLink className="h-3 w-3 opacity-60" />
                          </Link>
                        ) : (
                          <span className="font-medium text-muted-foreground">No Project</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {invoice.project?.clientName ? (
                          <button
                            type="button"
                            onClick={() => openClientDetail(invoice)}
                            className="text-left group"
                            title={`View ${invoice.project.clientName} details`}
                          >
                            <span className="font-medium text-blue-600 group-hover:text-blue-800 group-hover:underline inline-flex items-center gap-1">
                              {invoice.project.clientName}
                              <ExternalLink className="h-3 w-3 opacity-60" />
                            </span>
                          </button>
                        ) : (invoice as any).clientName ? (
                          <span className="font-medium">{(invoice as any).clientName}</span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div>
                          <div className="font-medium whitespace-nowrap">{formatAmountWithCurrency(Number(invoice.total), invoice.currency)}</div>
                          {(() => {
                            const taxAmount = getInvoiceTaxAmount(invoice)
                            const curr = (invoice.currency || preferences?.currency || "INR").toUpperCase()
                            const isIndia = ["india", "in"].includes((taxConfig?.taxCountry || "").trim().toLowerCase())
                            const hasTax = isIndia && curr === "INR" && taxAmount > 0
                            if (!hasTax) return null
                            return (
                              <span className="block text-[10px] text-muted-foreground font-normal">
                                incl. {taxConfig?.taxType || "GST"}
                              </span>
                            )
                          })()}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={getStatusColor(invoice.status)}>{invoice.status == "partially_paid" ? "Partially Paid" : formatStatus(invoice.status)}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className={`text-sm ${invoice.status === "overdue" ? "text-red-600 font-medium" : ""}`}>
                          {formatDate(new Date(invoice.dueDate))}
                        </div>
                      </TableCell>
                      {/* <TableCell>
                        {invoice.paymentDate ? (
                          <div className="text-sm">
                            <div className="text-green-600 font-medium">
                              {formatDate(invoice.paymentDate)}
                            </div>
                            <div className="text-muted-foreground">{invoice.paymentMethod}</div>
                          </div>
                        ) : (
                          <div className="text-sm text-muted-foreground">Pending</div>
                        )}
                      </TableCell> */}
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => router.push(`/invoices/${invoice.id}`)}>
                              <Eye className="mr-2 h-4 w-4" />
                              View Invoice
                            </DropdownMenuItem>
                            {invoice.status?.toLowerCase() !== "cancelled" && (
                              <>
                                {invoice.status?.toLowerCase() !== "paid" && invoice.status?.toLowerCase() !== "partially_paid" && (
                                  <DropdownMenuItem
                                    onClick={() => router.push(`/invoices/${invoice.id}/edit`)}
                                  >
                                    <Edit className="mr-2 h-4 w-4" />
                                    Edit Invoice
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem onClick={() => handleDownloadPDF(invoice)}>
                                  <Download className="mr-2 h-4 w-4" />
                                  Download PDF
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleDuplicate(invoice.id)}>
                                  <Copy className="mr-2 h-4 w-4" />
                                  Duplicate
                                </DropdownMenuItem>
                                {invoice.status !== "paid" && (
                                  <>
                                    <DropdownMenuItem
                                      onClick={() => {
                                        const remainingAmount = Number(invoice.total) - Number(invoice.receivedAmount || 0)
                                        setPartialPaymentData({
                                          paymentAmount: remainingAmount,
                                          paymentDate: new Date().toISOString().split('T')[0],
                                          paymentMethod: "",
                                          paymentReference: "",
                                          notes: "",
                                        })
                                        setAddPaymentDialog({ open: true, invoice })
                                      }}
                                    >
                                      <CreditCard className="mr-2 h-4 w-4" />
                                      Add Payment
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onClick={() => setMarkPaidDialog({ open: true, invoice })}
                                    >
                                      <CreditCard className="mr-2 h-4 w-4" />
                                      Mark as Paid
                                    </DropdownMenuItem>
                                    {invoice.status?.toLowerCase() !== "partially_paid" && (
                                      <DropdownMenuItem
                                        className="text-destructive focus:text-destructive"
                                        onClick={() => setCancelDialog({ open: true, invoice })}
                                      >
                                        <XCircle className="mr-2 h-4 w-4" />
                                        Cancel Invoice
                                      </DropdownMenuItem>
                                    )}
                                  </>
                                )}
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              </ScrollableTable>
            </>
          )}
        </CardContent>
      </Card>

      {/* Mark as Paid Dialog */}
      <Dialog open={markPaidDialog.open} onOpenChange={(open) => setMarkPaidDialog({ open, invoice: null })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark Invoice as Paid</DialogTitle>
            <DialogDescription>
              Record payment details for invoice {markPaidDialog.invoice?.invoiceNumber}.
              The received amount will be automatically set to the full invoice total ({formatAmountWithCurrency(Number(markPaidDialog.invoice?.total || 0), markPaidDialog.invoice?.currency)}).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="paymentDate">Payment Date</Label>
              <DatePicker
                value={paymentData.paymentDate ? new Date(paymentData.paymentDate + "T12:00:00") : undefined}
                onChange={(d) => setPaymentData({ ...paymentData, paymentDate: d ? d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") : "" })}
                disabled={markingAsPaid ? () => false : undefined}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="paymentMethod">Payment Method</Label>
              <select
                value={paymentData.paymentMethod}
                onChange={(e) => setPaymentData({ ...paymentData, paymentMethod: e.target.value })}
                className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={markingAsPaid}
              >
                <option value="" disabled>Select payment method</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="check">Check</option>
                <option value="cash">Cash</option>
                <option value="credit_card">Credit Card</option>
                <option value="online_payment">Online Payment</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="paymentReference">Payment Reference (Optional)</Label>
              <Input
                id="paymentReference"
                placeholder="Transaction ID, Check number, etc."
                value={paymentData.paymentReference}
                onChange={(e) => setPaymentData({ ...paymentData, paymentReference: e.target.value })}
                disabled={markingAsPaid}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">Notes (Optional)</Label>
              <Textarea
                id="notes"
                placeholder="Additional payment notes..."
                value={paymentData.notes}
                onChange={(e) => setPaymentData({ ...paymentData, notes: e.target.value })}
                disabled={markingAsPaid}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMarkPaidDialog({ open: false, invoice: null })} disabled={markingAsPaid}>
              Cancel
            </Button>
            <Button onClick={handleMarkAsPaid} disabled={!paymentData.paymentMethod || markingAsPaid}>
              {markingAsPaid ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Marking as Paid...
                </>
              ) : (
                "Mark as Paid"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Payment Dialog */}
      <Dialog open={addPaymentDialog.open} onOpenChange={(open) => setAddPaymentDialog({ open, invoice: null })}>
        <DialogContent className="p-0 gap-0 max-h-[90vh] flex flex-col overflow-hidden">
          <div className="px-6 pt-6 pb-4 border-b shrink-0">
            <DialogTitle>Add Payment</DialogTitle>
            <DialogDescription className="mt-1">
              Record a payment for invoice {addPaymentDialog.invoice?.invoiceNumber}.
              Payment will be distributed proportionally across line items.
            </DialogDescription>
            {addPaymentDialog.invoice && (
              <div className="mt-2 p-3 bg-muted/50 rounded-lg space-y-1">
                <div className="flex justify-between text-sm">
                  <span>Invoice Total:</span>
                  <span className="font-medium">{formatAmountWithCurrency(Number(addPaymentDialog.invoice.total), addPaymentDialog.invoice.currency)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>Already Received:</span>
                  <span className="font-medium text-green-600">{formatAmountWithCurrency(Number(addPaymentDialog.invoice.receivedAmount || 0), addPaymentDialog.invoice.currency)}</span>
                </div>
                <div className="flex justify-between text-sm font-medium border-t pt-1">
                  <span>Remaining Balance:</span>
                  <span className="text-orange-600">{formatAmountWithCurrency(Number(addPaymentDialog.invoice.total) - Number(addPaymentDialog.invoice.receivedAmount || 0), addPaymentDialog.invoice.currency)}</span>
                </div>
              </div>
            )}
          </div>
          <div className="px-6 py-4 space-y-4 overflow-y-auto flex-1">
            <div className="space-y-2">
              <Label htmlFor="partialPaymentAmount">Payment Amount</Label>
              <Input
                id="partialPaymentAmount"
                type="number"
                step="0.01"
                min="0.01"
                max={addPaymentDialog.invoice ? Number(addPaymentDialog.invoice.total) - Number(addPaymentDialog.invoice.receivedAmount || 0) : undefined}
                value={partialPaymentData.paymentAmount || ""}
                onChange={(e) => setPartialPaymentData({ ...partialPaymentData, paymentAmount: parseFloat(e.target.value) || 0 })}
                placeholder="Enter payment amount"
                disabled={addingPayment}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="partialPaymentDate">Payment Date</Label>
              <DatePicker
                value={partialPaymentData.paymentDate ? new Date(partialPaymentData.paymentDate + "T12:00:00") : undefined}
                onChange={(d) => setPartialPaymentData({ ...partialPaymentData, paymentDate: d ? d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") : "" })}
                disabled={addingPayment ? () => false : undefined}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="partialPaymentMethod">Payment Method</Label>
              <select
                value={partialPaymentData.paymentMethod}
                onChange={(e) => setPartialPaymentData({ ...partialPaymentData, paymentMethod: e.target.value })}
                className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={addingPayment}
              >
                <option value="" disabled>Select payment method</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="check">Check</option>
                <option value="cash">Cash</option>
                <option value="credit_card">Credit Card</option>
                <option value="online_payment">Online Payment</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="partialPaymentReference">Payment Reference (Optional)</Label>
              <Input
                id="partialPaymentReference"
                placeholder="Transaction ID, Check number, etc."
                value={partialPaymentData.paymentReference}
                onChange={(e) => setPartialPaymentData({ ...partialPaymentData, paymentReference: e.target.value })}
                disabled={addingPayment}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="partialNotes">Notes (Optional)</Label>
              <Textarea
                id="partialNotes"
                placeholder="Additional payment notes..."
                value={partialPaymentData.notes}
                onChange={(e) => setPartialPaymentData({ ...partialPaymentData, notes: e.target.value })}
                disabled={addingPayment}
              />
            </div>
          </div>
          <div className="px-6 py-4 border-t shrink-0 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAddPaymentDialog({ open: false, invoice: null })} disabled={addingPayment}>
              Cancel
            </Button>
            <Button
              onClick={handleAddPayment}
              disabled={!partialPaymentData.paymentMethod || !partialPaymentData.paymentAmount || partialPaymentData.paymentAmount <= 0 || addingPayment}
            >
              {addingPayment ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Recording...
                </>
              ) : (
                "Record Payment"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Cancel Invoice Dialog */}
      <Dialog open={cancelDialog.open} onOpenChange={(open) => { if (!open) setCancelDialog({ open: false, invoice: null }) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Invoice</DialogTitle>
            <DialogDescription>
              Are you sure you want to cancel invoice{" "}
              <span className="font-semibold">{cancelDialog.invoice?.invoiceNumber}</span>?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelDialog({ open: false, invoice: null })} disabled={cancelling}>
              Keep Invoice
            </Button>
            <Button variant="destructive" onClick={handleCancelInvoice} disabled={cancelling}>
              {cancelling ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Cancelling...</> : "Cancel Invoice"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Upgrade Modal */}
      <UpgradeModal
        isOpen={showUpgradeModalState}
        onClose={() => setShowUpgradeModalState(false)}
        featureName="Invoices"
        currentCount={getCurrentCount(FeatureModule.FINANCIAL)}
        limit={getLimit(FeatureModule.FINANCIAL)}
        onUpgrade={() => {
          setShowUpgradeModalState(false)
          showUpgradeModal('Invoices')
        }}
      />
 
      {/* Bulk Upload Error Dialog */}
      <Dialog open={bulkErrorDialog} onOpenChange={setBulkErrorDialog}>
        <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col bg-white dark:bg-card">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600 dark:text-red-400">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              Bulk Upload Failed — {bulkErrors.length} Error{bulkErrors.length !== 1 ? "s" : ""} Found
            </DialogTitle>
            <DialogDescription className="text-sm text-gray-600 dark:text-muted-foreground">
              {bulkErrorSummary}. Fix the issues listed below in your Excel file and re-upload.
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto border rounded-lg divide-y dark:border-border dark:divide-border">
            {Array.from(
              bulkErrors.reduce((map, e) => {
                if (!map.has(e.row)) map.set(e.row, [])
                map.get(e.row)!.push(e.message)
                return map
              }, new Map<number, string[]>())
            )
              .sort(([a], [b]) => a - b)
              .map(([row, messages]) => (
                <div key={row} className="px-4 py-3">
                  <p className="text-xs font-bold text-red-600 dark:text-red-400 mb-1">Row {row}</p>
                  <ul className="space-y-0.5">
                    {messages.map((msg, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-gray-700 dark:text-foreground">
                        <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-red-400 shrink-0 mt-1.5" />
                        {msg}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
          </div>
          <div className="flex items-start gap-2 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 px-4 py-3 text-sm text-red-700 dark:text-red-400">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
            Please download the error report, read each issue carefully, fix your Excel file, then re-upload.
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setBulkErrorDialog(false)} className="w-full sm:w-auto">
              Close
            </Button>
            <Button onClick={handleDownloadBulkErrors} className="w-full sm:w-auto gap-2 bg-red-600 hover:bg-red-700 text-white">
              <Download className="h-4 w-4" />
              Download Error Report
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <InvoiceTypeSelector
        open={isTypeSelectorOpen}
        onClose={() => setIsTypeSelectorOpen(false)}
        onSelect={(type: InvoiceType) => {
          setIsTypeSelectorOpen(false)
          router.push(`/invoices/new?type=${type.toLowerCase()}`)
        }}
      />

      {/* Download Template — type selection */}
      <Dialog open={templateTypeDialog} onOpenChange={setTemplateTypeDialog}>
        <DialogContent className="max-w-sm" onOpenAutoFocus={e => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle>Download Template</DialogTitle>
            <DialogDescription>Choose the invoice type to download the matching Excel template.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            {([
              { type: "PROJECT", label: "Project Invoice", desc: "Linked to a project", icon: <FolderOpen className="h-5 w-5 text-blue-600" /> },
              { type: "INDIVIDUAL", label: "Individual Invoice", desc: "Direct client invoice", icon: <User className="h-5 w-5 text-green-600" /> },
              { type: "SERVICE", label: "Service / AMC Invoice", desc: "Linked to an AMC contract", icon: <Wrench className="h-5 w-5 text-orange-500" /> },
            ] as const).map(({ type, label, desc, icon }) => (
              <button
                key={type}
                onClick={() => handleDownloadTemplate(type)}
                className="flex items-center gap-3 rounded-lg border border-input bg-background px-4 py-3 text-left hover:bg-muted transition-colors"
              >
                <span className="shrink-0">{icon}</span>
                <span>
                  <span className="block font-medium text-sm">{label}</span>
                  <span className="block text-xs text-muted-foreground">{desc}</span>
                </span>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>


      <PlanWarningDialog
        open={isPlanWarningOpen}
        onOpenChange={setIsPlanWarningOpen}
        feature={FeatureModule.FINANCIAL}
        action="create a new invoice"
      />

      {/* Client details dialog — opened from the Client column. Shows the
          full Client record when the project is linked to one; otherwise
          falls back to the denormalized name/email/phone on the project. */}
      <Dialog
        open={clientDetail.open}
        onOpenChange={(open) =>
          setClientDetail((s) => ({ ...s, open, ...(open ? {} : { data: null, error: null, fallback: null }) }))
        }
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 pr-10">
              <User className="h-5 w-5 text-blue-600" />
              {clientDetail.data?.name || clientDetail.fallback?.name || "Client"}
              {clientDetail.data && (
                <Badge
                  className={
                    clientDetail.data.isActive
                      ? "bg-green-100 text-green-800"
                      : "bg-gray-100 text-gray-800"
                  }
                >
                  {clientDetail.data.isActive ? "Active" : "Inactive"}
                </Badge>
              )}
            </DialogTitle>
            {clientDetail.data?.companyName && (
              <DialogDescription className="inline-flex items-center gap-1">
                <Building2 className="h-3.5 w-3.5" />
                {clientDetail.data.companyName}
              </DialogDescription>
            )}
            {!clientDetail.data && !clientDetail.loading && (
              <DialogDescription>
                Contact information from the project record.
              </DialogDescription>
            )}
          </DialogHeader>

          {clientDetail.loading ? (
            <div className="py-10 flex justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : (() => {
            const email = clientDetail.data?.email ?? clientDetail.fallback?.email ?? null
            const phone = clientDetail.data?.phone ?? clientDetail.fallback?.phone ?? null
            const address = clientDetail.data?.address ?? null
            const notes = clientDetail.data?.notes ?? null

            const hasAny = email || phone || address || notes
            if (!hasAny) {
              return (
                <div className="py-6 text-center text-sm text-muted-foreground">
                  No contact details on file for this client.
                </div>
              )
            }

            return (
              <div className="space-y-3 text-sm">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {email && (
                    <a
                      href={`mailto:${email}`}
                      className="inline-flex items-center gap-2 text-blue-600 hover:underline break-all"
                    >
                      <Mail className="h-4 w-4 flex-shrink-0" />
                      {email}
                    </a>
                  )}
                  {phone && (
                    <a
                      href={`tel:${phone}`}
                      className="inline-flex items-center gap-2 text-blue-600 hover:underline"
                    >
                      <Phone className="h-4 w-4 flex-shrink-0" />
                      {phone}
                    </a>
                  )}
                </div>

                {address && (
                  <div className="inline-flex items-start gap-2">
                    <MapPin className="h-4 w-4 mt-0.5 text-muted-foreground flex-shrink-0" />
                    <div className="whitespace-pre-wrap">{address}</div>
                  </div>
                )}

                {notes && (
                  <div className="border-t pt-3">
                    <div className="inline-flex items-center gap-1 text-xs uppercase tracking-wide text-muted-foreground mb-1">
                      <StickyNote className="h-3.5 w-3.5" />
                      Notes
                    </div>
                    <p className="text-sm whitespace-pre-wrap">{notes}</p>
                  </div>
                )}
              </div>
            )
          })()}

          <DialogFooter className="flex flex-row sm:justify-between gap-2">
            {clientDetail.data?.id && (
              <Link
                href={`/projects?search=${encodeURIComponent(clientDetail.data.name || "")}`}
                className="text-sm text-blue-600 hover:underline inline-flex items-center gap-1"
                onClick={() =>
                  setClientDetail((s) => ({ ...s, open: false }))
                }
              >
                <ExternalLink className="h-3.5 w-3.5" />
                View their projects
              </Link>
            )}
            <Button
              variant="outline"
              onClick={() =>
                setClientDetail({ open: false, loading: false, error: null, data: null, fallback: null })
              }
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
