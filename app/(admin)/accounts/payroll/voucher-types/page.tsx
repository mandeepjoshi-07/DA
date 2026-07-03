"use client"

import { useState, useEffect } from "react"
import { Search, Plus, Edit, Trash2, Loader2, Briefcase } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "sonner"
import { accountService } from "@/lib/services/account.service"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import { useSubscription } from "@/hooks/use-subscription"
import { useFeatureLimits } from "@/hooks/use-feature-limits"
import { PlanWarningDialog } from "@/components/plan-warning-dialog"
import { isSubscriptionActive } from "@/lib/utils/subscription-utils"
import { FeatureModule } from "@/lib/enums/feature-module"
import { ScrollableTable } from "@/components/ui/scrollable-table"

export default function PayrollVoucherTypesPage() {
  const [searchQuery, setSearchQuery] = useState("")
  const [voucherTypes, setVoucherTypes] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingVoucherType, setEditingVoucherType] = useState<any>(null)
  const [saving, setSaving] = useState(false)
  const [deletingVoucherType, setDeletingVoucherType] = useState<string | null>(null)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [voucherTypeToDelete, setVoucherTypeToDelete] = useState<{ id: string; name: string } | null>(null)

  // Subscription and feature limits
  const { subscription, loading: subscriptionLoading } = useSubscription()
  const { canCreate, loading: limitsLoading } = useFeatureLimits()
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false)

  const [form, setForm] = useState({
    name: "",
    code: "",
    description: "",
  })

  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    try {
      setLoading(true)
      const res = await accountService.getPayrollVoucherTypes()

      if (res.success && res.data) {
        setVoucherTypes(res.data)
      }
    } catch (error) {
      console.error("Error loading payroll voucher types:", error)
      toast.error("Failed to load payroll voucher types")
    } finally {
      setLoading(false)
    }
  }

  const openDialog = (voucherType?: any) => {
    if (voucherType) {
      setEditingVoucherType(voucherType)
      setForm({
        name: voucherType.name,
        code: voucherType.code || "",
        description: voucherType.description || "",
      })
    } else {
      setEditingVoucherType(null)
      setForm({
        name: "",
        code: "",
        description: "",
      })
    }
    setErrors({})
    setDialogOpen(true)
  }

  // Check if user can create payroll voucher types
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

    openDialog()
  }

  const handleSubmit = async () => {
    // Validation
    const newErrors: Record<string, string> = {}
    if (!form.name.trim()) {
      newErrors.name = "Name is required"
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      return
    }

    setSaving(true)
    try {
      if (editingVoucherType) {
        const res = await accountService.updatePayrollVoucherType(editingVoucherType.id, form)
        if (res.success) {
          toast.success("Payroll voucher type updated successfully")
          setDialogOpen(false)
          loadData()
        } else {
          toast.error(res.message || "Failed to update payroll voucher type")
        }
      } else {
        const res = await accountService.createPayrollVoucherType(form)
        if (res.success) {
          toast.success("Payroll voucher type created successfully")
          setDialogOpen(false)
          loadData()
        } else {
          toast.error(res.message || "Failed to create payroll voucher type")
        }
      }
    } catch (error: any) {
      console.error("Error saving payroll voucher type:", error)
      toast.error(error.message || "Failed to save payroll voucher type")
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteClick = (voucherType: any) => {
    setVoucherTypeToDelete({ id: voucherType.id, name: voucherType.name })
    setDeleteConfirmOpen(true)
  }

  const handleDeleteConfirm = async () => {
    if (!voucherTypeToDelete) return

    setDeletingVoucherType(voucherTypeToDelete.id)
    setDeleteConfirmOpen(false)
    try {
      const res = await accountService.deletePayrollVoucherType(voucherTypeToDelete.id)
      if (res.success) {
        toast.success("Payroll voucher type deleted successfully")
        loadData()
      } else {
        toast.error(res.message || "Failed to delete payroll voucher type")
      }
    } catch (error: any) {
      console.error("Error deleting payroll voucher type:", error)
      toast.error(error.message || "Failed to delete payroll voucher type")
    } finally {
      setDeletingVoucherType(null)
      setVoucherTypeToDelete(null)
    }
  }

  const filteredVoucherTypes = voucherTypes.filter((voucherType) => {
    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      return (
        voucherType.name.toLowerCase().includes(query) ||
        voucherType.code?.toLowerCase().includes(query) ||
        voucherType.description?.toLowerCase().includes(query)
      )
    }
    return true
  })

  return (
    <div className="px-4 py-3  flex-shrink-0">
      <div className="flex items-center justify-between py-3  flex-shrink-0">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg md:text-xl font-semibold flex items-center gap-2">
              <Briefcase className="h-8 w-8" />
              Payroll Voucher Types
            </h1>
            <PageInfoTooltip pageKey="payroll-vouchers" />
          </div>
          <p className="text-xs md:text-sm text-gray-600">Manage payroll voucher type configurations</p>
        </div>
        <Button onClick={handleCreateClick}>
          <Plus className="h-4 w-4 mr-2" />
          Add Voucher Type
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Payroll Voucher Types</CardTitle>
            <Input
              placeholder="Search voucher types..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-64"
            />
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : filteredVoucherTypes.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No payroll voucher types found
            </div>
          ) : (
            <ScrollableTable>
            <Table className="min-w-[900px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredVoucherTypes.map((voucherType) => (
                  <TableRow key={voucherType.id}>
                    <TableCell className="font-medium">{voucherType.name}</TableCell>
                    <TableCell>{voucherType.code || "-"}</TableCell>
                    <TableCell className="max-w-xs truncate">{voucherType.description || "-"}</TableCell>
                    <TableCell>
                      <Badge className={voucherType.isActive ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>
                        {voucherType.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openDialog(voucherType)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteClick(voucherType)}
                          disabled={deletingVoucherType === voucherType.id}
                        >
                          {deletingVoucherType === voucherType.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4 text-red-600" />
                          )}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </ScrollableTable>
          )}
        </CardContent>
      </Card>

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingVoucherType ? "Edit Payroll Voucher Type" : "Create Payroll Voucher Type"}
            </DialogTitle>
            <DialogDescription>
              {editingVoucherType
                ? "Update payroll voucher type details"
                : "Add a new payroll voucher type"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <Label>
                Name <span className="text-red-500">*</span>
              </Label>
              <Input
                value={form.name}
                onChange={(e) => {
                  setForm({ ...form, name: e.target.value })
                  if (errors.name) {
                    setErrors({ ...errors, name: "" })
                  }
                }}
                placeholder="Enter voucher type name"
                className={errors.name ? "border-red-500" : ""}
              />
              {errors.name && <p className="text-sm text-red-500 mt-1">{errors.name}</p>}
            </div>

            <div>
              <Label>Code</Label>
              <Input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="Enter code (optional)"
              />
              <p className="text-xs text-muted-foreground mt-1">Unique code for this voucher type</p>
            </div>

            <div>
              <Label>Description</Label>
              <Textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Enter description (optional)"
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  {editingVoucherType ? "Updating..." : "Creating..."}
                </>
              ) : (
                editingVoucherType ? "Update" : "Create"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Payroll Voucher Type</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{voucherTypeToDelete?.name}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setDeleteConfirmOpen(false)
                setVoucherTypeToDelete(null)
              }}
              disabled={deletingVoucherType !== null}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteConfirm}
              disabled={deletingVoucherType !== null}
            >
              {deletingVoucherType ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Plan Warning Dialog */}
      <PlanWarningDialog
        open={isPlanWarningOpen}
        onOpenChange={setIsPlanWarningOpen}
        feature={FeatureModule.ACCOUNTS}
        action="create payroll voucher types"
      />
    </div>
  )
}

