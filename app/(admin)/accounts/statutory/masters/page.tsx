"use client"

import { useState, useEffect } from "react"
import { Search, Plus, Edit, Trash2, Loader2 } from "lucide-react"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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

export default function StatutoryMastersPage() {
  const [searchQuery, setSearchQuery] = useState("")
  const [masterTypeFilter, setMasterTypeFilter] = useState<"all" | "gst_registration" | "gst_classification">("all")
  const [masters, setMasters] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingMaster, setEditingMaster] = useState<any>(null)
  const [saving, setSaving] = useState(false)
  const [deletingMaster, setDeletingMaster] = useState<string | null>(null)

  // Subscription and feature limits
  const { subscription, loading: subscriptionLoading } = useSubscription()
  const { canCreate, loading: limitsLoading } = useFeatureLimits()
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [masterToDelete, setMasterToDelete] = useState<{ id: string; name: string } | null>(null)

  const [form, setForm] = useState({
    masterType: "gst_registration" as "gst_registration" | "gst_classification",
    name: "",
    code: "",
    description: "",
  })

  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    loadData()
  }, [masterTypeFilter])

  const loadData = async () => {
    try {
      setLoading(true)
      const res = await accountService.getStatutoryMasters({
        masterType: masterTypeFilter === "all" ? undefined : masterTypeFilter,
      })

      if (res.success && res.data) {
        setMasters(res.data)
      }
    } catch (error) {
      console.error("Error loading statutory masters:", error)
      toast.error("Failed to load statutory masters")
    } finally {
      setLoading(false)
    }
  }

  const openDialog = (master?: any) => {
    if (master) {
      setEditingMaster(master)
      setForm({
        masterType: master.masterType,
        name: master.name,
        code: master.code || "",
        description: master.description || "",
      })
    } else {
      setEditingMaster(null)
      setForm({
        masterType: "gst_registration",
        name: "",
        code: "",
        description: "",
      })
    }
    setErrors({})
    setDialogOpen(true)
  }

  // Check if user can create statutory masters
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
    if (!form.masterType) {
      newErrors.masterType = "Master type is required"
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      return
    }

    setSaving(true)
    try {
      if (editingMaster) {
        const res = await accountService.updateStatutoryMaster(editingMaster.id, form)
        if (res.success) {
          toast.success("Statutory master updated successfully")
          setDialogOpen(false)
          loadData()
        } else {
          toast.error(res.message || "Failed to update statutory master")
        }
      } else {
        const res = await accountService.createStatutoryMaster(form)
        if (res.success) {
          toast.success("Statutory master created successfully")
          setDialogOpen(false)
          loadData()
        } else {
          toast.error(res.message || "Failed to create statutory master")
        }
      }
    } catch (error: any) {
      console.error("Error saving statutory master:", error)
      toast.error(error.message || "Failed to save statutory master")
    } finally {
      setSaving(false)
    }
  }

  const handleEditClick = (master: any) => {
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true)
      return
    }
    openDialog(master)
  }

  const handleDeleteClick = (master: any) => {
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true)
      return
    }
    setMasterToDelete({ id: master.id, name: master.name })
    setDeleteConfirmOpen(true)
  }

  const handleDeleteConfirm = async () => {
    if (!masterToDelete) return

    setDeletingMaster(masterToDelete.id)
    setDeleteConfirmOpen(false)
    try {
      const res = await accountService.deleteStatutoryMaster(masterToDelete.id)
      if (res.success) {
        toast.success("Statutory master deleted successfully")
        loadData()
      } else {
        toast.error(res.message || "Failed to delete statutory master")
      }
    } catch (error: any) {
      console.error("Error deleting statutory master:", error)
      toast.error(error.message || "Failed to delete statutory master")
    } finally {
      setDeletingMaster(null)
      setMasterToDelete(null)
    }
  }

  const filteredMasters = masters.filter((master) => {
    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      return (
        master.name.toLowerCase().includes(query) ||
        master.code?.toLowerCase().includes(query) ||
        master.description?.toLowerCase().includes(query)
      )
    }
    return true
  })

  return (
    <div className="flex flex-col h-full w-full px-4 py-3">
      <div className="flex items-center justify-between py-3  flex-shrink-0">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg md:text-xl font-semibold">Statutory Masters</h1>
            <PageInfoTooltip pageKey="statutory" />
          </div>
          <p className="text-xs md:text-sm text-gray-600">Manage GST Registration and GST Classification</p>
        </div>
        <Button onClick={handleCreateClick}>
          <Plus className="h-4 w-4 mr-2" />
          Add Master
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Statutory Masters</CardTitle>
            <div className="flex items-center gap-2">
              <Input
                placeholder="Search masters..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-64"
              />
              <Select value={masterTypeFilter} onValueChange={(value: any) => setMasterTypeFilter(value)}>
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="gst_registration">GST Registration</SelectItem>
                  <SelectItem value="gst_classification">GST Classification</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : filteredMasters.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No statutory masters found
            </div>
          ) : (
            <ScrollableTable>
            <Table className="min-w-[900px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredMasters.map((master) => (
                  <TableRow key={master.id}>
                    <TableCell>
                      <Badge variant="outline">
                        {master.masterType === "gst_registration" ? "GST Registration" : "GST Classification"}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-medium">{master.name}</TableCell>
                    <TableCell>{master.code || "-"}</TableCell>
                    <TableCell className="max-w-xs truncate">{master.description || "-"}</TableCell>
                    <TableCell>
                      <Badge className={master.isActive ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>
                        {master.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEditClick(master)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteClick(master)}
                          disabled={deletingMaster === master.id}
                        >
                          {deletingMaster === master.id ? (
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
            <DialogTitle>{editingMaster ? "Edit Statutory Master" : "Create Statutory Master"}</DialogTitle>
            <DialogDescription>
              {editingMaster ? "Update statutory master details" : "Add a new statutory master"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <Label>
                Master Type <span className="text-red-500">*</span>
              </Label>
              <Select
                value={form.masterType}
                onValueChange={(value: any) => {
                  setForm({ ...form, masterType: value })
                  if (errors.masterType) {
                    setErrors({ ...errors, masterType: "" })
                  }
                }}
                disabled={!!editingMaster}
              >
                <SelectTrigger className={errors.masterType ? "border-red-500" : ""}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="gst_registration">GST Registration</SelectItem>
                  <SelectItem value="gst_classification">GST Classification</SelectItem>
                </SelectContent>
              </Select>
              {errors.masterType && <p className="text-sm text-red-500 mt-1">{errors.masterType}</p>}
            </div>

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
                placeholder="Enter name"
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
                  {editingMaster ? "Updating..." : "Creating..."}
                </>
              ) : (
                editingMaster ? "Update" : "Create"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Statutory Master</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{masterToDelete?.name}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setDeleteConfirmOpen(false)
                setMasterToDelete(null)
              }}
              disabled={deletingMaster !== null}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteConfirm}
              disabled={deletingMaster !== null}
            >
              {deletingMaster ? (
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
        action="create statutory masters"
      />
    </div>
  )
}

