"use client"

import React, { useState, useEffect } from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"

import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ScrollableTable } from "@/components/ui/scrollable-table"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { toast } from "sonner"
import { LoadingSkeleton } from "@/components/ui/loading-skeleton"
import {
  Search,
  Plus,
  Download,
  Upload,
  Loader2,
  MoreHorizontal,
  Edit,
  Eye,
  Trash2,
  Users,
  X,
  Mail,
  Phone,
  MapPin,
  ChevronUp,
  ChevronDown,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from "lucide-react"
import { supplierService, type Supplier } from "@/lib/services/supplier.service"
import { createSupplierInputSchema, updateSupplierInputSchema, type CreateSupplierInput, type UpdateSupplierInput } from "@/lib/validations/supplier.validation"
import PhoneInput from "@/components/common/PhoneInput"
import { detectCountryFromPhone } from "@/lib/utils/phone-validation"
import { useAuth } from "@/contexts/AuthContext"
import { z } from "zod"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { useFeatureLimits } from "@/hooks/use-feature-limits"
import { useDebounce } from "@/hooks/use-debounce"
import { FeatureModule } from "@/lib/enums/feature-module"
import { UpgradeModal } from "@/components/upgrade-modal"
import { useSubscription } from "@/hooks/use-subscription"
import { PlanWarningDialog } from "@/components/plan-warning-dialog"
import { isSubscriptionActive } from "@/lib/utils/subscription-utils"
import { useSearchParams, useRouter, usePathname } from "next/navigation"
import api from "@/lib/axios"
import { AddPaymentTermModal } from "@/components/common/AddPaymentTermModal"

const CATEGORIES = ["AC Systems", "Ductwork", "Controls", "Equipment", "Materials", "Tools", "Hardware"]

export default function SuppliersPage() {
  const { formatCurrency, formatDate } = useFormatting()
  const { user } = useAuth()
  const defaultPhoneCountry = user?.phone
    ? (detectCountryFromPhone(user.phone) ?? undefined)
    : undefined

  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [loading, setLoading] = useState(true)
  const [tableLoading, setTableLoading] = useState(false)
  const isInitialLoadRef = React.useRef(true)
  const filterChangeRef = React.useRef(false)
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const [searchTerm, setSearchTerm] = useState(() => searchParams.get("search") ?? "")

  const clearSearchParam = () => {
    if (searchParams.get("search")) {
      router.replace(pathname, { scroll: false })
    }
  }
  const debouncedSearch = useDebounce(searchTerm, 500)
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")
  // Sorting states
  const [sortField, setSortField] = useState<keyof Supplier | null>(null)
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc")

  // Pagination
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalCount, setTotalCount] = useState(0)
  const [pageSize] = useState(20)
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    totalCount: 0,
    totalPages: 0,
    hasNext: false,
    hasPrev: false,
  })

  // Dialog states
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)

  // Selected supplier
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null)

  // Feature limits
  // Feature limits
  const { canCreate, getCurrentCount, getLimit, showUpgradeModal, loading: limitsLoading } = useFeatureLimits()
  const [showUpgradeModalState, setShowUpgradeModalState] = useState(false)

  const { subscription } = useSubscription()
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false)

  // Bulk upload states
  const [templateLoading, setTemplateLoading] = useState(false)
  const [bulkUploadLoading, setBulkUploadLoading] = useState(false)
  const bulkUploadInputRef = React.useRef<HTMLInputElement>(null)
  const [bulkErrorDialog, setBulkErrorDialog] = useState(false)
  const [bulkErrors, setBulkErrors] = useState<Array<{ row: number; message: string }>>([])
  const [bulkErrorSummary, setBulkErrorSummary] = useState("")

  // React Hook Form for create supplier
  const createForm = useForm<CreateSupplierInput>({
    resolver: zodResolver(createSupplierInputSchema),
    defaultValues: {
      name: "",
      contactPerson: "",
      email: "",
      phone: "",
      address: "",
      city: "",
      state: "",
      zipCode: "",
      category: "",
      paymentTerms: "",
      notes: "",
    },
  })

  // React Hook Form for edit supplier
  const editForm = useForm<UpdateSupplierInput>({
    resolver: zodResolver(updateSupplierInputSchema),
    defaultValues: {
      name: "",
      contactPerson: "",
      email: "",
      phone: "",
      address: "",
      city: "",
      state: "",
      zipCode: "",
      category: "",
      paymentTerms: "",
      notes: "",
      status: "active",
    },
  })

  const [isSubmitting, setIsSubmitting] = useState(false)

  // Payment terms dynamic state
  const [paymentTermsList, setPaymentTermsList] = useState<{ id: string; label: string; days: number }[]>([])
  const [showAddTermModal, setShowAddTermModal] = useState(false)
  const [addTermTarget, setAddTermTarget] = useState<"create" | "edit" | null>(null)

  useEffect(() => {
    api.get("/api/payment-terms", { suppressErrorToast: true }).then(res => setPaymentTermsList(res.data.data || [])).catch(() => {})
  }, [])

  // Inject deleted term as ghost entry so saved value stays visible in edit dropdown
  const watchedEditPaymentTerms = editForm.watch("paymentTerms")
  useEffect(() => {
    const saved = watchedEditPaymentTerms
    if (!saved) return
    setPaymentTermsList(prev => {
      if (prev.some(t => t.label === saved)) return prev
      return [{ id: `__ghost__${saved}`, label: saved, days: 0 }, ...prev]
    })
  }, [watchedEditPaymentTerms])

  // Fetch suppliers
  const fetchSuppliers = async (page = currentPage, limit = pageSize, isInitial = false) => {
    try {
      // Use full page loading only for initial load
      if (isInitial || isInitialLoadRef.current) {
        setLoading(true)
        setTableLoading(false)
        isInitialLoadRef.current = false
      } else {
        // Use table loading for filtering and pagination
        setTableLoading(true)
        setLoading(false)
      }

      const response: any = await supplierService.getSuppliers({
        page: page.toString(),
        limit: limit.toString(),
        search: debouncedSearch || undefined,
        category: categoryFilter !== "all" ? categoryFilter : undefined,
        status: statusFilter !== "all" ? (statusFilter as any) : undefined,
        sortBy: sortField === "name" ? "name" : sortField === "createdAt" ? "createdAt" : undefined,
        sortOrder: sortField ? sortDirection : undefined,
      } as any)

      if (response?.success) {
        setSuppliers(response.data.data.suppliers)
        setPagination(response.data.data.pagination)
        setTotalPages(response.data.data.pagination.totalPages)
        setTotalCount(response.data.data.pagination.totalCount)
      } else {
        toast.error(response?.message || response?.error || "Failed to fetch suppliers")
      }
    } catch (error) {
      console.error("Fetch suppliers error:", error)
      toast.error("Failed to fetch suppliers")
    } finally {
      setLoading(false)
      setTableLoading(false)
    }
  }

  // Load suppliers when filters or sorting change (reset to page 1)
  useEffect(() => {
    if (isInitialLoadRef.current) {
      fetchSuppliers(1, pageSize, true)
    } else {
      // Mark that this is a filter change, not a pagination change
      filterChangeRef.current = true
      // Reset to page 1 when filters or sorting change
      setCurrentPage(1)
      // Fetch with page 1 directly
      fetchSuppliers(1, pageSize, false)
    }
  }, [debouncedSearch, categoryFilter, statusFilter, sortField, sortDirection])

  // Handle pagination changes separately (only when page number changes, not filters)
  useEffect(() => {
    if (!isInitialLoadRef.current && currentPage > 0 && !filterChangeRef.current) {
      fetchSuppliers(currentPage, pageSize, false)
    }
    // Reset the filter change flag after handling
    filterChangeRef.current = false
  }, [currentPage])

  const getStatusBadge = (status: string) => {
    const variants = {
      active: "default",
      inactive: "secondary",
      pending: "outline",
    } as const

    const colors = {
      active: "bg-green-100 text-green-800",
      inactive: "bg-gray-100 text-gray-800",
      pending: "bg-yellow-100 text-yellow-800",
    }

    return (
      <Badge variant={variants[status as keyof typeof variants]} className={colors[status as keyof typeof colors]}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </Badge>
    )
  }


  // Download Excel template
  const handleDownloadTemplate = async () => {
    try {
      setTemplateLoading(true)
      const res = await fetch("/api/suppliers/template", { credentials: "include" })
      if (!res.ok) throw new Error("Failed to download template")
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = "suppliers_template.xlsx"
      a.click()
      URL.revokeObjectURL(url)
      toast.success("Template downloaded")
    } catch {
      toast.error("Failed to download template")
    } finally {
      setTemplateLoading(false)
    }
  }

  // Bulk upload Excel
  const handleBulkUploadClick = () => {
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true)
      return
    }
    const input = bulkUploadInputRef.current
    if (!input) return
    setTimeout(() => {
      input.click()
    }, 0)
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

    if (!(await canCreate(FeatureModule.SUPPLIERS))) {
      setShowUpgradeModalState(true)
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
      const res = await fetch("/api/suppliers/bulk-upload", {
        method: "POST",
        credentials: "include",
        body: formData,
        signal: controller.signal,
      })
      clearTimeout(timeoutId)
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        if (res.status === 403 && data?.data?.limit !== undefined) {
          setShowUpgradeModalState(true)
          toast.error("Suppliers limit reached")
          return
        }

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
      fetchSuppliers(1, pageSize, false)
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
    lines.push("  BULK UPLOAD ERROR REPORT — SUPPLIERS")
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

  // Handle add supplier button click with limit check
  const handleAddSupplierClick = async () => {
    // Check for subscription expiry first
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true)
      return
    }

    if (!(await canCreate(FeatureModule.SUPPLIERS))) {
      setShowUpgradeModalState(true)
      return
    }
    // Reset form and clear errors before opening dialog
    createForm.reset({
      name: "",
      contactPerson: "",
      email: "",
      phone: "",
      address: "",
      city: "",
      state: "",
      zipCode: "",
      category: "",
      paymentTerms: "",
      notes: "",
    })
    createForm.clearErrors()
    setIsAddDialogOpen(true)
  }

  // Handle add supplier
  const handleAddSupplier = async (data: CreateSupplierInput) => {
    if (!(await canCreate(FeatureModule.SUPPLIERS))) {
      setShowUpgradeModalState(true)
      return
    }

    setIsSubmitting(true)
    try {
      // Transform data to match API expectations
      const transformedData = {
        ...data,
        address: data.address?.trim() || undefined,
        city: data.city?.trim() || undefined,
        state: data.state?.trim() || undefined,
        zipCode: data.zipCode?.trim() || undefined,
        category: data.category?.trim() || undefined,
        paymentTerms: data.paymentTerms?.trim() || undefined,
        notes: data.notes?.trim() || undefined,
      }

      const response: any = await supplierService.createSupplier(transformedData)
      if (!response?.success) {
        toast.error(response?.message || response?.error || "Failed to create supplier")
        return
      }
      // Reset form and clear errors before closing
      createForm.reset({
        name: "",
        contactPerson: "",
        email: "",
        phone: "",
        address: "",
        city: "",
        state: "",
        zipCode: "",
        category: "",
        paymentTerms: "",
        notes: "",
      })
      createForm.clearErrors()
      setIsAddDialogOpen(false)
      toast.success(response?.message || "Supplier created successfully")
      fetchSuppliers() // Refresh the list
    } catch (error) {
      toast.error("Failed to create supplier")
    } finally {
      setIsSubmitting(false)
    }
  }

  // Handle edit supplier
  const handleEditSupplier = (supplier: Supplier) => {
    setSelectedSupplier(supplier)
    editForm.reset({
      name: supplier.name,
      contactPerson: supplier.contactPerson,
      email: supplier.email,
      phone: supplier.phone,
      address: supplier.address || "",
      city: supplier.city || "",
      state: supplier.state || "",
      zipCode: supplier.zipCode || "",
      category: supplier.category || "",
      paymentTerms: supplier.paymentTerms || "",
      notes: supplier.notes || "",
      status: supplier.status,
    })
    setIsEditDialogOpen(true)
  }

  // Handle save edited supplier
  const handleSaveEditedSupplier = async (data: UpdateSupplierInput) => {
    if (!selectedSupplier) return

    setIsSubmitting(true)
    try {
      // Transform data to match API expectations
      const transformedData = {
        ...data,
        address: data.address?.trim() || undefined,
        city: data.city?.trim() || undefined,
        state: data.state?.trim() || undefined,
        zipCode: data.zipCode?.trim() || undefined,
        category: data.category?.trim() || undefined,
        paymentTerms: data.paymentTerms?.trim() || undefined,
        notes: data.notes?.trim() || undefined,
      }

      const response: any = await supplierService.updateSupplier(selectedSupplier.id, transformedData)
      if (!response?.success) {
        toast.error(response?.message || response?.error || "Failed to update supplier")
        return
      }
      // Refresh from server to avoid shape mismatches
      await fetchSuppliers()
      setIsEditDialogOpen(false)
      setSelectedSupplier(null)
      editForm.reset()
      toast.success(response?.message || "Supplier updated successfully")
    } catch (error) {
      toast.error("Failed to update supplier")
    } finally {
      setIsSubmitting(false)
    }
  }

  // Handle view supplier
  const handleViewSupplier = (supplier: Supplier) => {
    setSelectedSupplier(supplier)
    setIsViewDialogOpen(true)
  }

  // Handle delete supplier
  const handleDeleteSupplier = (supplier: Supplier) => {
    setSelectedSupplier(supplier)
    setIsDeleteDialogOpen(true)
  }

  // Confirm delete
  const handleConfirmDelete = async () => {
    if (!selectedSupplier) return

    setIsSubmitting(true)
    try {
      const response: any = await supplierService.deleteSupplier(selectedSupplier.id)
      if (!response?.success) {
        toast.error(response?.message || response?.error || "Failed to delete supplier")
        return
      }
      setSuppliers(suppliers.filter((s) => s.id !== selectedSupplier.id))
      setIsDeleteDialogOpen(false)
      setSelectedSupplier(null)
      toast.success(response?.message || "Supplier deleted successfully")
      fetchSuppliers() // Refresh the list
    } catch (error) {
      toast.error("Failed to delete supplier")
    } finally {
      setIsSubmitting(false)
    }
  }

  // Clear filters
  const clearFilters = () => {
    setSearchTerm("")
    clearSearchParam()
    setCategoryFilter("all")
    setStatusFilter("all")
    setCurrentPage(1)
  }

  const getActiveFiltersCount = () => {
    let count = 0
    if (searchTerm) count++
    if (categoryFilter !== "all") count++
    if (statusFilter !== "all") count++
    return count
  }

  // Sorting functions - triggers API call with new sort params
  const handleSort = (field: keyof Supplier) => {
    const newDirection = sortField === field && sortDirection === "asc" ? "desc" : "asc"
    setSortField(field)
    setSortDirection(newDirection)
    // Reset to page 1 when sorting changes
    if (currentPage !== 1) {
      setCurrentPage(1)
    }
  }

  // Suppliers are already filtered and sorted by the backend
  // Only use the suppliers directly from the API response
  const displaySuppliers = suppliers

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold tracking-tight">Suppliers</h1>
            <PageInfoTooltip pageKey="suppliers" />
          </div>
          <p className="text-muted-foreground">Manage your supplier relationships and contact information.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleDownloadTemplate} disabled={templateLoading}>
            {templateLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Download className="h-4 w-4 mr-2" />}
            {templateLoading ? "Downloading…" : "Download template"}
          </Button>
          <input
            ref={bulkUploadInputRef}
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={handleBulkUploadFile}
          />
          <Button variant="outline" onClick={handleBulkUploadClick} disabled={bulkUploadLoading}>
            {bulkUploadLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Upload className="h-4 w-4 mr-2" />}
            {bulkUploadLoading ? "Uploading…" : "Bulk upload"}
          </Button>
          <Button onClick={handleAddSupplierClick}>
            <Plus className="h-4 w-4 mr-2" />
            Add Supplier
          </Button>
        </div>
      </div>

      <Card>

        <CardContent>
          <div className="flex flex-col gap-4 mb-6 mt-6">
            <div className="flex flex-wrap gap-4">
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search by name, contact person, or email..."
                    value={searchTerm}
                    onChange={(e) => { setSearchTerm(e.target.value); if (!e.target.value) clearSearchParam() }}
                    className="pl-8"
                  />
                </div>
              </div>
              <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="w-48 flex h-10 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50">
                <option value="all">All Categories</option>
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-32 flex h-10 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50">
                <option value="all">All Status</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="pending">Pending</option>
              </select>
              {getActiveFiltersCount() > 0 && (
                <Button variant="outline" onClick={clearFilters}>
                  Clear Filters ({getActiveFiltersCount()})
                </Button>
              )}
            </div>

            {/* Active Filters Display */}
            {/* {getActiveFiltersCount() > 0 && (
              <div className="flex flex-wrap gap-2">
                {searchTerm && (
                  <Badge variant="secondary" className="flex items-center gap-1">
                    Search: {searchTerm}
                    <X className="h-3 w-3 cursor-pointer" onClick={() => { setSearchTerm(""); clearSearchParam() }} />
                  </Badge>
                )}
                {categoryFilter !== "all" && (
                  <Badge variant="secondary" className="flex items-center gap-1">
                    Category: {categoryFilter}
                    <X className="h-3 w-3 cursor-pointer" onClick={() => setCategoryFilter("all")} />
                  </Badge>
                )}
                {statusFilter !== "all" && (
                  <Badge variant="secondary" className="flex items-center gap-1">
                    Status: {statusFilter}
                    <X className="h-3 w-3 cursor-pointer" onClick={() => setStatusFilter("all")} />
                  </Badge>
                )}
              </div>
            )} */}
          </div>

          <ScrollableTable className="rounded-md border relative">
            {(tableLoading || loading) && (
              <div className="absolute inset-0 bg-background/80 backdrop-blur-sm z-10 flex items-center justify-center">
                <div className="flex flex-col items-center gap-2">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                  <p className="text-sm text-muted-foreground">Loading...</p>
                </div>
              </div>
            )}
            <Table className="min-w-[900px]">
              <TableHeader>
                <TableRow>
                  <TableHead
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => handleSort("name")}
                  >
                    <div className="flex items-center gap-2">
                      Supplier Details
                      {sortField === "name" ? (
                        sortDirection === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />
                      ) : (
                        <ArrowUpDown className="h-4 w-4 opacity-50" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead>Contact Information</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Payment Terms</TableHead>
                  <TableHead
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => handleSort("createdAt")}
                  >
                    <div className="flex items-center gap-2">
                      Created
                      {sortField === "createdAt" ? (
                        sortDirection === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />
                      ) : (
                        <ArrowUpDown className="h-4 w-4 opacity-50" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead className="w-[70px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(tableLoading || loading) ? (
                  // Show skeleton rows while loading
                  Array.from({ length: 5 }).map((_, index) => (
                    <TableRow key={`skeleton-${index}`}>
                      <TableCell><div className="h-4 bg-muted animate-pulse rounded w-32"></div></TableCell>
                      <TableCell><div className="h-4 bg-muted animate-pulse rounded w-40"></div></TableCell>
                      <TableCell><div className="h-4 bg-muted animate-pulse rounded w-24"></div></TableCell>
                      <TableCell><div className="h-4 bg-muted animate-pulse rounded w-16"></div></TableCell>
                      <TableCell><div className="h-4 bg-muted animate-pulse rounded w-20"></div></TableCell>
                      <TableCell><div className="h-4 bg-muted animate-pulse rounded w-24"></div></TableCell>
                      <TableCell><div className="h-4 bg-muted animate-pulse rounded w-8"></div></TableCell>
                    </TableRow>
                  ))
                ) : (
                  displaySuppliers.map((supplier) => (
                    <TableRow key={supplier.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">{supplier.name}</div>
                          <div className="text-sm text-muted-foreground">{supplier.contactPerson}</div>
                          {/* <div className="text-xs text-muted-foreground">ID: {supplier.id.slice(0, 8)}...</div> */}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <div className="flex items-center gap-1 text-sm">
                            <Mail className="h-3 w-3" />
                            {supplier.email}
                          </div>
                          <div className="flex items-center gap-1 text-sm">
                            <Phone className="h-3 w-3" />
                            {supplier.phone}
                          </div>
                          {supplier.city && (
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                              <MapPin className="h-3 w-3" />
                              {supplier.city}, {supplier.state}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {supplier.category ? (
                          <div>{supplier.category}</div>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>{getStatusBadge(supplier.status)}</TableCell>
                      <TableCell>
                        <div className="text-sm">{supplier.paymentTerms || "Not specified"}</div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm text-muted-foreground">
                          {formatDate(new Date(supplier.createdAt))}
                        </div>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleViewSupplier(supplier)}>
                              <Eye className="mr-2 h-4 w-4" />
                              View Details
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleEditSupplier(supplier)}>
                              <Edit className="mr-2 h-4 w-4" />
                              Edit Supplier
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-red-600" onClick={() => handleDeleteSupplier(supplier)}>
                              <Trash2 className="mr-2 h-4 w-4" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </ScrollableTable>

          {!tableLoading && !loading && displaySuppliers.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              <Users className="mx-auto h-12 w-12 mb-4 opacity-50" />
              <h3 className="text-lg font-medium mb-2">No suppliers found</h3>
              <p>Try adjusting your search criteria or add a new supplier.</p>
            </div>
          )}

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between mt-6">
              <div className="text-sm text-muted-foreground">
                Showing {(pagination.page - 1) * pagination.limit + 1} to{" "}
                {Math.min(pagination.page * pagination.limit, pagination.totalCount)} of{" "}
                {pagination.totalCount} suppliers
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(pagination.page - 1)}
                  disabled={!pagination.hasPrev || tableLoading}
                >
                  Previous
                </Button>
                <span className="text-sm">
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(pagination.page + 1)}
                  disabled={!pagination.hasNext || tableLoading}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Supplier Dialog */}
      <Dialog open={isAddDialogOpen} onOpenChange={(open) => {
        setIsAddDialogOpen(open)
        if (!open) {
          // Reset form and clear all validation errors
          createForm.reset({
            name: "",
            contactPerson: "",
            email: "",
            phone: "",
            address: "",
            city: "",
            state: "",
            zipCode: "",
            category: "",
            paymentTerms: "",
            notes: "",
          })
          createForm.clearErrors()
        }
      }}>
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="px-2">Add New Supplier</DialogTitle>
          </DialogHeader>
          <Form {...createForm}>
            <form onSubmit={createForm.handleSubmit(handleAddSupplier)} className="flex-1 overflow-y-auto pr-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={createForm.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Supplier Name <span className="text-red-500">*</span></Label>
                      <FormControl>
                        <Input placeholder="e.g., HVAC Solutions Inc" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={createForm.control}
                  name="contactPerson"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Contact Person <span className="text-red-500">*</span></Label>
                      <FormControl>
                        <Input placeholder="e.g., John Smith" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={createForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Email <span className="text-red-500">*</span></Label>
                      <FormControl>
                        <Input type="email" placeholder="contact@supplier.com" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={createForm.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <PhoneInput
                          label="Phone"
                          className="mt-2"
                          value={field.value || ""}
                          onChange={field.onChange}
                          placeholder="Enter phone number"
                          required={true}
                          defaultCountry={defaultPhoneCountry}
                          error={createForm.formState.errors.phone?.message}
                          showFlags={true}
                          autoDetectCountry={true}
                          showSuccessMessage={true}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={createForm.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Category</Label>
                      <FormControl>
                        <select
                          {...field}
                          className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <option value="">Select category</option>
                          {CATEGORIES.map((category) => (
                            <option key={category} value={category}>
                              {category}
                            </option>
                          ))}
                        </select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={createForm.control}
                  name="paymentTerms"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Payment Terms</Label>
                      <FormControl>
                        <select
                          value={field.value}
                          onChange={(e) => {
                            if (e.target.value === "__add_new__") {
                              setAddTermTarget("create")
                              setShowAddTermModal(true)
                            } else {
                              field.onChange(e.target.value)
                            }
                          }}
                          className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <option value="">Select payment terms</option>
                          <option value="__add_new__">+ Add New</option>
                          {paymentTermsList.map((term) => (
                            <option key={term.id} value={term.label}>{term.label}</option>
                          ))}
                        </select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={createForm.control}
                  name="address"
                  render={({ field }) => (
                    <FormItem className="col-span-1 md:col-span-2">
                      <Label>Address</Label>
                      <FormControl>
                        <Input placeholder="Street address" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={createForm.control}
                  name="city"
                  render={({ field }) => (
                    <FormItem>
                      <Label>City</Label>
                      <FormControl>
                        <Input placeholder="City" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={createForm.control}
                  name="state"
                  render={({ field }) => (
                    <FormItem>
                      <Label>State</Label>
                      <FormControl>
                        <Input placeholder="State" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={createForm.control}
                  name="zipCode"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Zip Code</Label>
                      <FormControl>
                        <Input placeholder="12345" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={createForm.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem className="col-span-1 md:col-span-2">
                      <Label>Notes</Label>
                      <FormControl>
                        <Textarea
                          placeholder="Additional notes about this supplier..."
                          rows={3}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <DialogFooter className="flex-shrink-0 mt-4">
                <Button variant="outline" type="button" onClick={() => {
                  createForm.reset({
                    name: "",
                    contactPerson: "",
                    email: "",
                    phone: "",
                    address: "",
                    city: "",
                    state: "",
                    zipCode: "",
                    category: "",
                    paymentTerms: "",
                    notes: "",
                  })
                  createForm.clearErrors()
                  setIsAddDialogOpen(false)
                }} disabled={isSubmitting}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Creating..." : "Add Supplier"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Edit Supplier Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={(open) => {
        setIsEditDialogOpen(open)
        if (!open) {
          setSelectedSupplier(null)
          editForm.reset()
        }
      }}>
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="px-2">Edit Supplier</DialogTitle>
          </DialogHeader>
          <Form {...editForm}>
            <form onSubmit={editForm.handleSubmit(handleSaveEditedSupplier)} className="flex-1 overflow-y-auto pr-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={editForm.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Supplier Name <span className="text-red-500">*</span></Label>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={editForm.control}
                  name="contactPerson"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Contact Person <span className="text-red-500">*</span></Label>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={editForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Email <span className="text-red-500">*</span></Label>
                      <FormControl >
                        <Input type="email" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={editForm.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl className="mt-2">
                        <PhoneInput
                          label="Phone"
                          value={field.value || ""}
                          onChange={field.onChange}
                          placeholder="Enter phone number"
                          required={true}
                          defaultCountry={field.value ? (detectCountryFromPhone(field.value) ?? defaultPhoneCountry) : defaultPhoneCountry}
                          error={editForm.formState.errors.phone?.message}
                          showFlags={true}
                          autoDetectCountry={true}
                          showSuccessMessage={false}
                        />
                      </FormControl>
                      {/* <FormMessage /> */}
                    </FormItem>
                  )}
                />

                <FormField
                  control={editForm.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Status</Label>
                      <FormControl>
                        <select
                          {...field}
                          className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <option value="active">Active</option>
                          <option value="inactive">Inactive</option>
                          <option value="pending">Pending</option>
                        </select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={editForm.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Category</Label>
                      <FormControl>
                        <select
                          {...field}
                          className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <option value="">Select category</option>
                          {CATEGORIES.map((category) => (
                            <option key={category} value={category}>
                              {category}
                            </option>
                          ))}
                        </select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={editForm.control}
                  name="address"
                  render={({ field }) => (
                    <FormItem className="col-span-1 md:col-span-2">
                      <Label>Address</Label>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={editForm.control}
                  name="city"
                  render={({ field }) => (
                    <FormItem>
                      <Label>City</Label>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={editForm.control}
                  name="state"
                  render={({ field }) => (
                    <FormItem>
                      <Label>State</Label>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={editForm.control}
                  name="zipCode"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Zip Code</Label>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={editForm.control}
                  name="paymentTerms"
                  render={({ field }) => (
                    <FormItem className="">
                      <Label>Payment Terms</Label>
                      <FormControl>
                        <select
                          value={field.value}
                          onChange={(e) => {
                            if (e.target.value === "__add_new__") {
                              setAddTermTarget("edit")
                              setShowAddTermModal(true)
                            } else {
                              field.onChange(e.target.value)
                            }
                          }}
                          className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <option value="">Select payment terms</option>
                          <option value="__add_new__">+ Add New</option>
                          {paymentTermsList.map((term) => (
                            <option key={term.id} value={term.label}>{term.label}</option>
                          ))}
                        </select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={editForm.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem className="col-span-1 md:col-span-2">
                      <Label>Notes</Label>
                      <FormControl>
                        <Textarea
                          rows={3}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <DialogFooter className="flex-shrink-0 mt-4">
                <Button variant="outline" onClick={() => { setIsEditDialogOpen(false), editForm.reset() }} disabled={isSubmitting}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Saving..." : "Save Changes"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* View Supplier Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={(open) => {
        setIsViewDialogOpen(open)
        if (!open) {
          setSelectedSupplier(null)
        }
      }}>
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Supplier Details</DialogTitle>
          </DialogHeader>
          {selectedSupplier && (
            <div className="flex-1 overflow-y-auto">
              <div className="space-y-6 py-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Supplier Name</Label>
                    <div className="text-sm">{selectedSupplier.name}</div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Contact Person</Label>
                    <div className="text-sm">{selectedSupplier.contactPerson}</div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Status</Label>
                    <div className="text-sm">
                      {/* {getStatusBadge(selectedSupplier.status)} */}

                      {selectedSupplier?.status ? selectedSupplier.status.charAt(0).toUpperCase() + selectedSupplier.status.slice(1) : "-"}
                    </div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Category</Label>
                    <div className="text-sm">{selectedSupplier.category || "Not specified"}</div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Email</Label>
                    <div className="text-sm">{selectedSupplier.email}</div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Phone</Label>
                    <div className="text-sm">{selectedSupplier.phone}</div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Payment Terms</Label>
                    <div className="text-sm">{selectedSupplier.paymentTerms || "Not specified"}</div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Created</Label>
                    <div className="text-sm">{formatDate(selectedSupplier.createdAt)}</div>
                  </div>
                  {selectedSupplier.address && (
                    <div>
                      <Label className="text-sm font-medium text-muted-foreground">Address</Label>
                      <div className="text-sm">
                        <div>{selectedSupplier.address}</div>
                        {selectedSupplier.city && (
                          <div>
                            {selectedSupplier.city}, {selectedSupplier.state} {selectedSupplier.zipCode}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {selectedSupplier.notes && (
                    <div>
                      <Label className="text-sm font-medium text-muted-foreground">Notes</Label>
                      <div className="text-sm break-words whitespace-pre-wrap overflow-wrap-anywhere max-w-full">
                        {selectedSupplier.notes}
                      </div>
                    </div>
                  )}
                </div>

              </div>
            </div>
          )}
          {/* <DialogFooter className="flex-shrink-0">
            <Button onClick={() => setIsViewDialogOpen(false)}>Close</Button>
          </DialogFooter> */}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={(open: any) => {
        setIsDeleteDialogOpen(open)
        if (!open) {
          setSelectedSupplier(null)
        }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Deletion</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <span className="font-semibold">{selectedSupplier?.name}</span>? This
              action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
              <div className="flex items-center gap-2 text-destructive">
                <Trash2 className="h-4 w-4" />
                <span className="font-medium">This will permanently remove the supplier from your directory</span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleConfirmDelete} disabled={isSubmitting}>
              {isSubmitting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Upgrade Modal */}
      <UpgradeModal
        isOpen={showUpgradeModalState}
        onClose={() => setShowUpgradeModalState(false)}
        featureName="Suppliers"
        currentCount={getCurrentCount(FeatureModule.SUPPLIERS)}
        limit={getLimit(FeatureModule.SUPPLIERS)}
        onUpgrade={() => {
          setShowUpgradeModalState(false)
          showUpgradeModal('Suppliers')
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

      <PlanWarningDialog
        open={isPlanWarningOpen}
        onOpenChange={setIsPlanWarningOpen}
        feature={FeatureModule.SUPPLIERS}
        action="add a new supplier"
      />

      <AddPaymentTermModal
        open={showAddTermModal}
        onClose={() => { setShowAddTermModal(false); setAddTermTarget(null) }}
        onCreated={(term) => {
          setPaymentTermsList(prev => [...prev, term])
          if (addTermTarget === "create") {
            createForm.setValue("paymentTerms", term.label)
          } else if (addTermTarget === "edit") {
            editForm.setValue("paymentTerms", term.label)
          }
          setAddTermTarget(null)
        }}
        onUpdated={(term) => {
          setPaymentTermsList(prev => prev.map(t => t.id === term.id ? term : t))
        }}
        onDeleted={(id) => {
          setPaymentTermsList(prev => prev.filter(t => t.id !== id))
        }}
      />
    </div>
  )
}
