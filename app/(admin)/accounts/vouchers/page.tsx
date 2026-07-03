"use client"

import { useState, useEffect } from "react"
import { Search, Plus, Receipt, FileCheck, Calendar, Eye, Edit, Trash2, Check, X, Loader2, AlertCircle, MoreVertical } from "lucide-react"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { DatePicker } from "@/components/ui/date-picker"

const strToDate = (s: string) => s ? new Date(s + "T12:00:00") : undefined
const dateToStr = (d: Date | undefined) => d ? d.toISOString().split("T")[0] : ""
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { toast } from "sonner"
import { accountService, type AccountHead } from "@/lib/services/account.service"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { voucherSchema } from "@/lib/validations/account.validation"
import { useSubscription } from "@/hooks/use-subscription"
import { useFeatureLimits } from "@/hooks/use-feature-limits"
import { PlanWarningDialog } from "@/components/plan-warning-dialog"
import { isSubscriptionActive } from "@/lib/utils/subscription-utils"
import { FeatureModule } from "@/lib/enums/feature-module"
import { ScrollableTable } from "@/components/ui/scrollable-table"

interface VoucherEntry {
  accountHeadId: string
  entryType: "debit" | "credit"
  amount: string
  narration: string
}

interface Voucher {
  id: string
  voucherNumber: string
  voucherType: string
  date: string
  referenceNo?: string
  narration?: string
  totalAmount: number
  status: string
  creator?: {
    firstName: string
    lastName: string
  }
  approver?: {
    firstName: string
    lastName: string
  }
  entries?: Array<{
    id: string
    accountHead: AccountHead
    entryType: string
    amount: number
    narration?: string
  }>
}

export default function VouchersPage() {
  const [searchQuery, setSearchQuery] = useState("")
  const [voucherType, setVoucherType] = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")
  const [vouchers, setVouchers] = useState<Voucher[]>([])
  const [accountHeads, setAccountHeads] = useState<AccountHead[]>([])
  const [loading, setLoading] = useState(true)
  const [voucherDialogOpen, setVoucherDialogOpen] = useState(false)
  const [viewDialogOpen, setViewDialogOpen] = useState(false)
  const [editingVoucher, setEditingVoucher] = useState<Voucher | null>(null)
  const [viewingVoucher, setViewingVoucher] = useState<Voucher | null>(null)
  const [validating, setValidating] = useState(false)
  const [voucherErrors, setVoucherErrors] = useState<Record<string, string>>({})
  const [entryErrors, setEntryErrors] = useState<Record<number, Record<string, string>>>({})
  const [savingVoucher, setSavingVoucher] = useState(false)
  const [deletingVoucher, setDeletingVoucher] = useState<string | null>(null)
  const [approvingVoucher, setApprovingVoucher] = useState<string | null>(null)
  const [cancellingVoucher, setCancellingVoucher] = useState<string | null>(null)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false)
  const [voucherToDelete, setVoucherToDelete] = useState<{ id: string; number: string } | null>(null)
  const [voucherToCancel, setVoucherToCancel] = useState<{ id: string; number: string } | null>(null)

  // Subscription and feature limits
  const { subscription, loading: subscriptionLoading } = useSubscription()
  const { canCreate, loading: limitsLoading } = useFeatureLimits()
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false)

  const { formatCurrency, formatDate } = useFormatting()
  const { getDatePlaceholder } = usePreferences()

  const [voucherForm, setVoucherForm] = useState({
    voucherType: "payment",
    date: new Date().toISOString().split('T')[0],
    referenceNo: "",
    narration: "",
    entries: [] as VoucherEntry[],
  })

  useEffect(() => {
    loadData()
  }, [voucherType, statusFilter])

  const loadData = async () => {
    try {
      setLoading(true)
      const [vouchersRes, headsRes] = await Promise.all([
        accountService.getVouchers({
          voucherType: voucherType !== "all" ? voucherType : undefined,
          status: statusFilter !== "all" ? statusFilter : undefined,
        }),
        accountService.getAccountHeads({ isActive: true }),
      ])

      if (vouchersRes.success && vouchersRes.data) {
        setVouchers(Array.isArray(vouchersRes.data) ? vouchersRes.data : vouchersRes.data.data || [])
      }
      if (headsRes.success && headsRes.data) {
        setAccountHeads(headsRes.data)
      }
    } catch (error) {
      console.error("Error loading data:", error)
      toast.error("Failed to load vouchers")
    } finally {
      setLoading(false)
    }
  }

  const openVoucherDialog = (voucher?: Voucher) => {
    if (voucher) {
      setEditingVoucher(voucher)
      setVoucherForm({
        voucherType: voucher.voucherType,
        date: new Date(voucher.date).toISOString().split('T')[0],
        referenceNo: voucher.referenceNo || "",
        narration: voucher.narration || "",
        entries: voucher.entries?.map((e) => ({
          accountHeadId: e.accountHead.id,
          entryType: e.entryType as "debit" | "credit",
          amount: e.amount.toString(),
          narration: e.narration || "",
        })) || [],
      })
    } else {
      setEditingVoucher(null)
      setVoucherForm({
        voucherType: "payment",
        date: new Date().toISOString().split('T')[0],
        referenceNo: "",
        narration: "",
        entries: [
          { accountHeadId: "", entryType: "debit", amount: "", narration: "" },
          { accountHeadId: "", entryType: "credit", amount: "", narration: "" },
        ],
      })
    }
    setVoucherErrors({})
    setEntryErrors({})
    setVoucherDialogOpen(true)
  }

  // Check if user can create vouchers
  const handleCreateClick = async () => {
    // Check subscription status first
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true)
      return
    }

    // Check feature limits
    if (!(await canCreate(FeatureModule.ACCOUNTS))) {
      setIsPlanWarningOpen(true)
      return
    }

    openVoucherDialog()
  }

  const openViewDialog = async (voucherId: string) => {
    try {
      const res = await accountService.getVoucher(voucherId)
      if (res.success && res.data) {
        setViewingVoucher(res.data)
        setViewDialogOpen(true)
      }
    } catch (error) {
      toast.error("Failed to load voucher details")
    }
  }

  const addEntry = () => {
    setVoucherForm({
      ...voucherForm,
      entries: [
        ...voucherForm.entries,
        { accountHeadId: "", entryType: "debit", amount: "", narration: "" },
      ],
    })
  }

  const removeEntry = (index: number) => {
    if (voucherForm.entries.length <= 2) {
      toast.error("At least 2 entries are required")
      return
    }
    setVoucherForm({
      ...voucherForm,
      entries: voucherForm.entries.filter((_, i) => i !== index),
    })
  }

  const updateEntry = (index: number, field: keyof VoucherEntry, value: string) => {
    const newEntries = [...voucherForm.entries]
    newEntries[index] = { ...newEntries[index], [field]: value }
    setVoucherForm({ ...voucherForm, entries: newEntries })
    
    // Clear error for this field
    if (entryErrors[index] && entryErrors[index][field]) {
      const newEntryErrors = { ...entryErrors }
      delete newEntryErrors[index][field]
      if (Object.keys(newEntryErrors[index]).length === 0) {
        delete newEntryErrors[index]
      }
      setEntryErrors(newEntryErrors)
    }
  }

  const validateVoucher = async () => {
    // Clear previous errors
    setEntryErrors({})
    
    if (voucherForm.entries.length < 2) {
      toast.error("At least 2 entries are required")
      return false
    }

    // Check for missing fields and set specific errors
    const newEntryErrors: Record<number, Record<string, string>> = {}
    let hasErrors = false

    voucherForm.entries.forEach((entry, index) => {
      const errors: Record<string, string> = {}
      if (!entry.accountHeadId) {
        errors.accountHeadId = "Account head is required"
        hasErrors = true
      }
      if (!entry.amount || parseFloat(entry.amount) <= 0) {
        errors.amount = "Amount is required and must be greater than 0"
        hasErrors = true
      }
      if (Object.keys(errors).length > 0) {
        newEntryErrors[index] = errors
      }
    })

    if (hasErrors) {
      setEntryErrors(newEntryErrors)
      toast.error("Please fill all required fields in the entries")
      return false
    }

    const entries = voucherForm.entries.filter(
      (e) => e.accountHeadId && e.amount
    )

    if (entries.length < 2) {
      toast.error("At least 2 complete entries are required")
      return false
    }

    try {
      setValidating(true)
      const res = await accountService.validateVoucher(
        entries.map((e) => ({
          accountHeadId: e.accountHeadId,
          entryType: e.entryType,
          amount: parseFloat(e.amount),
        }))
      )

      if (res.success && res.data) {
        if (res.data.valid && res.data.balanced) {
          toast.success("Voucher is valid and balanced")
          setEntryErrors({})
          return true
        } else {
          const errorMessage = res.data.errors?.join(", ") || "Voucher validation failed"
          toast.error(errorMessage)
          return false
        }
      }
      return false
    } catch (error) {
      toast.error("Failed to validate voucher")
      return false
    } finally {
      setValidating(false)
    }
  }

  const handleSubmit = async () => {
    try {
      // Validate with Zod
      const validationData = {
        ...voucherForm,
        referenceNo: voucherForm.referenceNo || undefined,
        narration: voucherForm.narration || undefined,
      }
      
      const result = voucherSchema.safeParse(validationData)
      
      if (!result.success) {
        const formErrors: Record<string, string> = {}
        const entryErrs: Record<number, Record<string, string>> = {}
        
        result.error.issues.forEach((err: any) => {
          const path = err.path
          if (path[0] === "entries" && typeof path[1] === "number") {
            const entryIndex = path[1] as number
            const field = path[2] as string
            if (!entryErrs[entryIndex]) {
              entryErrs[entryIndex] = {}
            }
            entryErrs[entryIndex][field] = err.message
          } else {
            const field = path[0] as string
            formErrors[field] = err.message
          }
        })
        
        setVoucherErrors(formErrors)
        setEntryErrors(entryErrs)
        return
      }

      setVoucherErrors({})
      setEntryErrors({})
      setSavingVoucher(true)

      const entries = voucherForm.entries
        .filter((e) => e.accountHeadId && e.amount)
        .map((e) => ({
          accountHeadId: e.accountHeadId,
          entryType: e.entryType,
          amount: parseFloat(e.amount),
          narration: e.narration || undefined,
        }))

      if (editingVoucher) {
        const res = await accountService.updateVoucher(editingVoucher.id, {
          date: voucherForm.date,
          referenceNo: voucherForm.referenceNo || undefined,
          narration: voucherForm.narration || undefined,
          entries,
        })

        if (res.success) {
          toast.success("Voucher updated successfully")
          setVoucherDialogOpen(false)
          loadData()
        } else {
          toast.error(res.message || "Failed to update voucher")
        }
      } else {
        const res = await accountService.createVoucher({
          voucherType: voucherForm.voucherType,
          date: voucherForm.date,
          referenceNo: voucherForm.referenceNo || undefined,
          narration: voucherForm.narration || undefined,
          entries,
        })

        if (res.success) {
          toast.success("Voucher created successfully")
          setVoucherDialogOpen(false)
          loadData()
        } else {
          toast.error(res.message || "Failed to create voucher")
        }
      }
    } catch (error) {
      console.error("Error saving voucher:", error)
      toast.error("Failed to save voucher")
    } finally {
      setSavingVoucher(false)
    }
  }

  const handleDeleteClick = (voucher: Voucher) => {
    setVoucherToDelete({ id: voucher.id, number: voucher.voucherNumber })
    setDeleteConfirmOpen(true)
  }

  const handleDelete = async () => {
    if (!voucherToDelete) return

    try {
      setDeletingVoucher(voucherToDelete.id)
      const res = await accountService.deleteVoucher(voucherToDelete.id)
      if (res.success) {
        toast.success("Voucher deleted successfully")
        loadData()
        setDeleteConfirmOpen(false)
        setVoucherToDelete(null)
      } else {
        toast.error(res.message || "Failed to delete voucher")
      }
    } catch (error) {
      toast.error("Failed to delete voucher")
    } finally {
      setDeletingVoucher(null)
    }
  }

  const handleApprove = async (voucherId: string) => {
    try {
      setApprovingVoucher(voucherId)
      const res = await accountService.approveVoucher(voucherId)
      if (res.success) {
        toast.success("Voucher approved successfully")
        loadData()
      } else {
        toast.error(res.message || "Failed to approve voucher")
      }
    } catch (error) {
      toast.error("Failed to approve voucher")
    } finally {
      setApprovingVoucher(null)
    }
  }

  const handleCancelClick = (voucher: Voucher) => {
    setVoucherToCancel({ id: voucher.id, number: voucher.voucherNumber })
    setCancelConfirmOpen(true)
  }

  const handleCancel = async () => {
    if (!voucherToCancel) return

    try {
      setCancellingVoucher(voucherToCancel.id)
      const res = await accountService.cancelVoucher(voucherToCancel.id)
      if (res.success) {
        toast.success("Voucher cancelled successfully")
        loadData()
        setCancelConfirmOpen(false)
        setVoucherToCancel(null)
      } else {
        toast.error(res.message || "Failed to cancel voucher")
      }
    } catch (error) {
      toast.error("Failed to cancel voucher")
    } finally {
      setCancellingVoucher(null)
    }
  }

  const calculateTotals = () => {
    const entries = voucherForm.entries.filter((e) => e.accountHeadId && e.amount)
    let totalDebit = 0
    let totalCredit = 0

    entries.forEach((e) => {
      const amount = parseFloat(e.amount) || 0
      if (e.entryType === "debit") {
        totalDebit += amount
      } else {
        totalCredit += amount
      }
    })

    return { totalDebit, totalCredit, difference: Math.abs(totalDebit - totalCredit) }
  }

  const totals = calculateTotals()

  const filteredVouchers = vouchers.filter((v) => {
    const searchLower = searchQuery.toLowerCase()
    const matchesSearch = (
      v.voucherNumber.toLowerCase().includes(searchLower) ||
      v.referenceNo?.toLowerCase().includes(searchLower) ||
      v.narration?.toLowerCase().includes(searchLower)
    )
    return matchesSearch
  })

  const stats = {
    total: filteredVouchers.length,
    draft: filteredVouchers.filter((v) => v.status === "draft").length,
    approved: filteredVouchers.filter((v) => v.status === "approved").length,
    cancelled: filteredVouchers.filter((v) => v.status === "cancelled").length,
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "draft":
        return "bg-gray-100 text-gray-800"
      case "approved":
        return "bg-green-100 text-green-800"
      case "cancelled":
        return "bg-red-100 text-red-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  return (
    <div className="flex flex-col h-full w-full">
      {/* Header */}
      <div className="px-4 py-3 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg md:text-xl font-semibold">Vouchers</h1>
              <PageInfoTooltip pageKey="vouchers" />
            </div>
            <p className="text-xs md:text-sm text-gray-600">Manage payment, receipt, and journal vouchers.</p>
          </div>
          <Button onClick={handleCreateClick} className="flex items-center gap-2">
              <Plus className="h-4 w-4" />
              Create Voucher
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="px-4 py-3  bg-white flex-shrink-0 mx-3">
        <div className="flex gap-3">
          <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search vouchers..."
              className="pl-10"
            />
          </div>
          <Select value={voucherType} onValueChange={setVoucherType}>
            <SelectTrigger className="w-[150px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="payment">Payment</SelectItem>
              <SelectItem value="receipt">Receipt</SelectItem>
              <SelectItem value="journal">Journal</SelectItem>
              <SelectItem value="contra">Contra</SelectItem>
              <SelectItem value="sales">Sales</SelectItem>
              <SelectItem value="purchase">Purchase</SelectItem>
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={(value: any) => setStatusFilter(value)}>
            <SelectTrigger className="w-[150px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Stats */}
      <div className="px-4 py-4  bg-gray-50">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 mb-1">Total Vouchers</p>
                  <p className="text-xl font-semibold">{stats.total}</p>
              </div>
              <Receipt className="h-8 w-8 text-blue-500" />
            </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500 mb-1">Draft</p>
                  <p className="text-xl font-semibold text-orange-600">{stats.draft}</p>
                </div>
                <FileCheck className="h-8 w-8 text-orange-500" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500 mb-1">Approved</p>
                  <p className="text-xl font-semibold text-green-600">{stats.approved}</p>
                </div>
                <Check className="h-8 w-8 text-green-500" />
          </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                  <p className="text-xs text-gray-500 mb-1">Cancelled</p>
                  <p className="text-xl font-semibold text-red-600">{stats.cancelled}</p>
                </div>
                <X className="h-8 w-8 text-red-500" />
              </div>
            </CardContent>
          </Card>
            </div>
          </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <Card>
          <CardContent className="p-0">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : filteredVouchers.length === 0 ? (
              <div className="text-center py-12">
                <Receipt className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-700 mb-2">No vouchers found</h3>
                <p className="text-sm text-gray-500 mb-4">Create your first voucher to get started.</p>
                <Button onClick={handleCreateClick}>Create Voucher</Button>
              </div>
            ) : (
              <ScrollableTable>
              <Table className="min-w-[900px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Voucher #</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created By</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredVouchers.map((voucher) => (
                    <TableRow key={voucher.id}>
                      <TableCell className="font-medium">{voucher.voucherNumber}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{voucher.voucherType}</Badge>
                      </TableCell>
                      <TableCell>{formatDate(voucher.date)}</TableCell>
                      <TableCell>{formatCurrency(voucher.totalAmount)}</TableCell>
                      <TableCell>
                        <Badge className={getStatusColor(voucher.status)} style={{textTransform: 'capitalize'}}>{voucher.status}</Badge>
                      </TableCell>
                      <TableCell>
                        {voucher.creator
                          ? `${voucher.creator.firstName} ${voucher.creator.lastName}`
                          : "-"}
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openViewDialog(voucher.id)}>
                              <Eye className="h-4 w-4 mr-2" />
                              View
                            </DropdownMenuItem>
                            {voucher.status === "draft" && (
                              <>
                                <DropdownMenuItem onClick={() => openVoucherDialog(voucher)}>
                                  <Edit className="h-4 w-4 mr-2" />
                                  Edit
                                </DropdownMenuItem>
                                <DropdownMenuItem 
                                  onClick={() => handleApprove(voucher.id)}
                                  disabled={approvingVoucher === voucher.id}
                                >
                                  {approvingVoucher === voucher.id ? (
                                    <>
                                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                      Approving...
                                    </>
                                  ) : (
                                    <>
                                      <Check className="h-4 w-4 mr-2" />
                                      Approve
                                    </>
                                  )}
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => handleDeleteClick(voucher)}
                                  className="text-red-600"
                                  disabled={deletingVoucher === voucher.id}
                                >
                                  {deletingVoucher === voucher.id ? (
                                    <>
                                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                      Deleting...
                                    </>
                                  ) : (
                                    <>
                                      <Trash2 className="h-4 w-4 mr-2" />
                                      Delete
                                    </>
                                  )}
                                </DropdownMenuItem>
                              </>
                            )}
                            {voucher.status === "approved" && (
                              <DropdownMenuItem
                                onClick={() => handleCancelClick(voucher)}
                                className="text-red-600"
                                disabled={cancellingVoucher === voucher.id}
                              >
                                {cancellingVoucher === voucher.id ? (
                                  <>
                                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                    Cancelling...
                                  </>
                                ) : (
                                  <>
                                    <X className="h-4 w-4 mr-2" />
                                    Cancel
                                  </>
                                )}
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              </ScrollableTable>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Create/Edit Voucher Dialog */}
      <Dialog open={voucherDialogOpen} onOpenChange={setVoucherDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingVoucher ? "Edit Voucher" : "Create Voucher"}
            </DialogTitle>
            <DialogDescription>
              {editingVoucher
                ? "Update voucher details and entries"
                : "Create a new voucher with debit and credit entries"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label htmlFor="voucherType">
                  Voucher Type <span className="text-red-500">*</span>
                </Label>
                <Select
                  value={voucherForm.voucherType}
                  onValueChange={(value) => {
                    setVoucherForm({ ...voucherForm, voucherType: value })
                    if (voucherErrors.voucherType) {
                      setVoucherErrors({ ...voucherErrors, voucherType: "" })
                    }
                  }}
                >
                  <SelectTrigger className={voucherErrors.voucherType ? "border-red-500" : ""}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="payment">Payment</SelectItem>
                    <SelectItem value="receipt">Receipt</SelectItem>
                    <SelectItem value="journal">Journal</SelectItem>
                    <SelectItem value="contra">Contra</SelectItem>
                    <SelectItem value="sales">Sales</SelectItem>
                    <SelectItem value="purchase">Purchase</SelectItem>
                  </SelectContent>
                </Select>
                {voucherErrors.voucherType && (
                  <p className="text-sm text-red-500 mt-1">{voucherErrors.voucherType}</p>
                )}
              </div>
              <div>
                <Label htmlFor="date">
                  Date <span className="text-red-500">*</span>
                </Label>
                <DatePicker
                  value={strToDate(voucherForm.date)}
                  onChange={(d) => {
                    setVoucherForm({ ...voucherForm, date: dateToStr(d) })
                    if (voucherErrors.date) {
                      setVoucherErrors({ ...voucherErrors, date: "" })
                    }
                  }}
                  className={voucherErrors.date ? "border-red-500" : ""}
                />
                {voucherErrors.date && (
                  <p className="text-sm text-red-500 mt-1">{voucherErrors.date}</p>
                )}
              </div>
              <div>
                <Label htmlFor="referenceNo">Reference No</Label>
                <Input
                  id="referenceNo"
                  value={voucherForm.referenceNo}
                  onChange={(e) => {
                    setVoucherForm({ ...voucherForm, referenceNo: e.target.value })
                    if (voucherErrors.referenceNo) {
                      setVoucherErrors({ ...voucherErrors, referenceNo: "" })
                    }
                  }}
                  placeholder="Optional"
                  className={voucherErrors.referenceNo ? "border-red-500" : ""}
                />
                {voucherErrors.referenceNo && (
                  <p className="text-sm text-red-500 mt-1">{voucherErrors.referenceNo}</p>
                )}
              </div>
            </div>

            <div>
              <Label htmlFor="narration">Narration</Label>
              <Textarea
                id="narration"
                value={voucherForm.narration}
                onChange={(e) => {
                  setVoucherForm({ ...voucherForm, narration: e.target.value })
                  if (voucherErrors.narration) {
                    setVoucherErrors({ ...voucherErrors, narration: "" })
                  }
                }}
                placeholder="Optional narration"
                rows={2}
                className={voucherErrors.narration ? "border-red-500" : ""}
              />
              {voucherErrors.narration && (
                <p className="text-sm text-red-500 mt-1">{voucherErrors.narration}</p>
              )}
            </div>

            <div className="border-t pt-4">
              <div className="flex items-center justify-between mb-4">
                <Label>Entries</Label>
                <Button variant="outline" size="sm" onClick={addEntry}>
                  <Plus className="h-4 w-4 mr-1" />
                  Add Entry
                </Button>
      </div>

              <div className="space-y-3">
                {voucherForm.entries.map((entry, index) => (
                  <div key={index} className="grid grid-cols-12 gap-2 items-end p-3 border rounded">
                    <div className="col-span-4">
                      <Label>
                        Account Head <span className="text-red-500">*</span>
                      </Label>
                      <Select
                        value={entry.accountHeadId}
                        onValueChange={(value) => updateEntry(index, "accountHeadId", value)}
                      >
                        <SelectTrigger className={entryErrors[index]?.accountHeadId ? "border-red-500" : ""}>
                          <SelectValue placeholder="Select account" />
                        </SelectTrigger>
                        <SelectContent>
                          {accountHeads.map((head) => (
                            <SelectItem key={head.id} value={head.id}>
                              {head.name} {head.code && `(${head.code})`}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {entryErrors[index]?.accountHeadId && (
                        <p className="text-xs text-red-500 mt-1">{entryErrors[index].accountHeadId}</p>
                      )}
                    </div>
                    <div className="col-span-2">
                      <Label>
                        Type <span className="text-red-500">*</span>
                      </Label>
                      <Select
                        value={entry.entryType}
                        onValueChange={(value: any) => updateEntry(index, "entryType", value)}
                      >
                        <SelectTrigger className={entryErrors[index]?.entryType ? "border-red-500" : ""}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="debit">Debit</SelectItem>
                          <SelectItem value="credit">Credit</SelectItem>
                        </SelectContent>
                      </Select>
                      {entryErrors[index]?.entryType && (
                        <p className="text-xs text-red-500 mt-1">{entryErrors[index].entryType}</p>
                      )}
                    </div>
                    <div className="col-span-2">
                      <Label>
                        Amount <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        type="number"
                        step="0.01"
                        value={entry.amount}
                        onChange={(e) => updateEntry(index, "amount", e.target.value)}
                        placeholder="0.00"
                        className={entryErrors[index]?.amount ? "border-red-500" : ""}
                      />
                      {entryErrors[index]?.amount && (
                        <p className="text-xs text-red-500 mt-1">{entryErrors[index].amount}</p>
                      )}
                    </div>
                    <div className="col-span-3">
                      <Label>Narration</Label>
                      <Input
                        value={entry.narration}
                        onChange={(e) => updateEntry(index, "narration", e.target.value)}
                        placeholder="Optional"
                        className={entryErrors[index]?.narration ? "border-red-500" : ""}
                      />
                      {entryErrors[index]?.narration && (
                        <p className="text-xs text-red-500 mt-1">{entryErrors[index].narration}</p>
                      )}
                    </div>
                    <div className="col-span-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeEntry(index)}
                        disabled={voucherForm.entries.length <= 2}
                      >
                        <Trash2 className="h-4 w-4 text-red-600" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
              {voucherErrors.entries && (
                <p className="text-sm text-red-500 mt-2">{voucherErrors.entries}</p>
              )}

              <div className="mt-4 p-4 bg-gray-50 rounded flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div>
                    <span className="text-sm text-gray-500">Total Debit: </span>
                    <span className="font-semibold">{formatCurrency(totals.totalDebit)}</span>
                  </div>
                  <div>
                    <span className="text-sm text-gray-500">Total Credit: </span>
                    <span className="font-semibold">{formatCurrency(totals.totalCredit)}</span>
                  </div>
                  <div>
                    {totals.difference > 0.01 ? (
                      <div className="flex items-center gap-2 text-red-600">
                        <AlertCircle className="h-4 w-4" />
                        <span className="text-sm">Difference: {formatCurrency(totals.difference)}</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-green-600">
                        <Check className="h-4 w-4" />
                        <span className="text-sm">Balanced</span>
                      </div>
                    )}
                  </div>
                </div>
                <Button
                  variant="outline"
                  onClick={validateVoucher}
                  disabled={validating}
                >
                  {validating ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4 mr-2" />
                  )}
                  Validate
                </Button>
            </div>
            </div>
          </div>

          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setVoucherDialogOpen(false)}
              disabled={savingVoucher}
            >
              Cancel
            </Button>
            <Button 
              onClick={handleSubmit} 
              disabled={totals.difference > 0.01 || savingVoucher}
            >
              {savingVoucher ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  {editingVoucher ? "Updating..." : "Creating..."}
                </>
              ) : (
                editingVoucher ? "Update" : "Create"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Voucher Dialog */}
      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Voucher Details - {viewingVoucher?.voucherNumber}</DialogTitle>
            <DialogDescription>View complete voucher information</DialogDescription>
          </DialogHeader>

          {viewingVoucher && (
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label>Voucher Type</Label>
                  <p className="font-medium">{viewingVoucher.voucherType}</p>
                </div>
                <div>
                  <Label>Date</Label>
                  <p className="font-medium">{formatDate(viewingVoucher.date)}</p>
                </div>
                <div>
                  <Label>Status</Label>
                  <Badge className={`mt-1 ${getStatusColor(viewingVoucher.status)}`} style={{textTransform: 'capitalize'}}>{viewingVoucher.status}</Badge>
        </div>
      </div>

              {viewingVoucher.referenceNo && (
                <div>
                  <Label>Reference No</Label>
                  <p className="font-medium">{viewingVoucher.referenceNo}</p>
                </div>
              )}

              {viewingVoucher.narration && (
                <div>
                  <Label>Narration</Label>
                  <p className="font-medium">{viewingVoucher.narration}</p>
          </div>
              )}

              <div className="border-t pt-4">
                <Label className="mb-4 block">Entries</Label>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Account Head</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Narration</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {viewingVoucher.entries?.map((entry, index) => (
                      <TableRow key={entry.id || index}>
                        <TableCell>
                          {entry.accountHead.name}
                          {entry.accountHead.code && (
                            <span className="text-xs text-gray-500 ml-2">({entry.accountHead.code})</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={entry.entryType === "debit" ? "default" : "secondary"}>
                            {entry.entryType}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatCurrency(entry.amount)}
                        </TableCell>
                        <TableCell>{entry.narration || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
        </div>
      </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Voucher</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete voucher "{voucherToDelete?.number}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 mt-4">
            <Button
              variant="outline"
              onClick={() => {
                setDeleteConfirmOpen(false)
                setVoucherToDelete(null)
              }}
              disabled={deletingVoucher !== null}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deletingVoucher !== null}
            >
              {deletingVoucher ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Cancel Confirmation Dialog */}
      <Dialog open={cancelConfirmOpen} onOpenChange={setCancelConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Voucher</DialogTitle>
            <DialogDescription>
              Are you sure you want to cancel voucher "{voucherToCancel?.number}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 mt-4">
            <Button
              variant="outline"
              onClick={() => {
                setCancelConfirmOpen(false)
                setVoucherToCancel(null)
              }}
              disabled={cancellingVoucher !== null}
            >
              No, Keep It
            </Button>
            <Button
              variant="destructive"
              onClick={handleCancel}
              disabled={cancellingVoucher !== null}
            >
              {cancellingVoucher ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Cancelling...
                </>
              ) : (
                "Yes, Cancel Voucher"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Plan Warning Dialog */}
      <PlanWarningDialog
        open={isPlanWarningOpen}
        onOpenChange={setIsPlanWarningOpen}
        feature={FeatureModule.ACCOUNTS}
        action="create vouchers"
      />
    </div>
  )
}
