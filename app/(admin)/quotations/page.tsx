"use client"

import React, { useState, useEffect, useCallback } from "react"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "sonner"
import { PaginationControls } from "@/components/ui/pagination-controls"
import { LoadingSkeleton } from "@/components/ui/loading-skeleton"
import {
  Plus,
  Search,
  Filter,
  MoreHorizontal,
  Eye,
  Download,
  Trash2,
  FileText,
  Pencil,
  Send,
  X,
} from "lucide-react"
import { useDebounce } from "@/hooks/use-debounce"
import { useFeatureLimits } from "@/hooks/use-feature-limits"
import { FeatureModule } from "@/lib/enums/feature-module"
import { UpgradeModal } from "@/components/upgrade-modal"
import { useSubscription } from "@/hooks/use-subscription"
import { isSubscriptionActive } from "@/lib/utils/subscription-utils"
import { PlanWarningDialog } from "@/components/plan-warning-dialog"
import { ConfirmDialog } from "@/components/common/ConfirmDialog"
import Link from "next/link"
import { useRouter } from "next/navigation"
import api from "@/lib/axios"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { DatePicker } from "@/components/ui/date-picker"
import { CURRENCIES } from "@/lib/constants/preferences"
import { TaxBadge } from "@/components/ui/tax-badge"
import { generateQuotationPDF, type QuotationPDFData } from "@/lib/utils/quotation-pdf"
import { ScrollableTable } from "@/components/ui/scrollable-table"

interface QuotationItem {
  id: string
  description: string
  quantity: number
  unitPrice: number
  total: number
  section?: string | null
}

interface Quotation {
  id: string
  quotationNumber: string
  clientName: string
  clientEmail?: string
  clientPhone?: string
  clientCompany?: string
  clientAddress?: string
  quotationDate: string
  dueDate: string
  paymentTerms?: string
  currency?: string
  budget?: number
  subtotal: number
  tax: number
  taxRate: number
  total: number
  notes?: string
  termsAndConditions?: string
  status: string
  createdAt: string
  enquiry?: {
    enquiryNumber: string
    projectType: string
    budget?: number
  } | null
  items?: QuotationItem[]
  company?: {
    name?: string
    email?: string
    phone?: string
    address?: string
    city?: string
    state?: string
    website?: string
    logoUrl?: string
    taxRegistrationNumber?: string
  } | null
  creator?: {
    firstName: string
    lastName: string
  } | null
}

const STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  draft: {
    label: "Draft",
    className: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200",
  },
  sent: {
    label: "Sent",
    className: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  },
  accepted: {
    label: "Accepted",
    className: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  },
  rejected: {
    label: "Rejected",
    className: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  },
}

export default function QuotationsPage() {
  const router = useRouter()
  const { preferences, formatDate } = usePreferences()

  const formatAmountWithCurrency = (amount: number, currencyCode?: string | null) => {
    const code = currencyCode || preferences?.currency || "INR"
    const curr = CURRENCIES.find((c) => c.value === code)
    const symbol = curr?.symbol || "₹"
    const locale = code === "INR" ? "en-IN" : "en-US"
    return `${symbol}${Number(amount).toLocaleString(locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`
  }

  const [quotations, setQuotations] = useState<Quotation[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const debouncedSearch = useDebounce(searchTerm, 500)
  const [dateFrom, setDateFrom] = useState<Date | undefined>(undefined)
  const [dateTo, setDateTo] = useState<Date | undefined>(undefined)
  const [statusFilter, setStatusFilter] = useState("all")
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalCount, setTotalCount] = useState(0)
  const [limit, setLimit] = useState(10)

  const [taxConfig, setTaxConfig] = useState<any>(null)
  const [showFilters, setShowFilters] = useState(false)
  const [deleteDialog, setDeleteDialog] = useState<{ open: boolean; quotation: Quotation | null }>({
    open: false,
    quotation: null,
  })
  const [deleting, setDeleting] = useState(false)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [publishingId, setPublishingId] = useState<string | null>(null)
  const [noBudgetDialog, setNoBudgetDialog] = useState<{ open: boolean; quotation: Quotation | null }>({ open: false, quotation: null })

  const { canCreate, showUpgradeModal, loading: limitsLoading } = useFeatureLimits()
  const [showUpgradeModalState, setShowUpgradeModalState] = useState(false)
  const { subscription } = useSubscription()
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false)

  const fetchQuotations = useCallback(async () => {
    try {
      setLoading(true)
      const dateFromStr = dateFrom ? dateFrom.getFullYear()+"-"+String(dateFrom.getMonth()+1).padStart(2,"0")+"-"+String(dateFrom.getDate()).padStart(2,"0") : ""
      const dateToStr = dateTo ? dateTo.getFullYear()+"-"+String(dateTo.getMonth()+1).padStart(2,"0")+"-"+String(dateTo.getDate()).padStart(2,"0") : ""
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        ...(debouncedSearch && { search: debouncedSearch }),
        ...(dateFromStr && { dateFrom: dateFromStr }),
        ...(dateToStr && { dateTo: dateToStr }),
        ...(statusFilter !== "all" && { status: statusFilter }),
      })

      const response = await api.get(`/api/quotations?${params.toString()}`)
      if (response.data.success) {
        setQuotations(response.data.data.quotations)
        setTotalPages(response.data.data.pagination.totalPages)
        setTotalCount(response.data.data.pagination.total)
      }
    } catch (error) {
      toast.error("Failed to load quotations")
    } finally {
      setLoading(false)
    }
  }, [page, limit, debouncedSearch, dateFrom, dateTo, statusFilter])

  useEffect(() => {
    fetchQuotations()
    api.get("/api/company/tax-config", { suppressErrorToast: true } as any)
      .then(r => { if (r.data.success) setTaxConfig(r.data.data) })
      .catch(() => {})
  }, [fetchQuotations])

  // Reset page when filters change
  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, dateFrom, dateTo, statusFilter])

  const handleCreateNew = async () => {
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true)
      return
    }
    if (!limitsLoading && !(await canCreate(FeatureModule.ENQUIRIES))) {
      setShowUpgradeModalState(true)
      return
    }
    router.push("/quotations/new")
  }

  const handleDownloadPDF = async (quotation: Quotation) => {
    setDownloadingId(quotation.id)
    try {
      // Fetch full quotation with items
      const response = await api.get(`/api/quotations/${quotation.id}`, {
        suppressErrorToast: true,
      } as any)

      if (!response.data.success) {
        toast.error("Failed to fetch quotation details")
        return
      }

      const full: Quotation = response.data.data

      const pdfData: QuotationPDFData = {
        quotationNumber: full.quotationNumber,
        quotationDate: full.quotationDate,
        dueDate: full.dueDate,
        paymentTerms: full.paymentTerms,
        currency: full.currency,
        clientName: full.clientName,
        clientEmail: full.clientEmail,
        clientPhone: full.clientPhone,
        clientCompany: full.clientCompany,
        clientAddress: full.clientAddress,
        budget: full.budget ? Number(full.budget) : undefined,
        enquiry: full.enquiry
          ? {
              enquiryNumber: full.enquiry.enquiryNumber,
              projectType: full.enquiry.projectType,
            }
          : null,
        items: (full.items || []).map((item) => ({
          description: item.description,
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
          total: Number(item.total),
          section: item.section || undefined,
        })),
        subtotal: Number(full.subtotal),
        tax: Number(full.tax),
        taxRate: Number(full.taxRate),
        total: Number(full.total),
        notes: full.notes,
        termsAndConditions: full.termsAndConditions,
        company: full.company,
        preparedBy: full.creator
          ? `${full.creator.firstName} ${full.creator.lastName}`.trim()
          : undefined,
        dateFormat: preferences.dateFormat,
      }

      await generateQuotationPDF(pdfData)
      toast.success("PDF downloaded successfully")
    } catch (error) {
      toast.error("Failed to generate PDF")
    } finally {
      setDownloadingId(null)
    }
  }

  const doPublish = async (quotation: Quotation) => {
    setPublishingId(quotation.id)
    try {
      const response = await api.post(`/api/quotations/${quotation.id}/publish`)
      if (response.data.success) {
        toast.success(`${quotation.quotationNumber} published successfully`)
        setQuotations((prev) => prev.map((q) => q.id === quotation.id ? { ...q, status: "sent" } : q))
      } else {
        toast.error(response.data.error || "Failed to publish quotation")
      }
    } catch {
      toast.error("Failed to publish quotation")
    } finally {
      setPublishingId(null)
    }
  }

  const handlePublish = (quotation: Quotation) => {
    const budget = Number(quotation.budget) || 0
    const total = Number(quotation.total) || 0

    if (budget > 0 && total > budget) {
      toast.error(`Items total (${formatAmountWithCurrency(total, quotation.currency)}) exceeds budget (${formatAmountWithCurrency(budget, quotation.currency)}). Please edit the quotation to fix this.`)
      return
    }

    if (!budget || budget === 0) {
      setNoBudgetDialog({ open: true, quotation })
      return
    }

    doPublish(quotation)
  }

  const handleDeleteConfirm = async () => {
    if (!deleteDialog.quotation) return
    try {
      setDeleting(true)
      const response = await api.post(`/api/quotations/${deleteDialog.quotation.id}`)
      if (response.data.success) {
        toast.success("Quotation deleted successfully")
        setDeleteDialog({ open: false, quotation: null })
        fetchQuotations()
      } else {
        toast.error(response.data.error || "Failed to delete quotation")
      }
    } catch (error) {
      toast.error("Failed to delete quotation")
    } finally {
      setDeleting(false)
    }
  }

  const getStatusBadge = (status: string) => {
    const config = STATUS_CONFIG[status] || STATUS_CONFIG.draft
    return <Badge className={`text-xs font-medium ${config.className}`}>{config.label}</Badge>
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold tracking-tight text-foreground">Quotations</h1>
            <PageInfoTooltip pageKey="quotations" />
          </div>
          <p className="text-muted-foreground">Manage and track client quotations</p>
        </div>
        <Button onClick={handleCreateNew} className="flex items-center gap-2">
          <Plus className="h-4 w-4" />
          Create Quotation
        </Button>
      </div>

      {/* Status Tabs */}
      <div className="flex items-center border-b border-border">
        {[
          { value: "all",   label: "All" },
          { value: "draft", label: "Draft" },
          { value: "sent",  label: "Published" },
        ].map((tab) => (
          <button
            key={tab.value}
            onClick={() => { setStatusFilter(tab.value); setPage(1) }}
            className={`px-5 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px ${
              statusFilter === tab.value
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <Card className="bg-card border-border">
        <CardContent className="pt-6">
          {/* Search + Filter button row */}
          <div className="flex gap-3 items-center">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by quotation number or client..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 bg-background border-border"
              />
            </div>
            <Button
              variant="outline"
              onClick={() => setShowFilters(!showFilters)}
              className="gap-2 border-border"
            >
              <Filter className="h-4 w-4" />
              Filter
              {(() => {
                const count = [statusFilter !== "all", !!dateFrom, !!dateTo].filter(Boolean).length
                return count > 0 ? (
                  <span className="ml-1 flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-[11px] font-medium text-white">
                    {count}
                  </span>
                ) : null
              })()}
            </Button>
          </div>

          {/* Expandable filter panel */}
          {showFilters && (
            <div className="mt-4 pt-4 border-t border-border">
              <div className="flex flex-wrap items-end gap-3 [&>div]:flex [&>div]:flex-col [&>div]:justify-end">
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">Status</Label>
                  <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1) }}>
                    <SelectTrigger className="bg-background border-border text-foreground w-44 h-9">
                      <SelectValue placeholder="All Statuses" />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-border">
                      <SelectItem value="all" className="text-foreground hover:bg-accent">All Statuses</SelectItem>
                      <SelectItem value="draft" className="text-foreground hover:bg-accent">Draft</SelectItem>
                      <SelectItem value="sent" className="text-foreground hover:bg-accent">Sent</SelectItem>
                      <SelectItem value="accepted" className="text-foreground hover:bg-accent">Accepted</SelectItem>
                      <SelectItem value="rejected" className="text-foreground hover:bg-accent">Rejected</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">From</Label>
                  <DatePicker
                    value={dateFrom}
                    onChange={(d) => { setDateFrom(d); setPage(1) }}
                    disabled={dateTo ? (d) => d > dateTo : undefined}
                    buttonClassName="w-44 h-9 text-sm"
                    fullWidth={false}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">To</Label>
                  <DatePicker
                    value={dateTo}
                    onChange={(d) => { setDateTo(d); setPage(1) }}
                    disabled={dateFrom ? (d) => d < dateFrom : undefined}
                    buttonClassName="w-44 h-9 text-sm"
                    fullWidth={false}
                  />
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => { setSearchTerm(""); setStatusFilter("all"); setDateFrom(undefined); setDateTo(undefined); setPage(1) }}
                  className="h-9 gap-2 border-border text-muted-foreground hover:bg-accent"
                >
                  <X className="h-3.5 w-3.5" />
                  Clear Filters
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="text-foreground">
            Quotations
            {totalCount > 0 && (
              <span className="ml-2 text-sm font-normal text-muted-foreground">({totalCount} total)</span>
            )}
          </CardTitle>
          <CardDescription className="text-muted-foreground">
            All client quotations for your company
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <LoadingSkeleton />
          ) : quotations.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <FileText className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold text-foreground">No quotations found</h3>
              <p className="text-muted-foreground mt-1 mb-4">
                {searchTerm || dateFrom || dateTo || statusFilter !== "all"
                  ? "Try adjusting your filters"
                  : "Create your first quotation to get started"}
              </p>
              {!searchTerm && !dateFrom && !dateTo && statusFilter === "all" && (
                <Button onClick={handleCreateNew}>
                  <Plus className="mr-2 h-4 w-4" />
                  Create Quotation
                </Button>
              )}
            </div>
          ) : (
            <>
              <ScrollableTable>
                <Table className="min-w-[900px]">
                  <TableHeader>
                    <TableRow className="border-border hover:bg-muted/50">
                      <TableHead className="text-muted-foreground">Quotation #</TableHead>
                      <TableHead className="text-muted-foreground">Enquiry</TableHead>
                      <TableHead className="text-muted-foreground">Client</TableHead>
                      <TableHead className="text-muted-foreground">Status</TableHead>
                      <TableHead className="text-muted-foreground text-right">Amount</TableHead>
                      <TableHead className="text-muted-foreground">Created Date</TableHead>
                      <TableHead className="text-muted-foreground">Due Date</TableHead>
                      <TableHead className="text-muted-foreground text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {quotations.map((quotation) => (
                      <TableRow
                        key={quotation.id}
                        className="border-border hover:bg-muted/50 transition-colors"
                      >
                        <TableCell className="font-medium text-foreground">
                          {quotation.quotationNumber}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {quotation.enquiry ? (
                            <div>
                              <p className="font-medium text-foreground text-xs">
                                {quotation.enquiry.enquiryNumber}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {quotation.enquiry.projectType}
                              </p>
                            </div>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium text-foreground">{quotation.clientName}</p>
                            {quotation.clientEmail && (
                              <p className="text-xs text-muted-foreground">{quotation.clientEmail}</p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {getStatusBadge(quotation.status)}
                        </TableCell>
                        <TableCell className="text-right font-medium text-foreground">
                          {(() => {
                            const curr = (quotation.currency || preferences?.currency || "INR").toUpperCase()
                            const isIndia = ["india", "in"].includes((taxConfig?.taxCountry || "").trim().toLowerCase())
                            const hasTax = isIndia && curr === "INR" && Number(quotation.tax) > 0
                            return (
                              <div className="whitespace-nowrap">
                                {formatAmountWithCurrency(Number(quotation.total), quotation.currency)}
                                {hasTax && (
                                  <span className="block text-[10px] text-muted-foreground font-normal">
                                    incl. {taxConfig?.taxType || "GST"}
                                  </span>
                                )}
                              </div>
                            )
                          })()}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {formatDate(quotation.createdAt)}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {formatDate(quotation.dueDate)}
                        </TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm" className="h-8 w-8 p-0 hover:bg-accent">
                                <MoreHorizontal className="h-4 w-4" />
                                <span className="sr-only">Open menu</span>
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="bg-card border-border">
                              <DropdownMenuItem asChild className="hover:bg-accent cursor-pointer">
                                <Link href={`/quotations/${quotation.id}`} className="flex items-center gap-2">
                                  <Eye className="h-4 w-4" />
                                  View Details
                                </Link>
                              </DropdownMenuItem>
                              {quotation.status === "draft" && (
                                <>
                                  <DropdownMenuItem asChild className="hover:bg-accent cursor-pointer">
                                    <Link href={`/quotations/${quotation.id}/edit`} className="flex items-center gap-2">
                                      <Pencil className="h-4 w-4" />
                                      Edit Draft
                                    </Link>
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handlePublish(quotation)}
                                    disabled={publishingId === quotation.id}
                                    className="hover:bg-accent cursor-pointer flex items-center gap-2 text-green-700 dark:text-green-400"
                                  >
                                    <Send className="h-4 w-4" />
                                    {publishingId === quotation.id ? "Publishing..." : "Publish"}
                                  </DropdownMenuItem>
                                </>
                              )}
                              <DropdownMenuItem
                                onClick={() => handleDownloadPDF(quotation)}
                                disabled={downloadingId === quotation.id}
                                className="hover:bg-accent cursor-pointer flex items-center gap-2"
                              >
                                <Download className="h-4 w-4" />
                                {downloadingId === quotation.id ? "Generating..." : "Download PDF"}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => setDeleteDialog({ open: true, quotation })}
                                className="hover:bg-accent cursor-pointer flex items-center gap-2 text-red-600 dark:text-red-400"
                              >
                                <Trash2 className="h-4 w-4" />
                                Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollableTable>

              {totalCount > 0 && (
                <div className="mt-4">
                  <PaginationControls
                    currentPage={page}
                    totalPages={totalPages}
                    totalItems={totalCount}
                    pageSize={limit}
                    onPageChange={setPage}
                    onPageSizeChange={(newSize) => { setLimit(newSize); setPage(1) }}
                  />
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={deleteDialog.open}
        onClose={() => setDeleteDialog({ open: false, quotation: null })}
        title="Delete Quotation"
        description={`Are you sure you want to delete quotation ${deleteDialog.quotation?.quotationNumber}? This action cannot be undone.`}
        confirmLabel="Delete"
        onConfirm={handleDeleteConfirm}
        loading={deleting}
        variant="destructive"
      />

      {/* No Budget Confirmation Dialog */}
      <Dialog open={noBudgetDialog.open} onOpenChange={(o) => { if (!o) setNoBudgetDialog({ open: false, quotation: null }) }}>
        <DialogContent className="bg-card border-border max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
                <span className="text-amber-600 text-xl">⚠</span>
              </div>
              <DialogTitle className="text-foreground text-lg">No Budget Set</DialogTitle>
            </div>
            <DialogDescription asChild>
              <div className="text-sm text-muted-foreground space-y-3 pt-1">
                <p>You are publishing this quotation without a budget set.</p>
                <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Total Budget</span>
                    <span className="font-semibold text-foreground">{formatAmountWithCurrency(0, noBudgetDialog.quotation?.currency)}</span>
                  </div>
                  <div className="flex justify-between text-sm border-t border-border pt-2">
                    <span className="text-muted-foreground">Items Total</span>
                    <span className="font-semibold text-foreground">{formatAmountWithCurrency(Number(noBudgetDialog.quotation?.total) || 0, noBudgetDialog.quotation?.currency)}</span>
                  </div>
                </div>
                <p>Do you still want to publish this quotation?</p>
              </div>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setNoBudgetDialog({ open: false, quotation: null })} className="border-border text-foreground">
              No, Go Back
            </Button>
            <Button onClick={() => {
              const q = noBudgetDialog.quotation
              setNoBudgetDialog({ open: false, quotation: null })
              if (q) doPublish(q)
            }}>
              Yes, Publish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <UpgradeModal
        isOpen={showUpgradeModalState}
        onClose={() => setShowUpgradeModalState(false)}
        featureName="Quotations"
        currentCount={0}
        limit={null}
        onUpgrade={() => setShowUpgradeModalState(false)}
      />

      <PlanWarningDialog
        open={isPlanWarningOpen}
        onOpenChange={setIsPlanWarningOpen}
        feature={FeatureModule.ENQUIRIES}
        action="create a new quotation"
      />
    </div>
  )
}
