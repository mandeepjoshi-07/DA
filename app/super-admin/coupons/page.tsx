"use client"

import { useState, useEffect, useCallback } from "react"
import { toast } from "sonner"
import { Plus, Search, Edit, Trash2, Eye, MoreHorizontal, Filter, Download, Loader2 } from "lucide-react"
import axios from "@/lib/axios"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { SuperAdminRouteGuard } from "@/components/super-admin-route-guard"
import { createCouponSchema, updateCouponSchema, type CreateCouponData, type UpdateCouponData } from "@/lib/validations/coupon.validation"
import { useForm } from "react-hook-form"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { zodResolver } from "@hookform/resolvers/zod"

interface Coupon {
  id: string
  code: string
  name: string
  description?: string
  type: "percentage" | "fixed"
  value: number
  maxUses?: number
  usedCount: number
  maxUsesPerUser?: number
  minOrderAmount?: number
  maxDiscount?: number
  validFrom: string
  validUntil?: string
  isActive: boolean
  createdAt: string
  createdBy: {
    firstName: string
    lastName: string
    email: string
  }
  _count: {
    usages: number
  }
}

interface CouponUsage {
  id: string
  discount: number
  usedAt: string
  user: {
    firstName: string
    lastName: string
    email: string
  }
  company: {
    name: string
  }
}

interface CouponWithUsages extends Coupon {
  usages: CouponUsage[]
}

export default function CouponsPage() {
  const { formatDateTime } = useFormatting()
  const [coupons, setCoupons] = useState<Coupon[]>([])
  const [selectedCoupon, setSelectedCoupon] = useState<CouponWithUsages | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [typeFilter, setTypeFilter] = useState<string>("all")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalCount, setTotalCount] = useState(0)

  // Dialog states
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [viewDialogOpen, setViewDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [couponToEdit, setCouponToEdit] = useState<Coupon | null>(null)
  const [couponToDelete, setCouponToDelete] = useState<Coupon | null>(null)
  const [loadingDetails, setLoadingDetails] = useState(false)
  const [loadingCouponId, setLoadingCouponId] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [serverErrors, setServerErrors] = useState<Record<string, string> | null>(null)

  // Form setup
  const createForm = useForm({
    resolver: zodResolver(createCouponSchema),
    defaultValues: {
      code: "",
      name: "",
      description: "",
      type: "percentage" as const,
      value: 1, // Changed from 0 to 1 to pass validation
      maxUses: undefined,
      maxUsesPerUser: 1, // Default to 1
      minOrderAmount: undefined,
      maxDiscount: undefined,
      validFrom: new Date().toISOString().slice(0, 16),
      validUntil: "",
      isActive: true,
    },
  })

  const editForm = useForm({
    resolver: zodResolver(updateCouponSchema),
  })

  // Watch form values for real-time validation
  const createFormValues = createForm.watch()
  const editFormValues = editForm.watch()

  // Real-time validation for fixed amount coupons
  const validateFixedAmountCoupon = (type: string | undefined, value: number | undefined, minOrderAmount?: number | undefined) => {
    if (type === "fixed" && minOrderAmount !== undefined && value !== undefined && value >= minOrderAmount) {
      return "Discount amount must be less than minimum order amount"
    }
    return null
  }

  // Get validation error for create form
  const createFormValidationError = validateFixedAmountCoupon(
    createFormValues.type,
    typeof createFormValues.value === 'number' ? createFormValues.value : undefined,
    typeof createFormValues.minOrderAmount === 'number' ? createFormValues.minOrderAmount : undefined
  )

  // Get validation error for edit form
  const editFormValidationError = validateFixedAmountCoupon(
    editFormValues.type,
    typeof editFormValues.value === 'number' ? editFormValues.value : undefined,
    typeof editFormValues.minOrderAmount === 'number' ? editFormValues.minOrderAmount : undefined
  )

  // Fetch coupons
  const fetchCoupons = useCallback(async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: "10",
        ...(searchTerm && { search: searchTerm }),
        ...(typeFilter !== "all" && { type: typeFilter }),
        ...(statusFilter !== "all" && { isActive: statusFilter }),
      })

      const response = await axios.get(`/api/super-admin/coupons?${params}`)

      if (response.data.success) {
        setCoupons(response.data.data.coupons)
        setTotalPages(response.data.data.pagination.total)
        setTotalCount(response.data.data.pagination.count)
      }
    } catch (error: any) {
      console.error("Error fetching coupons:", error)
      toast.error(error.response?.data?.error || "Failed to fetch coupons")
    } finally {
      setLoading(false)
    }
  }, [currentPage, searchTerm, typeFilter, statusFilter])

  // Fetch coupon details
  const fetchCouponDetails = async (id: string) => {
    try {
      setLoadingDetails(true)
      setLoadingCouponId(id)

      const response = await axios.post(`/api/super-admin/coupons/actions`, {
        action: "get",
        id: id
      })
      if (response.data.success) {
        setSelectedCoupon(response.data.data)
        setViewDialogOpen(true)
        // toast.success("Coupon details loaded", { id: `loading-${id}` })
      }
    } catch (error: any) {
      console.error("Error fetching coupon details:", error)
      handleApiError(error, "Failed to fetch coupon details")
      toast.dismiss(`loading-${id}`)
    } finally {
      setLoadingDetails(false)
      setLoadingCouponId(null)
    }
  }

  // Create coupon
  const handleCreateCoupon = async (data: any) => {
    try {
      console.log("Creating coupon with data:", data)

      // Clean up the data before sending
      const cleanedData = {
        ...data,
        // Convert empty strings to undefined for optional numeric fields
        maxUses: data.maxUses || undefined,
        maxUsesPerUser: data.maxUsesPerUser || undefined,
        minOrderAmount: data.minOrderAmount || undefined,
        maxDiscount: data.maxDiscount || undefined,
        // Handle empty validUntil
        validUntil: data.validUntil || undefined,
      }

      const response = await axios.post("/api/super-admin/coupons", cleanedData)
      if (response.data.success) {
        toast.success("Coupon created successfully")
        setCreateDialogOpen(false)
        setServerErrors(null) // Clear server errors on success
        createForm.reset({
          code: "",
          name: "",
          description: "",
          type: "percentage",
          value: 1,
          maxUses: undefined,
          maxUsesPerUser: 1, // Default to 1
          minOrderAmount: undefined,
          maxDiscount: undefined,
          validFrom: new Date().toISOString().slice(0, 16),
          validUntil: "",
          isActive: true,
        })
        fetchCoupons()
      }
    } catch (error: any) {
      // Handle different error types
      const errorData = error.response?.data
      if (errorData?.type === "duplicate") {
        toast.error(errorData.message || errorData.error || "This value already exists")
        setServerErrors({ [errorData.field || "code"]: errorData.message || errorData.error })
      } else if (errorData?.error) {
        toast.error(errorData.error)
        // For field-level errors, try to set server errors
        if (errorData.error.toLowerCase().includes("already exists")) {
          setServerErrors({ code: errorData.error })
        }
      } else {
        toast.error("Failed to create coupon")
      }
    }
  }

  // Update coupon
  const handleUpdateCoupon = async (data: any) => {
    if (!couponToEdit) return

    try {
      // Clean up the data before sending
      const cleanedData = {
        ...data,
        // Convert empty strings to undefined for optional numeric fields
        maxUses: data.maxUses || undefined,
        maxUsesPerUser: data.maxUsesPerUser || undefined,
        minOrderAmount: data.minOrderAmount || undefined,
        maxDiscount: data.maxDiscount || undefined,
        // Handle empty validUntil - convert to undefined so backend sets to null
        validUntil: data.validUntil === "" ? undefined : data.validUntil,
      }

      const response = await axios.post(`/api/super-admin/coupons/actions`, {
        action: "update",
        id: couponToEdit.id,
        ...cleanedData
      })
      console.log(response.data);
      if (response.data.success) {
        toast.success("Coupon updated successfully")
        setEditDialogOpen(false)
        setCouponToEdit(null)
        editForm.reset()
        fetchCoupons()
      }
    } catch (error: any) {
      handleApiError(error, "Failed to update coupon");
    }
  }

  // Delete coupon
  const handleDeleteCoupon = async () => {
    if (!couponToDelete) return

    setIsDeleting(true)
    try {
      const response = await axios.post(`/api/super-admin/coupons/actions`, {
        action: "delete",
        id: couponToDelete.id
      })
      if (response.data.success) {
        toast.success("Coupon deleted successfully")
        setDeleteDialogOpen(false)
        setCouponToDelete(null)
        fetchCoupons()
      }
    } catch (error: any) {
      console.error("Error deleting coupon:", error)
      // handleApiError(error, "Failed to delete coupon")
    } finally {
      setIsDeleting(false)
    }
  }

  // Handle edit dialog
  const handleEditClick = (coupon: Coupon) => {
    setCouponToEdit(coupon)
    editForm.reset({
      code: coupon.code,
      name: coupon.name,
      description: coupon.description || "",
      type: coupon.type,
      value: coupon.value,
      maxUses: coupon.maxUses || undefined,
      maxUsesPerUser: coupon.maxUsesPerUser || undefined,
      minOrderAmount: coupon.minOrderAmount || undefined,
      maxDiscount: coupon.maxDiscount || undefined,
      validFrom: new Date(coupon.validFrom).toISOString().slice(0, 16),
      validUntil: coupon.validUntil ? new Date(coupon.validUntil).toISOString().slice(0, 16) : "",
      isActive: coupon.isActive,
    })
    setEditDialogOpen(true)
  }

  // Clear all filters
  const clearFilters = () => {
    setSearchTerm("")
    setTypeFilter("all")
    setStatusFilter("all")
    setCurrentPage(1)
  }

  // Format currency
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(amount)
  }


  // Handle API errors with improved formatting
  const handleApiError = (error: any, fallbackMessage: string, setFormErrors = true) => {
    console.log("🔍 handleApiError called with:", {
      error,
      fallbackMessage,
      setFormErrors,
      errorResponse: error.response,
      errorData: error.response?.data
    })

    const errorData = error.response?.data

    if (errorData?.type === "validation") {
      console.log("📋 Handling validation error")
      // Set server errors for form display
      if (setFormErrors && errorData.fieldErrors) {
        setServerErrors(errorData.fieldErrors)
      }

      // Handle validation errors
      if (errorData.fieldErrors) {
        // Show field-specific errors
        const errorMessages = Object.entries(errorData.fieldErrors).map(
          ([field, message]) => `${field}: ${message}`
        )
        toast.error(`Validation errors:\n${errorMessages.join('\n')}`)
      } else if (errorData.details) {
        // Show detailed validation errors
        const errorMessages = errorData.details.map((d: any) => d.message)
        toast.error(`Validation errors:\n${errorMessages.join('\n')}`)
      } else {
        toast.error(errorData.message || "Validation failed")
      }
    } else if (errorData?.type === "duplicate") {
      console.log("🔄 Handling duplicate error", errorData)
      console.log("📝 Setting toast message:", errorData.message || errorData.error || "This value already exists")
      console.log("🎯 Setting field error for:", errorData.field, "with message:", errorData.message || errorData.error)

      toast.error(errorData.message || errorData.error || "This value already exists")
      // Also set as field error for better UX
      if (errorData.field && setFormErrors) {
        setServerErrors({ [errorData.field]: errorData.message || errorData.error })
      }

      console.log("✅ Toast and field error should now be visible")
    } else if (errorData?.error) {
      console.log("❌ Handling generic error with error field")
      toast.error(errorData.error)
      // For duplicate errors without type, check if it's a duplicate error message
      if (errorData.error.toLowerCase().includes("already exists") ||
        errorData.error.toLowerCase().includes("duplicate")) {
        setServerErrors({ code: errorData.error })
      }
    } else if (errorData?.message) {
      console.log("💬 Handling error with message field")
      toast.error(errorData.message)
    } else if (error?.message) {
      console.log("⚠️ Handling error with base message")
      toast.error(error.message)
    } else {
      console.log("🔥 Using fallback message")
      toast.error(fallbackMessage)
    }
  }

  // Debounced search effect
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      fetchCoupons()
    }, 300) // 300ms delay for search

    return () => clearTimeout(timeoutId)
  }, [searchTerm, fetchCoupons])

  // Immediate effect for filters and pagination
  useEffect(() => {
    fetchCoupons()
  }, [currentPage, typeFilter, statusFilter, fetchCoupons])

  return (
    <SuperAdminRouteGuard>
      <div className="flex-1 space-y-4 p-4 md:p-8 pt-6 relative">
        {/* Loading overlay */}
        {loadingDetails && (
          <div className="absolute inset-0 bg-background/50 backdrop-blur-sm z-40 flex items-center justify-center">
            <div className="bg-card p-6 rounded-lg shadow-lg border flex flex-col items-center gap-3">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-300 border-t-primary"></div>
              <p className="text-sm font-medium">Loading coupon details...</p>
              <p className="text-xs text-muted-foreground">Please wait while we fetch the information</p>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Coupons Management</h1>
            <p className="text-muted-foreground">
              Manage discount coupons and promotional codes
            </p>
          </div>
          <Button onClick={() => {
            setCreateDialogOpen(true)
            setServerErrors(null)
          }}>
            <Plus className="h-4 w-4" />
            Create Coupon
          </Button>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Coupons</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Coupons</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {coupons.filter(c => c.isActive).length}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Uses</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {coupons.reduce((sum, c) => sum + c.usedCount, 0)}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Usage Rate</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {coupons.length > 0
                  ? Math.round((coupons.reduce((sum, c) => sum + c.usedCount, 0) / coupons.length))
                  : 0}
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Coupons</CardTitle>
                <CardDescription>
                  Showing {coupons.length} of {totalCount} coupons
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search coupons..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-8 w-[250px]"
                  />
                </div>
                <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="w-[140px] flex h-10 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50">
                  <option value="all">All Types</option>
                  <option value="percentage">Percentage</option>
                  <option value="fixed">Fixed Amount</option>
                </select>
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-[140px] flex h-10 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50">
                  <option value="all">All Status</option>
                  <option value="true">Active</option>
                  <option value="false">Inactive</option>
                </select>
                {(searchTerm || typeFilter !== "all" || statusFilter !== "all") && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={clearFilters}
                    className="h-10 px-3"
                  >
                    Clear Filters
                  </Button>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Value</TableHead>
                  <TableHead>Uses</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Valid Until</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8">
                      Loading coupons...
                    </TableCell>
                  </TableRow>
                ) : coupons.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8">
                      No coupons found
                    </TableCell>
                  </TableRow>
                ) : (
                  coupons.map((coupon) => (
                    <TableRow key={coupon.id}>
                      <TableCell className="font-medium">{coupon.code}</TableCell>
                      <TableCell>{coupon.name}</TableCell>
                      <TableCell>
                        <Badge variant={coupon.type === "percentage" ? "default" : "secondary"}>
                          {/* {coupon.type === "percentage" ? "%" : "$"} */}
                          {coupon.type.charAt(0).toUpperCase() + coupon.type.slice(1)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {coupon.type === "percentage"
                          ? `${coupon.value}%`
                          : formatCurrency(coupon.value)
                        }
                      </TableCell>
                      <TableCell>
                        {coupon.usedCount}
                        {coupon.maxUses && ` / ${coupon.maxUses}`}
                      </TableCell>
                      <TableCell>
                        <Badge variant={coupon.isActive ? "default" : "secondary"}>
                          {coupon.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {coupon.validUntil
                          ? formatDateTime(coupon.validUntil)
                          : "No expiry"
                        }
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              className="h-8 w-8 p-0"
                              disabled={loadingDetails || loadingCouponId === coupon.id}
                            >
                              {loadingCouponId === coupon.id ? (
                                <div className="h-4 w-4 animate-spin rounded-full border-2 border-gray-300 border-t-gray-600"></div>
                              ) : (
                                <MoreHorizontal className="h-4 w-4" />
                              )}
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => fetchCouponDetails(coupon.id)}
                              disabled={loadingDetails}
                            >
                              <Eye className="mr-2 h-4 w-4" />
                              {loadingDetails && loadingCouponId === coupon.id ? "Loading..." : "View Details"}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => handleEditClick(coupon)}
                              disabled={loadingDetails}
                            >
                              <Edit className="mr-2 h-4 w-4" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => {
                                setCouponToDelete(coupon)
                                setDeleteDialogOpen(true)
                              }}
                              className="text-red-600"
                              disabled={coupon.usedCount > 0 || loadingDetails}
                            >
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

            {totalPages > 1 && (
              <div className="flex items-center justify-center space-x-2 mt-4">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                >
                  Previous
                </Button>
                <span className="text-sm text-muted-foreground">
                  Page {currentPage} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                >
                  Next
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Create Coupon Dialog */}
        <Dialog open={createDialogOpen} onOpenChange={(open) => {
          setCreateDialogOpen(open)
          if (!open) {
            // Reset form when dialog is closed
            createForm.reset({
              code: "",
              name: "",
              description: "",
              type: "percentage",
              value: 1,
              maxUses: undefined,
              maxUsesPerUser: 1, // Default to 1
              minOrderAmount: undefined,
              maxDiscount: undefined,
              validFrom: new Date().toISOString().slice(0, 16),
              validUntil: "",
              isActive: true,
            })
            setServerErrors(null)
          } else {
            // Reset form when dialog opens to ensure default values
            createForm.reset({
              code: "",
              name: "",
              description: "",
              type: "percentage",
              value: 1,
              maxUses: undefined,
              maxUsesPerUser: 1, // Default to 1
              minOrderAmount: undefined,
              maxDiscount: undefined,
              validFrom: new Date().toISOString().slice(0, 16),
              validUntil: "",
              isActive: true,
            })
            setServerErrors(null)
          }
        }}>
          <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
            <DialogHeader className="flex-shrink-0">
              <DialogTitle>Create New Coupon</DialogTitle>
              <DialogDescription>
                Create a new discount coupon for users to apply during checkout.
              </DialogDescription>
            </DialogHeader>
            <div className="flex-1 overflow-y-auto px-1">
              <form onSubmit={createForm.handleSubmit(handleCreateCoupon)} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="code">Coupon Code <span className="text-red-500">*</span></Label>
                    <Input
                      id="code"
                      placeholder="e.g., SAVE20"
                      {...createForm.register("code")}
                    />
                    {createForm.formState.errors.code && (
                      <p className="text-sm text-red-600">
                        {createForm.formState.errors.code.message}
                      </p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="name">Coupon Name <span className="text-red-500">*</span></Label>
                    <Input
                      id="name"
                      placeholder="e.g., Holiday Sale"
                      {...createForm.register("name")}
                    />
                    {createForm.formState.errors.name && (
                      <p className="text-sm text-red-600">
                        {createForm.formState.errors.name.message}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    placeholder="Optional description of the coupon"
                    {...createForm.register("description")}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="type">Discount Type <span className="text-red-500">*</span></Label>
                    <select
                      value={createForm.watch("type")}
                      onChange={(e) => {
                        const value = e.target.value as "percentage" | "fixed"
                        createForm.setValue("type", value)
                        // Reset value when type changes for clarity
                        const currentValue = createForm.getValues("value")
                        if (value === "percentage" && currentValue > 100) {
                          createForm.setValue("value", 20) // Default to 20%
                        } else if (value === "fixed" && currentValue <= 1) {
                          createForm.setValue("value", 10) // Default to ₹10
                        }

                        // Clear maxDiscount when switching to fixed type (not applicable)
                        if (value === "fixed") {
                          createForm.setValue("maxDiscount", undefined)
                        }
                      }}
                      className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <option value="percentage">Percentage</option>
                      <option value="fixed">Fixed Amount</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="value">
                      {createForm.watch("type") === "percentage" ? "Percentage" : "Amount"} <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="value"
                      type="number"
                      step="0.01"
                      min="0.01"
                      placeholder={createForm.watch("type") === "percentage" ? "e.g., 20 (1-100)" : "e.g., 50.00 (any positive amount)"}
                      className={createFormValidationError ? "border-red-500 focus:ring-red-500" : ""}
                      {...createForm.register("value", {
                        setValueAs: (value) => {
                          const parsed = parseFloat(value)
                          return isNaN(parsed) ? 1 : parsed // Default to 1 instead of 0
                        },
                        required: "Value is required"
                      })}
                    />
                    {createForm.formState.errors.value && (
                      <p className="text-sm text-red-600">
                        {createForm.formState.errors.value.message}
                      </p>
                    )}
                    {createFormValidationError && (
                      <p className="text-sm text-red-600">
                        {createFormValidationError}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      {createForm.watch("type") === "percentage"
                        ? "Enter a percentage between 1-100 (e.g., 20 for 20% off)"
                        : "Enter any positive amount in rupees (e.g., 50.00 for ₹50 off)"
                      }
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="maxUses">Maximum Uses</Label>
                    <Input
                      id="maxUses"
                      type="number"
                      min="1"
                      placeholder="Leave empty for unlimited"
                      {...createForm.register("maxUses", {
                        setValueAs: (value) => value === "" ? undefined : parseInt(value) || undefined
                      })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="maxUsesPerUser">Max Uses Per User</Label>
                    <Input
                      id="maxUsesPerUser"
                      type="number"
                      min="1"
                      placeholder="Leave empty for unlimited"
                      {...createForm.register("maxUsesPerUser", {
                        setValueAs: (value) => value === "" ? undefined : parseInt(value) || undefined
                      })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="minOrderAmount">Minimum Order Amount</Label>
                    <Input
                      id="minOrderAmount"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="Leave empty for no minimum"
                      {...createForm.register("minOrderAmount", {
                        setValueAs: (value) => value === "" ? undefined : parseFloat(value) || undefined
                      })}
                    />
                  </div>
                  {createForm.watch("type") === "percentage" && (
                    <div className="space-y-2">
                      <Label htmlFor="maxDiscount">Maximum Discount</Label>
                      <Input
                        id="maxDiscount"
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="Leave empty for no limit"
                        {...createForm.register("maxDiscount", {
                          setValueAs: (value) => value === "" ? undefined : parseFloat(value) || undefined
                        })}
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="validFrom">Valid From <span className="text-red-500">*</span></Label>
                    <Input
                      id="validFrom"
                      type="datetime-local"
                      {...createForm.register("validFrom")}
                    />
                    {createForm.formState.errors.validFrom && (
                      <p className="text-sm text-red-600">
                        {createForm.formState.errors.validFrom.message}
                      </p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="validUntil">Valid Until</Label>
                    <Input
                      id="validUntil"
                      type="datetime-local"
                      {...createForm.register("validUntil")}
                    />
                    {createForm.formState.errors.validUntil && (
                      <p className="text-sm text-red-600">
                        {createForm.formState.errors.validUntil.message}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <Switch
                    id="isActive"
                    checked={createForm.watch("isActive")}
                    onCheckedChange={(checked) => createForm.setValue("isActive", checked)}
                  />
                  <Label htmlFor="isActive">Active</Label>
                </div>

                {/* {(Object.keys(createForm.formState.errors).length > 0 || serverErrors) && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-md">
                  <h4 className="text-sm font-medium text-red-800 mb-2">Please fix the following errors:</h4>
                  <ul className="text-sm text-red-700 space-y-1">
                    {Object.entries(createForm.formState.errors).map(([field, error]) => (
                      <li key={field} className="flex items-start gap-2">
                        <span className="text-red-500 font-semibold">•</span>
                        <span>
                          <span className="font-medium capitalize">{field.replace(/([A-Z])/g, ' $1').trim()}:</span>{' '}
                          {error?.message}
                        </span>
                      </li>
                    ))}
                    {serverErrors && Object.entries(serverErrors).map(([field, message]) => (
                      <li key={`server-${field}`} className="flex items-start gap-2">
                        <span className="text-red-500 font-semibold">•</span>
                        <span>
                          <span className="font-medium capitalize">{field.replace(/([A-Z])/g, ' $1').trim()}:</span>{' '}
                          {message}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )} */}

              </form>
            </div>
            <DialogFooter className="flex-shrink-0">
              <Button type="button" variant="outline" onClick={() => {
                setCreateDialogOpen(false)
                // Reset form when dialog is closed
                createForm.reset({
                  code: "",
                  name: "",
                  description: "",
                  type: "percentage",
                  value: 1,
                  maxUses: undefined,
                  maxUsesPerUser: 1, // Default to 1
                  minOrderAmount: undefined,
                  maxDiscount: undefined,
                  validFrom: new Date().toISOString().slice(0, 16),
                  validUntil: "",
                  isActive: true,
                })
                setServerErrors(null)
                // Form will be reset by onOpenChange handler
              }}>
                Cancel
              </Button>
              <Button type="submit" disabled={createForm.formState.isSubmitting || !!createFormValidationError} onClick={createForm.handleSubmit(handleCreateCoupon)}>
                {createForm.formState.isSubmitting ? "Creating..." : "Create Coupon"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Coupon Dialog */}
        <Dialog open={editDialogOpen} onOpenChange={(open) => {
          setEditDialogOpen(open)
          if (!open) {
            // Reset form when dialog is closed
            editForm.reset()
            setCouponToEdit(null)
            setServerErrors(null)
          }
        }}>
          <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
            <DialogHeader className="flex-shrink-0">
              <DialogTitle>Edit Coupon</DialogTitle>
              <DialogDescription>
                Update the coupon details.
              </DialogDescription>
            </DialogHeader>
            <div className="flex-1 overflow-y-auto px-1">
              <form onSubmit={editForm.handleSubmit(handleUpdateCoupon)} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="edit-code">Coupon Code <span className="text-red-500">*</span></Label>
                    <Input
                      id="edit-code"
                      placeholder="e.g., SAVE20"
                      {...editForm.register("code")}
                    />
                    {editForm.formState.errors.code && (
                      <p className="text-sm text-red-600">
                        {editForm.formState.errors.code.message}
                      </p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-name">Coupon Name <span className="text-red-500">*</span></Label>
                    <Input
                      id="edit-name"
                      placeholder="e.g., Holiday Sale"
                      {...editForm.register("name")}
                    />
                    {editForm.formState.errors.name && (
                      <p className="text-sm text-red-600">
                        {editForm.formState.errors.name.message}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit-description">Description</Label>
                  <Textarea
                    id="edit-description"
                    placeholder="Optional description of the coupon"
                    {...editForm.register("description")}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="edit-type">Discount Type <span className="text-red-500">*</span></Label>
                    <select
                      value={editForm.watch("type")}
                      onChange={(e) => {
                        const value = e.target.value as "percentage" | "fixed"
                        editForm.setValue("type", value)
                        // Reset value when type changes for clarity
                        const currentValue = editForm.getValues("value")
                        if (value === "percentage" && currentValue && currentValue > 100) {
                          editForm.setValue("value", 20) // Default to 20%
                        } else if (value === "fixed" && currentValue && currentValue <= 1) {
                          editForm.setValue("value", 10) // Default to ₹10
                        }

                        // Clear maxDiscount when switching to fixed type (not applicable)
                        if (value === "fixed") {
                          editForm.setValue("maxDiscount", undefined)
                        }
                      }}
                      className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <option value="percentage">Percentage</option>
                      <option value="fixed">Fixed Amount</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-value">
                      {editForm.watch("type") === "percentage" ? "Percentage" : "Amount"} <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="edit-value"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder={editForm.watch("type") === "percentage" ? "e.g., 20 (1-100)" : "e.g., 50.00 (any positive amount)"}
                      className={editFormValidationError ? "border-red-500 focus:ring-red-500" : ""}
                      {...editForm.register("value", {
                        setValueAs: (value) => {
                          const parsed = parseFloat(value)
                          return isNaN(parsed) ? 1 : parsed // Default to 1 instead of 0
                        },
                        required: "Value is required"
                      })}
                    />
                    {editForm.formState.errors.value && (
                      <p className="text-sm text-red-600">
                        {editForm.formState.errors.value.message}
                      </p>
                    )}
                    {editFormValidationError && (
                      <p className="text-sm text-red-600">
                        {editFormValidationError}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      {editForm.watch("type") === "percentage"
                        ? "Enter a percentage between 1-100 (e.g., 20 for 20% off)"
                        : "Enter any positive amount in rupees (e.g., 50.00 for ₹50 off)"
                      }
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="edit-maxUses">Maximum Uses</Label>
                    <Input
                      id="edit-maxUses"
                      type="number"
                      min="1"
                      placeholder="Leave empty for unlimited"
                      {...editForm.register("maxUses", {
                        setValueAs: (value) => value === "" ? undefined : parseInt(value) || undefined
                      })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-maxUsesPerUser">Max Uses Per User</Label>
                    <Input
                      id="edit-maxUsesPerUser"
                      type="number"
                      min="1"
                      placeholder="Leave empty for unlimited"
                      {...editForm.register("maxUsesPerUser", {
                        setValueAs: (value) => value === "" ? undefined : parseInt(value) || undefined
                      })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="edit-minOrderAmount">Minimum Order Amount</Label>
                    <Input
                      id="edit-minOrderAmount"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="Leave empty for no minimum"
                      {...editForm.register("minOrderAmount", {
                        setValueAs: (value) => value === "" ? undefined : parseFloat(value) || undefined
                      })}
                    />
                  </div>
                  {editForm.watch("type") === "percentage" && (
                    <div className="space-y-2">
                      <Label htmlFor="edit-maxDiscount">Maximum Discount</Label>
                      <Input
                        id="edit-maxDiscount"
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="Leave empty for no limit"
                        {...editForm.register("maxDiscount", {
                          setValueAs: (value) => value === "" ? undefined : parseFloat(value) || undefined
                        })}
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="edit-validFrom">Valid From <span className="text-red-500">*</span></Label>
                    <Input
                      id="edit-validFrom"
                      type="datetime-local"
                      {...editForm.register("validFrom")}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-validUntil">Valid Until</Label>
                    <Input
                      id="edit-validUntil"
                      type="datetime-local"
                      {...editForm.register("validUntil")}
                    />
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <Switch
                    id="edit-isActive"
                    checked={editForm.watch("isActive")}
                    onCheckedChange={(checked) => editForm.setValue("isActive", checked)}
                  />
                  <Label htmlFor="edit-isActive">Active</Label>
                </div>

              </form>
            </div>
            <DialogFooter className="flex-shrink-0">
              <Button type="button" variant="outline" onClick={() => {
                setEditDialogOpen(false)
                // Form will be reset by onOpenChange handler
              }}>
                Cancel
              </Button>
              <Button type="submit" disabled={editForm.formState.isSubmitting || !!editFormValidationError} onClick={editForm.handleSubmit(handleUpdateCoupon)}>
                {editForm.formState.isSubmitting ? "Updating..." : "Update Coupon"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* View Coupon Details Dialog */}
        <Dialog
          open={viewDialogOpen}
          onOpenChange={(open) => {
            if (!open) {
              setViewDialogOpen(false)
              setSelectedCoupon(null)
              setLoadingDetails(false)
              setLoadingCouponId(null)
            }
          }}
        >
          <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Coupon Details</DialogTitle>
              <DialogDescription>
                Detailed information about the coupon and its usage history.
              </DialogDescription>
            </DialogHeader>
            {loadingDetails ? (
              <div className="flex items-center justify-center py-12">
                <div className="flex flex-col items-center gap-3">
                  <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-300 border-t-primary"></div>
                  <p className="text-sm text-muted-foreground">Loading coupon details...</p>
                </div>
              </div>
            ) : selectedCoupon && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-6">
                  {/* Row 1 */}
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-muted-foreground">Code</Label>
                    <p className="text-sm font-medium">{selectedCoupon.code}</p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-muted-foreground">Status</Label>
                    <p className="text-sm font-medium">
                      {selectedCoupon.isActive ? "Active" : "Inactive"}
                    </p>
                  </div>

                  {/* Row 2 */}
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-muted-foreground">Name</Label>
                    <p>{selectedCoupon.name}</p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-muted-foreground">Usage</Label>
                    <p>
                      {selectedCoupon.usedCount} used
                      {selectedCoupon.maxUses && ` / ${selectedCoupon.maxUses} max`}
                    </p>
                  </div>

                  {/* Row 3 */}
                  {selectedCoupon.description && (
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-muted-foreground">Description</Label>
                      <p>{selectedCoupon.description}</p>
                    </div>
                  )}
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-muted-foreground">Valid Period</Label>
                    <p>
                      {formatDateTime(selectedCoupon.validFrom)}
                      {selectedCoupon.validUntil && ` - ${formatDateTime(selectedCoupon.validUntil)}`}
                    </p>
                  </div>

                  {/* Row 4 */}
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-muted-foreground">Type & Value</Label>
                    <p>
                      {selectedCoupon.type === "percentage"
                        ? `${selectedCoupon.value}% discount`
                        : `${formatCurrency(selectedCoupon.value)} off`
                      }
                    </p>
                  </div>
                  {/* <div className="space-y-2">
                    <Label className="text-sm font-medium text-muted-foreground">Created By</Label>
                    <p>
                      {selectedCoupon.createdBy.firstName} {selectedCoupon.createdBy.lastName}
                      <br />
                      <span className="text-sm text-muted-foreground">
                        {selectedCoupon.createdBy.email}
                      </span>
                    </p>
                  </div> */}
                </div>

                {selectedCoupon.usages && selectedCoupon.usages.length > 0 && (
                  <div>
                    <h3 className="text-lg font-semibold mb-4">Usage History</h3>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>User</TableHead>
                          <TableHead>Company</TableHead>
                          <TableHead>Discount</TableHead>
                          <TableHead>Used At</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {selectedCoupon.usages.map((usage) => (
                          <TableRow key={usage.id}>
                            <TableCell>
                              {usage.user.firstName} {usage.user.lastName}
                              <br />
                              <span className="text-sm text-muted-foreground">
                                {usage.user.email}
                              </span>
                            </TableCell>
                            <TableCell>{usage.company.name}</TableCell>
                            <TableCell>{formatCurrency(usage.discount)}</TableCell>
                            <TableCell>{formatDateTime(usage.usedAt)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete Coupon</DialogTitle>
              <DialogDescription>
                Are you sure you want to delete this coupon? This action cannot be undone.
                {couponToDelete && couponToDelete.usedCount > 0 && (
                  <span className="block mt-2 text-red-600">
                    This coupon has been used {couponToDelete.usedCount} times and cannot be deleted.
                  </span>
                )}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={handleDeleteCoupon}
                disabled={couponToDelete?.usedCount! > 0 || isDeleting}
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  "Delete"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </SuperAdminRouteGuard>
  )
}
