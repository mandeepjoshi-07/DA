"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Calendar,
  Clock,
  Play,
  CheckCircle,
  CheckCircle2,
  X,
  Loader2,
  Wrench,
  MapPin,
  User,
  Building2,
  ClipboardList,
  AlertTriangle,
  RefreshCw,
  Pencil,
  Eye,
  History,
  Package,
  Plus,
  Trash2,
  FileText,
} from "lucide-react"
import { useMaintenanceRecord, useMaintenanceActions } from "@/hooks/use-maintenance"
import { maintenanceService } from "@/lib/services/maintenance.service"
import { MaintenanceFormDialog } from "./maintenance-form-dialog"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { formatStatusText } from "@/lib/utils"
import api from "@/lib/axios"
import { toast } from "sonner"
import { MaintenanceHistoryTimeline } from "./maintenance-history-timeline"

interface MaintenanceDetailsDialogProps {
  maintenanceId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
  minDate?: string
  disablePastDates?: boolean
  /** When true, shows admin management actions instead of the worker Start Work banner */
  adminMode?: boolean
}

function statusConfig(status: string) {
  switch (status) {
    case "scheduled":   return { label: "Scheduled",        color: "bg-blue-50 border-blue-200 text-blue-700",   icon: <Calendar className="h-4 w-4 text-blue-600" /> }
    case "in_progress": return { label: "Work In Progress",  color: "bg-yellow-50 border-yellow-200 text-yellow-700", icon: <RefreshCw className="h-4 w-4 text-yellow-600" /> }
    case "completed":   return { label: "Completed",         color: "bg-green-50 border-green-200 text-green-700",  icon: <CheckCircle className="h-4 w-4 text-green-600" /> }
    case "overdue":     return { label: "Overdue — Action Needed", color: "bg-red-50 border-red-200 text-red-700", icon: <AlertTriangle className="h-4 w-4 text-red-600" /> }
    case "cancelled":   return { label: "Cancelled",          color: "bg-gray-50 border-gray-200 text-gray-500",   icon: <X className="h-4 w-4 text-gray-400" /> }
    default:            return { label: formatStatusText(status), color: "bg-gray-50 border-gray-200 text-gray-600", icon: <Wrench className="h-4 w-4" /> }
  }
}

function priorityConfig(priority: string) {
  switch (priority) {
    case "critical": return "bg-red-100 text-red-700 border-red-200"
    case "high":     return "bg-orange-100 text-orange-700 border-orange-200"
    case "medium":   return "bg-yellow-100 text-yellow-700 border-yellow-200"
    default:         return "bg-gray-100 text-gray-600 border-gray-200"
  }
}

export function MaintenanceDetailsDialog({
  maintenanceId,
  open,
  onOpenChange,
  onSuccess,
  minDate,
  disablePastDates,
  adminMode = false,
}: MaintenanceDetailsDialogProps) {
  const [showEditDialog, setShowEditDialog] = useState(false)
  const [showAdminAssignDialog, setShowAdminAssignDialog] = useState(false)
  const [adminAssignWorkerId, setAdminAssignWorkerId] = useState("")
  const [adminAssigning, setAdminAssigning] = useState(false)
  const [showCancelConfirm, setShowCancelConfirm] = useState(false)
  const [completionNotes, setCompletionNotes] = useState("")
  const [actualDuration, setActualDuration] = useState<number | undefined>()
  const [actualCost, setActualCost] = useState<number | undefined>()
  const [showCompletionForm, setShowCompletionForm] = useState(false)
  const [partsEnabled, setPartsEnabled] = useState(false)
  const [parts, setParts] = useState<Array<{ id: string; name: string; qty: string; unitPrice: string }>>([])
  const [showReport, setShowReport] = useState(false)
  const [taxConfig, setTaxConfig] = useState<{ taxRateDefault?: number; taxType?: string; taxCountry?: string } | null>(null)
  const [workers, setWorkers] = useState<Array<{ id: string; firstName: string; lastName: string; email: string; role: string }>>([])

  const addPart = () => setParts(p => [...p, { id: Math.random().toString(36).slice(2), name: "", qty: "1", unitPrice: "" }])
  const removePart = (id: string) => setParts(p => p.filter(x => x.id !== id))
  const updatePart = (id: string, field: string, value: string) => setParts(p => p.map(x => x.id === id ? { ...x, [field]: value } : x))
  const [assigningTaskIndex, setAssigningTaskIndex] = useState<number | null>(null)
  const [assignTaskDialogOpen, setAssignTaskDialogOpen] = useState(false)
  const [selectedTaskIndex, setSelectedTaskIndex] = useState<number | null>(null)
  const [selectedWorkerId, setSelectedWorkerId] = useState<string>("")
  const [uploadingImg, setUploadingImg] = useState<"before" | "after" | null>(null)

  const handleUploadImage = async (type: "before" | "after", file: File) => {
    const fd = new FormData()
    fd.append("file", file)
    fd.append("type", type)
    setUploadingImg(type)
    try {
      const res = await api.post(`/api/maintenance/${maintenanceId}/images`, fd)
      if (res.data.success) { toast.success("Image uploaded"); refresh() }
      else toast.error(res.data.error || "Upload failed")
    } catch { toast.error("Upload failed") }
    finally { setUploadingImg(null) }
  }

  const handleRemoveImage = async (type: "before" | "after", filename: string) => {
    try {
      const res = await api.post(`/api/maintenance/${maintenanceId}/images/remove`, { type, filename })
      if (res.data.success) refresh()
      else toast.error("Remove failed")
    } catch { toast.error("Remove failed") }
  }

  const { record, loading, refresh } = useMaintenanceRecord(maintenanceId) as any
  const { getCurrencySymbol, formatCurrency, formatDate } = useFormatting()
  const {
    startMaintenance,
    completeMaintenance,
    cancelMaintenance,
    startingLoading,
    completingLoading,
    cancellingLoading,
    loading: actionLoading,
  } = useMaintenanceActions()

  const handleStart = async () => {
    const result = await startMaintenance(maintenanceId)
    if (result) refresh()
  }

  const handleComplete = async () => {
    const validParts = partsEnabled
      ? parts.filter(p => p.name.trim() && Number(p.qty) > 0 && Number(p.unitPrice) >= 0)
           .map(p => ({ name: p.name.trim(), qty: Number(p.qty), unitPrice: Number(p.unitPrice) }))
      : []
    const result = await completeMaintenance(maintenanceId, {
      completionNotes,
      actualDuration,
      cost: actualCost,
      partsUsed: validParts.length > 0 ? validParts : undefined,
    })
    if (result) {
      setShowCompletionForm(false)
      setCompletionNotes("")
      setActualDuration(undefined)
      setActualCost(undefined)
      setPartsEnabled(false)
      setParts([])
      setShowReport(false)
      refresh()
      onSuccess?.()
    }
  }

  const handleCancel = async () => {
    const result = await cancelMaintenance(maintenanceId, "Cancelled by user")
    if (result) refresh()
  }

  const handleAdminAssignWorker = async () => {
    if (!adminAssignWorkerId) return
    try {
      setAdminAssigning(true)
      const response = await api.post(`/api/maintenance/${maintenanceId}/assign`, { assignedTo: adminAssignWorkerId })
      if (response.data.success) {
        toast.success("Associate assigned successfully")
        setShowAdminAssignDialog(false)
        setAdminAssignWorkerId("")
        refresh()
        onSuccess?.()
      } else {
        toast.error(response.data.error || "Failed to assign associate")
      }
    } catch (error: any) {
      toast.error(error.response?.data?.error || "Failed to assign associate")
    } finally {
      setAdminAssigning(false)
    }
  }

  const handleEditSuccess = () => {
    setShowEditDialog(false)
    refresh()
    onSuccess?.()
  }

  useEffect(() => {
    if (open) {
      fetchWorkers()
      fetch("/api/company/tax-config")
        .then(r => r.json())
        .then(d => { if (d.success && d.data) setTaxConfig(d.data) })
        .catch(() => {})
    }
  }, [open])

  const fetchWorkers = async () => {
    try {
      const response = await api.get("/api/users?role=worker,technician,user")
      if (response.data.success) setWorkers(response.data.data || [])
    } catch { /* silent */ }
  }

  const handleAssignTask = (taskIndex: number) => {
    setSelectedTaskIndex(taskIndex)
    setSelectedWorkerId("")
    setAssignTaskDialogOpen(true)
  }

  const handleConfirmAssignTask = async () => {
    if (selectedTaskIndex === null || !selectedWorkerId) return
    try {
      setAssigningTaskIndex(selectedTaskIndex)
      const response = await api.post(
        `/api/maintenance/${maintenanceId}/tasks/${selectedTaskIndex}/assign`,
        { assignedTo: selectedWorkerId }
      )
      if (response.data.success) {
        toast.success("Task assigned successfully")
        setAssignTaskDialogOpen(false)
        setSelectedTaskIndex(null)
        setSelectedWorkerId("")
        refresh()
        onSuccess?.()
      } else {
        toast.error(response.data.error || "Failed to assign task")
      }
    } catch (error: any) {
      toast.error(error.response?.data?.error || "Failed to assign task")
    } finally {
      setAssigningTaskIndex(null)
    }
  }

  const tasks: any[] = record?.tasks && Array.isArray(record.tasks) ? record.tasks : []
  const completedTaskCount = tasks.filter((t: any) => t.status === "completed" || t.completed === true).length

  if (loading) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Loading…</DialogTitle>
            <DialogDescription>Fetching maintenance details</DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  if (!record) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Not Found</DialogTitle>
            <DialogDescription>This maintenance record could not be found.</DialogDescription>
          </DialogHeader>
          <div className="flex justify-end">
            <Button onClick={() => onOpenChange(false)}>Close</Button>
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  const displayStatus = record.derivedStatus || record.status
  const sc = statusConfig(displayStatus)
  const isActive = record.status !== "cancelled" && record.status !== "completed"
  const assignedWorker = workers.find(w => w.id === record.assignedTo)

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">

          {/* ── Header ──────────────────────────────────────────────────────── */}
          <DialogHeader className="pb-0">
            {/* pr-10 reserves space for the shadcn close (X) button so they never overlap */}
            <div className="mt-2 pr-10 space-y-1">
              <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border ${sc.color}`}>
                {sc.icon} {sc.label}
              </span>
              <DialogTitle className="text-xl leading-snug">{record.title}</DialogTitle>
              <DialogDescription className="flex items-center gap-1.5 text-sm">
                <Wrench className="h-3.5 w-3.5 flex-shrink-0" />
                {record.equipmentName}
                {record.equipmentLocation && (
                  <><span className="text-gray-300">·</span><MapPin className="h-3.5 w-3.5 flex-shrink-0" />{record.equipmentLocation}</>
                )}
              </DialogDescription>
            </div>
          </DialogHeader>

          {/* ── Admin Action Bar ─────────────────────────────────────────────── */}
          {adminMode && isActive && !showCompletionForm && (
            <div className="rounded-lg border bg-muted/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex-1 text-sm">
                {!record.assignedTo ? (
                  <span className="flex items-center gap-1.5 text-amber-700 font-medium">
                    <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                    No associate assigned
                  </span>
                ) : (
                  <span className="text-gray-700">
                    Assigned to{" "}
                    <strong>{assignedWorker ? `${assignedWorker.firstName} ${assignedWorker.lastName}` : "a worker"}</strong>
                    {record.status === "in_progress" && " · Currently in progress"}
                    {(record.derivedStatus || record.status) === "overdue" && (
                      <span className="text-red-600 ml-1">· Overdue, needs immediate attention</span>
                    )}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                <Button size="sm" variant="outline" onClick={() => { setAdminAssignWorkerId(record.assignedTo || ""); setShowAdminAssignDialog(true) }}>
                  <User className="mr-1.5 h-3.5 w-3.5" />
                  {record.assignedTo ? "Reassign" : "Assign Associate"}
                </Button>
                <Button size="sm" variant="outline" onClick={() => setShowEditDialog(true)}>
                  <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit
                </Button>
                <Button size="sm" onClick={() => setShowCompletionForm(true)} className="bg-green-600 hover:bg-green-700">
                  <CheckCircle className="mr-1.5 h-3.5 w-3.5" /> Mark Complete
                </Button>
                {(record.status === "scheduled" || record.status === "overdue") && (
                  <Button size="sm" variant="outline" onClick={() => setShowCancelConfirm(true)} disabled={actionLoading}
                    className="text-red-600 border-red-200 hover:bg-red-50">
                    <X className="mr-1.5 h-3.5 w-3.5" /> Cancel
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* ── Worker Action Banner (shown when work is pending, non-admin) ───── */}
          {!adminMode && isActive && !showCompletionForm && (
            <div className="rounded-lg border bg-muted/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex-1">
                {record.status === "scheduled" && (
                  <p className="text-sm font-medium text-gray-700">
                    Ready to start? Click <strong>Start Work</strong> to begin this service.
                  </p>
                )}
                {record.status === "in_progress" && (
                  <p className="text-sm font-medium text-gray-700">
                    Work is in progress. Click <strong>Mark as Done</strong> when the service is complete.
                  </p>
                )}
                {(record.derivedStatus || record.status) === "overdue" && (
                  <p className="text-sm font-medium text-red-600">
                    This service is {record.daysOverdue || 1} day{(record.daysOverdue || 1) > 1 ? "s" : ""} overdue. Please start and complete it as soon as possible.
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                {(record.status === "scheduled" || record.status === "overdue") && (
                  <Button size="sm" onClick={handleStart} disabled={actionLoading} className="bg-blue-600 hover:bg-blue-700">
                    {startingLoading ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Play className="mr-1.5 h-3.5 w-3.5" />}
                    Start Work
                  </Button>
                )}
                {record.status === "in_progress" && (
                  <Button size="sm" onClick={() => setShowCompletionForm(true)} disabled={actionLoading} className="bg-green-600 hover:bg-green-700">
                    <CheckCircle className="mr-1.5 h-3.5 w-3.5" /> Mark as Done
                  </Button>
                )}
                {(record.status === "scheduled" || record.status === "overdue") && (
                  <Button size="sm" variant="outline" onClick={() => setShowCancelConfirm(true)} disabled={actionLoading}
                    className="text-red-600 border-red-200 hover:bg-red-50">
                    <X className="mr-1.5 h-3.5 w-3.5" /> Cancel
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* ── Cancel Confirmation ──────────────────────────────────────────── */}
          {showCancelConfirm && (
            <div className="rounded-lg border border-red-200 bg-red-50/60 px-4 py-3 space-y-2">
              <p className="text-sm font-semibold text-red-700">Cancel this service?</p>
              <p className="text-xs text-muted-foreground">This will permanently mark the service as cancelled and cannot be undone.</p>
              <div className="flex gap-2 pt-1">
                <Button size="sm" variant="outline" onClick={() => setShowCancelConfirm(false)} disabled={cancellingLoading}>
                  Keep It
                </Button>
                <Button size="sm" className="bg-red-600 hover:bg-red-700" onClick={async () => { await handleCancel(); setShowCancelConfirm(false) }} disabled={cancellingLoading}>
                  {cancellingLoading ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
                  Yes, Cancel Service
                </Button>
              </div>
            </div>
          )}

          {/* ── Completion Form ──────────────────────────────────────────────── */}
          {showCompletionForm && (() => {
            const template = (record as any).maintenanceTemplate
            const isPaid = template?.serviceType === "paid" || template?.serviceType === "amc"
            const currency = getCurrencySymbol()
            const isINR = currency === "₹"
            const isIndiaTax = isINR && ["india", "in"].includes((taxConfig?.taxCountry || "").trim().toLowerCase())
            const GST_RATE = isIndiaTax ? (taxConfig?.taxRateDefault || 0) / 100 : 0
            const partsSubtotal = parts.reduce((s, p) => s + (Number(p.qty) || 0) * (Number(p.unitPrice) || 0), 0)
            const partsGst = isIndiaTax && partsEnabled ? partsSubtotal * GST_RATE : 0
            const partsTotal = partsSubtotal + partsGst
            const serviceCost = actualCost || 0
            const grandTotal = serviceCost + partsTotal

            return (
            <Card className="border-green-200 bg-green-50/40">
              <CardHeader className="pb-3">
                <CardTitle className="text-base text-green-800 flex items-center gap-2">
                  <CheckCircle className="h-4 w-4" /> Complete This Service
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Time + Service Cost */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="actualDuration">Time Taken (hours)</Label>
                    <Input
                      id="actualDuration"
                      type="number" step="0.5" min="0"
                      value={actualDuration || ""}
                      onChange={(e) => setActualDuration(e.target.value ? Number(e.target.value) : undefined)}
                      placeholder="e.g. 2.5"
                    />
                  </div>
                  {isPaid && (
                    <div>
                      <Label htmlFor="actualCost">Service Cost ({currency})</Label>
                      <Input
                        id="actualCost"
                        type="number" step="0.01" min="0"
                        value={actualCost || ""}
                        onChange={(e) => setActualCost(e.target.value ? Number(e.target.value) : undefined)}
                        placeholder="e.g. 500"
                      />
                    </div>
                  )}
                </div>

                {/* Completion Notes */}
                <div>
                  <Label htmlFor="completionNotes">What was done? (optional)</Label>
                  <Textarea
                    id="completionNotes"
                    value={completionNotes}
                    onChange={(e) => setCompletionNotes(e.target.value)}
                    placeholder="Describe the work done, any issues found, etc."
                    rows={3}
                  />
                </div>

                {/* Part Replacement / Billing */}
                <div className="rounded-lg border p-4 space-y-3">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={partsEnabled}
                      onChange={e => {
                        setPartsEnabled(e.target.checked)
                        if (e.target.checked && parts.length === 0) addPart()
                        if (!e.target.checked) setParts([])
                      }}
                      className="rounded border-border"
                    />
                    <span className="text-sm font-semibold flex items-center gap-1.5">
                      <Package className="h-4 w-4 text-amber-600" /> Part Replacement / Billing
                    </span>
                  </label>

                  {partsEnabled && (
                    <div className="space-y-3">
                      {/* Header */}
                      <div className="grid grid-cols-[1fr_60px_90px_32px] gap-2 text-xs font-medium text-muted-foreground px-1">
                        <span>Item Name</span>
                        <span className="text-center">Qty</span>
                        <span>Unit Price ({currency})</span>
                        <span />
                      </div>
                      {parts.map((p, i) => (
                        <div key={p.id} className="grid grid-cols-[1fr_60px_90px_32px] gap-2 items-center">
                          <Input
                            value={p.name}
                            onChange={e => updatePart(p.id, "name", e.target.value)}
                            placeholder="Item name"
                          />
                          <Input
                            type="number" min="1"
                            value={p.qty}
                            onChange={e => updatePart(p.id, "qty", e.target.value)}
                            className="text-center"
                            placeholder="1"
                          />
                          <Input
                            type="number" min="0" step="0.01"
                            value={p.unitPrice}
                            onChange={e => updatePart(p.id, "unitPrice", e.target.value)}
                            placeholder="0.00"
                          />
                          <button
                            type="button"
                            onClick={() => removePart(p.id)}
                            className="p-1 text-muted-foreground hover:text-red-500 transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                      <Button type="button" variant="outline" size="sm" onClick={addPart}>
                        <Plus className="h-3.5 w-3.5 mr-1" /> Add Part
                      </Button>

                      {partsSubtotal > 0 && (
                        <div className="border-t pt-2 space-y-1 text-sm">
                          <div className="flex justify-between text-muted-foreground">
                            <span>Parts Subtotal</span>
                            <span>{formatCurrency(partsSubtotal)}</span>
                          </div>
                          {isIndiaTax && GST_RATE > 0 && (
                            <div className="flex justify-between text-muted-foreground">
                              <span>{taxConfig?.taxType || "GST"} ({taxConfig?.taxRateDefault || 0}%)</span>
                              <span>{formatCurrency(partsGst)}</span>
                            </div>
                          )}
                          <div className="flex justify-between font-semibold border-t pt-1">
                            <span>Parts Total {isIndiaTax && GST_RATE > 0 ? `(incl. ${taxConfig?.taxType || "GST"})` : ""}</span>
                            <span>{formatCurrency(partsTotal)}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Grand Total */}
                {grandTotal > 0 && (
                  <div className="rounded-lg bg-teal-50 border border-teal-200 px-4 py-3 space-y-1.5">
                    {isPaid && serviceCost > 0 && (
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>Service Cost</span>
                        <span>{formatCurrency(serviceCost)}</span>
                      </div>
                    )}
                    {partsEnabled && partsTotal > 0 && (
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>Parts / Billing {isIndiaTax && GST_RATE > 0 ? `(incl. ${taxConfig?.taxType || "GST"})` : ""}</span>
                        <span>{formatCurrency(partsTotal)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm font-bold text-teal-700 border-t border-teal-200 pt-1.5">
                      <span>Grand Total</span>
                      <span>{formatCurrency(grandTotal)}</span>
                    </div>
                  </div>
                )}

                <p className="text-xs text-green-700 bg-green-100 rounded px-3 py-2">
                  After marking as done, the next service will be auto-scheduled based on the maintenance template.
                </p>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setShowCompletionForm(false)} disabled={actionLoading}>
                    Back
                  </Button>
                  <Button onClick={handleComplete} disabled={actionLoading} className="bg-green-600 hover:bg-green-700">
                    {completingLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle className="mr-2 h-4 w-4" />}
                    Confirm Completion
                  </Button>
                </div>
              </CardContent>
            </Card>
            )
          })()}

          {/* ── Completion success info + Service Report ─────────────────────── */}
          {record.status === "completed" && (() => {
            const savedParts: { name: string; qty: number; unitPrice: number }[] =
              Array.isArray((record as any).partsUsed) ? (record as any).partsUsed : []
            const currency = getCurrencySymbol()
            const isINR = currency === "₹"
            const isIndiaTaxR = isINR && ["india", "in"].includes((taxConfig?.taxCountry || "").trim().toLowerCase())
            const GST_RATE_R = isIndiaTaxR ? (taxConfig?.taxRateDefault || 0) / 100 : 0
            const partsSubtotal = savedParts.reduce((s, p) => s + p.qty * p.unitPrice, 0)
            const partsGst = isIndiaTaxR && savedParts.length > 0 ? partsSubtotal * GST_RATE_R : 0
            const partsTotal = partsSubtotal + partsGst
            const serviceCost = record.cost ? Number(record.cost) : 0
            const grandTotal = serviceCost + partsTotal

            return (
              <>
                <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800 flex items-center justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <CheckCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                    <div>
                      <strong>Service completed</strong>
                      {record.completedDate && <span className="text-green-700"> on {formatDate(new Date(record.completedDate))}</span>}.{" "}
                      The next service has been auto-scheduled.
                    </div>
                  </div>
                  {(savedParts.length > 0 || serviceCost > 0) && (
                    <Button variant="outline" size="sm" className="shrink-0 text-teal-700 border-teal-300 hover:bg-teal-50"
                      onClick={() => setShowReport(s => !s)}>
                      <FileText className="h-3.5 w-3.5 mr-1.5" />
                      {showReport ? "Hide Report" : "View Service Report"}
                    </Button>
                  )}
                </div>

                {showReport && (
                  <Card className="border-teal-200">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold flex items-center gap-2 text-teal-700">
                        <FileText className="h-4 w-4" /> Service Report
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm">
                      {record.completionNotes && (
                        <div>
                          <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide mb-1">Work Done</p>
                          <p className="text-foreground bg-muted/30 rounded px-3 py-2">{record.completionNotes}</p>
                        </div>
                      )}

                      {savedParts.length > 0 && (
                        <div>
                          <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide mb-2 flex items-center gap-1.5">
                            <Package className="h-3.5 w-3.5 text-amber-600" /> Parts / Items Used
                          </p>
                          <div className="border rounded-lg overflow-hidden">
                            <table className="w-full text-sm">
                              <thead className="bg-muted/40">
                                <tr>
                                  <th className="text-left px-3 py-2 text-xs font-semibold text-muted-foreground">Item</th>
                                  <th className="text-center px-3 py-2 text-xs font-semibold text-muted-foreground w-16">Qty</th>
                                  <th className="text-right px-3 py-2 text-xs font-semibold text-muted-foreground w-24">Unit Price</th>
                                  <th className="text-right px-3 py-2 text-xs font-semibold text-muted-foreground w-24">Total</th>
                                </tr>
                              </thead>
                              <tbody>
                                {savedParts.map((p, i) => (
                                  <tr key={i} className="border-t">
                                    <td className="px-3 py-2 font-medium">{p.name}</td>
                                    <td className="px-3 py-2 text-center text-muted-foreground">{p.qty}</td>
                                    <td className="px-3 py-2 text-right text-muted-foreground">{formatCurrency(p.unitPrice)}</td>
                                    <td className="px-3 py-2 text-right font-medium">{formatCurrency(p.qty * p.unitPrice)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                          <div className="mt-2 space-y-1 text-sm">
                            <div className="flex justify-between text-muted-foreground">
                              <span>Parts Subtotal</span>
                              <span>{formatCurrency(partsSubtotal)}</span>
                            </div>
                            {isIndiaTaxR && GST_RATE_R > 0 && (
                              <div className="flex justify-between text-muted-foreground">
                                <span>{taxConfig?.taxType || "GST"} ({taxConfig?.taxRateDefault || 0}%)</span>
                                <span>{formatCurrency(partsGst)}</span>
                              </div>
                            )}
                            <div className="flex justify-between font-semibold border-t pt-1">
                              <span>Parts Total {isIndiaTaxR && GST_RATE_R > 0 ? `(incl. ${taxConfig?.taxType || "GST"})` : ""}</span>
                              <span>{formatCurrency(partsTotal)}</span>
                            </div>
                          </div>
                        </div>
                      )}

                      {grandTotal > 0 && (
                        <div className="rounded-lg bg-teal-50 border border-teal-200 px-4 py-3 space-y-1.5">
                          {serviceCost > 0 && (
                            <div className="flex justify-between text-xs text-muted-foreground">
                              <span>Service Cost</span>
                              <span>{formatCurrency(serviceCost)}</span>
                            </div>
                          )}
                          {savedParts.length > 0 && partsTotal > 0 && (
                            <div className="flex justify-between text-xs text-muted-foreground">
                              <span>Parts / Billing {isIndiaTaxR && GST_RATE_R > 0 ? `(incl. ${taxConfig?.taxType || "GST"})` : ""}</span>
                              <span>{formatCurrency(partsTotal)}</span>
                            </div>
                          )}
                          <div className="flex justify-between text-sm font-bold text-teal-700 border-t border-teal-200 pt-1.5">
                            <span>Grand Total</span>
                            <span>{formatCurrency(grandTotal)}</span>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}
              </>
            )
          })()}

          {/* ── Main Body ───────────────────────────────────────────────────── */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

            {/* Left column */}
            <div className="lg:col-span-2 space-y-4">

              {/* Equipment */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2 text-muted-foreground uppercase tracking-wide">
                    <Wrench className="h-4 w-4" /> Equipment Details
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">Equipment</p>
                    <p className="font-medium">{record.equipmentName}</p>
                  </div>
                  {record.equipmentLocation && (
                    <div>
                      <p className="text-xs text-muted-foreground">Location</p>
                      <p className="font-medium">{record.equipmentLocation}</p>
                    </div>
                  )}
                  {(record as any).inventoryItem?.category && (
                    <div>
                      <p className="text-xs text-muted-foreground">Category</p>
                      <p className="font-medium">{(record as any).inventoryItem.category}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-xs text-muted-foreground">Priority</p>
                    <span className={`inline-block text-xs px-2 py-0.5 rounded border font-medium ${priorityConfig(record.priority)}`}>
                      {record.priority.charAt(0).toUpperCase() + record.priority.slice(1)}
                    </span>
                  </div>
                </CardContent>
              </Card>

              {/* Project / Client */}
              {record.project && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-semibold flex items-center gap-2 text-muted-foreground uppercase tracking-wide">
                      <Building2 className="h-4 w-4" /> Project & Client
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground">Project</p>
                      <p className="font-medium">{record.project.name}</p>
                    </div>
                    {record.project.clientName && (
                      <div>
                        <p className="text-xs text-muted-foreground">Client</p>
                        <p className="font-medium">{record.project.clientName}</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Before / After Service Images */}
              {(["before", "after"] as const).map(imgType => {
                const imgs: any[] = ((record as any)[imgType === "before" ? "beforeServiceImages" : "afterServiceImages"] || [])
                const isActive = record.status !== "completed" && record.status !== "cancelled"
                const canUpload = imgType === "before" ? isActive : record.status === "in_progress"
                const label = imgType === "before" ? "Before Service" : "After Service"
                const accent = imgType === "before" ? "bg-blue-50 border-blue-200" : "bg-green-50 border-green-200"
                const accentTitle = imgType === "before" ? "text-blue-700" : "text-green-700"
                return (
                  <Card key={imgType} className={`border ${accent}`}>
                    <CardHeader className="pb-2">
                      <CardTitle className={`text-sm font-semibold flex items-center justify-between ${accentTitle}`}>
                        <span>{label} Photos</span>
                        {canUpload && (
                          <label className="cursor-pointer">
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              disabled={uploadingImg === imgType}
                              onChange={e => {
                                const f = e.target.files?.[0]
                                if (f) { handleUploadImage(imgType, f); e.target.value = "" }
                              }}
                            />
                            <span className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded border font-medium ${
                              imgType === "before" ? "border-blue-300 bg-blue-100 text-blue-700 hover:bg-blue-200" : "border-green-300 bg-green-100 text-green-700 hover:bg-green-200"
                            } transition-colors`}>
                              {uploadingImg === imgType ? <Loader2 className="h-3 w-3 animate-spin" /> : "+ Add Photo"}
                            </span>
                          </label>
                        )}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {imgs.length === 0 ? (
                        <p className="text-xs text-muted-foreground italic">No photos uploaded yet</p>
                      ) : (
                        <div className="grid grid-cols-3 gap-2">
                          {imgs.map((img: any) => (
                            <div key={img.filename} className="relative group rounded overflow-hidden border aspect-square">
                              <img src={img.url} alt={img.originalName} className="w-full h-full object-cover" />
                              {(isActive || record.status === "completed") && (
                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1">
                                  <button onClick={() => handleRemoveImage(imgType, img.filename)}
                                    className="text-white bg-red-500/80 rounded p-1 hover:bg-red-600">
                                    <X className="h-3 w-3" />
                                  </button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )
              })}

              {/* Tasks Checklist — only visible after work starts */}
              {(record.status === "in_progress" || record.status === "completed") && <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2 text-muted-foreground uppercase tracking-wide">
                    <ClipboardList className="h-4 w-4" /> Service Checklist
                    {tasks.length > 0 && (
                      <span className="ml-auto text-xs font-normal normal-case text-muted-foreground">
                        {completedTaskCount}/{tasks.length} done
                      </span>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {tasks.length === 0 ? (
                    <p className="text-sm text-muted-foreground italic">
                      No checklist items. Edit this record to add tasks, or they will be added automatically on the next scheduled service.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {tasks.map((task: any, idx: number) => {
                        const isDone = task.status === "completed" || task.completed === true
                        const workerName = task.assignedTo
                          ? workers.find(w => w.id === task.assignedTo)
                            ? `${workers.find(w => w.id === task.assignedTo)!.firstName} ${workers.find(w => w.id === task.assignedTo)!.lastName}`
                            : null
                          : null
                        return (
                          <li key={idx} className="flex items-start gap-2 text-sm">
                            <div className={`mt-0.5 h-4 w-4 rounded border-2 flex-shrink-0 flex items-center justify-center ${isDone ? "bg-green-500 border-green-500" : "border-gray-300"}`}>
                              {isDone && <CheckCircle className="h-3 w-3 text-white" />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <span className={isDone ? "line-through text-muted-foreground" : ""}>{task.name}</span>
                              {workerName && (
                                <span className="ml-2 text-xs text-muted-foreground flex items-center gap-1 inline-flex">
                                  <User className="h-3 w-3" /> {workerName}
                                </span>
                              )}
                            </div>
                            {!isDone && record.status === "in_progress" && (
                              <button
                                className="text-xs text-blue-600 hover:underline flex-shrink-0"
                                onClick={() => handleAssignTask(idx)}
                              >
                                Assign
                              </button>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </CardContent>
              </Card>}

              {/* Completion notes (if completed) */}
              {record.completionNotes && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Work Done</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm whitespace-pre-line">{record.completionNotes}</p>
                  </CardContent>
                </Card>
              )}

              {Array.isArray((record as any).serviceLogs) && (record as any).serviceLogs.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                      Service Logs
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {(record as any).serviceLogs.map((log: any) => (
                        <div key={log.id} className="rounded-md border bg-muted/30 px-3 py-2 text-sm">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-medium">{log.description || log.action.replaceAll("_", " ")}</p>
                            <span className="text-xs text-muted-foreground">{formatDate(new Date(log.createdAt))}</span>
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5">{log.workerName}</p>
                          {log.metadata?.verification && (
                            <p className={`text-xs mt-1 ${log.metadata.verification.isWithinRadius ? "text-green-700" : "text-red-600"}`}>
                              {log.metadata.verification.message || `${log.metadata.verification.distance}m from service location`}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Right column */}
            <div className="space-y-4">

              {/* Schedule */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2 text-muted-foreground uppercase tracking-wide">
                    <Calendar className="h-4 w-4" /> Schedule
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  {record.scheduledDate && (
                    <div>
                      <p className="text-xs text-muted-foreground">Due Date</p>
                      <p className={`font-medium ${record.isOverdue ? "text-red-600" : ""}`}>{formatDate(new Date(record.scheduledDate))}</p>
                      {record.isOverdue && (
                        <p className="text-xs text-red-600 mt-0.5">{record.daysOverdue || 1} day{(record.daysOverdue || 1) > 1 ? "s" : ""} overdue</p>
                      )}
                    </div>
                  )}
                  {record.startDate && (
                    <div>
                      <p className="text-xs text-muted-foreground">Started</p>
                      <p className="font-medium">{formatDate(new Date(record.startDate))}</p>
                    </div>
                  )}
                  {record.completedDate && (
                    <div>
                      <p className="text-xs text-muted-foreground">Completed</p>
                      <p className="font-medium">{formatDate(new Date(record.completedDate))}</p>
                    </div>
                  )}
                  {(record as any).maintenanceTemplate?.frequency && (
                    <div>
                      <p className="text-xs text-muted-foreground">Service Frequency</p>
                      <p className="font-medium capitalize">{(record as any).maintenanceTemplate.frequency}</p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Assigned Worker */}
              {(record as any).serviceLocation?.address && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-semibold flex items-center gap-2 text-muted-foreground uppercase tracking-wide">
                      <MapPin className="h-4 w-4" /> Service Location
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-1 text-sm">
                    <p className="font-medium">{(record as any).serviceLocation.address}</p>
                    <p className="text-xs text-muted-foreground">
                      Source: {(record as any).serviceLocation.source} · Radius: {(record as any).serviceLocation.radius}m
                    </p>
                  </CardContent>
                </Card>
              )}

              {/* Assigned Worker */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2 text-muted-foreground uppercase tracking-wide">
                    <User className="h-4 w-4" /> Assigned To
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-sm">
                  {assignedWorker ? (
                    <div>
                      <p className="font-medium">{assignedWorker.firstName} {assignedWorker.lastName}</p>
                      <p className="text-xs text-muted-foreground">{assignedWorker.email}</p>
                      <p className="text-xs text-muted-foreground capitalize">{assignedWorker.role}</p>
                    </div>
                  ) : (
                    <p className="text-muted-foreground italic">Not assigned yet</p>
                  )}
                </CardContent>
              </Card>

              {/* Time & Cost */}
              {(record.estimatedDuration || record.actualDuration || record.cost) && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-semibold flex items-center gap-2 text-muted-foreground uppercase tracking-wide">
                      <Clock className="h-4 w-4" /> Time & Cost
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    {record.estimatedDuration && (
                      <div>
                        <p className="text-xs text-muted-foreground">Estimated</p>
                        <p className="font-medium">{maintenanceService.formatDuration(record.estimatedDuration)}</p>
                      </div>
                    )}
                    {record.actualDuration && (
                      <div>
                        <p className="text-xs text-muted-foreground">Actual Time</p>
                        <p className="font-medium">{maintenanceService.formatDuration(record.actualDuration)}</p>
                      </div>
                    )}
                    {record.cost && (
                      <div>
                        <p className="text-xs text-muted-foreground">Service Cost</p>
                        <p className="font-medium">{formatCurrency(Number(record.cost))}</p>
                      </div>
                    )}
                    {record.estimatedDuration && record.actualDuration && (
                      <>
                        <Separator />
                        <div>
                          <p className="text-xs text-muted-foreground">Efficiency</p>
                          <p className="font-medium">{maintenanceService.calculateEfficiency(record.estimatedDuration, record.actualDuration)}%</p>
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              )}
            </div>
          </div>

          {/* ── Activity History ─────────────────────────────────────────────── */}
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
              <History className="h-4 w-4" /> Activity History
            </h3>
            <MaintenanceHistoryTimeline maintenanceRecordId={record.id} />
          </div>

        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <MaintenanceFormDialog
        open={showEditDialog}
        onOpenChange={setShowEditDialog}
        onSuccess={handleEditSuccess}
        maintenanceId={record.id}
        initialData={{
          title: record.title,
          description: record.description || "",
          equipmentName: record.equipmentName,
          equipmentLocation: record.equipmentLocation || "",
          type: record.type,
          priority: record.priority,
          scheduledDate: record.scheduledDate
            ? (record.scheduledDate instanceof Date ? record.scheduledDate : new Date(record.scheduledDate))
            : undefined,
          projectId: record.projectId || "",
          assignedTo: record.assignedTo || "",
          estimatedDuration: record.estimatedDuration,
          notes: record.notes || "",
          cost: record.cost ? Number(record.cost) : undefined,
          tasks: (record as any).tasks || (record as any).parsedTasks || [],
          inventoryItem: (record as any).inventoryItem,
          inventoryItemId: (record as any).inventoryItemId,
          maintenanceTemplate: (record as any).maintenanceTemplate,
          maintenanceTemplateId: (record as any).maintenanceTemplateId,
        }}
        minDate={minDate}
        disablePastDates={disablePastDates}
      />

      {/* Admin: Assign Worker to entire record */}
      <Dialog open={showAdminAssignDialog} onOpenChange={open => { if (!open) { setShowAdminAssignDialog(false); setAdminAssignWorkerId("") } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Associate</DialogTitle>
            <DialogDescription>Select a technician or associate to handle this maintenance service.</DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-3">
            <Label htmlFor="admin-worker">Associate</Label>
            <select
              id="admin-worker"
              value={adminAssignWorkerId}
              onChange={e => setAdminAssignWorkerId(e.target.value)}
              className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select an associate…</option>
              {workers.map(w => (
                <option key={w.id} value={w.id}>{w.firstName} {w.lastName} · {w.role}</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => { setShowAdminAssignDialog(false); setAdminAssignWorkerId("") }} disabled={adminAssigning}>
              Cancel
            </Button>
            <Button onClick={handleAdminAssignWorker} disabled={!adminAssignWorkerId || adminAssigning}>
              {adminAssigning ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Assigning…</> : "Assign Associate"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Assign Task Dialog */}
      <Dialog open={assignTaskDialogOpen} onOpenChange={setAssignTaskDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Task to Associate</DialogTitle>
            <DialogDescription>Select a technician or associate to handle this task.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="worker">Associate</Label>
              <select
                id="worker"
                value={selectedWorkerId}
                onChange={(e) => setSelectedWorkerId(e.target.value)}
                className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="" disabled>Select an associate…</option>
                {workers.map((worker) => (
                  <option key={worker.id} value={worker.id}>
                    {worker.firstName} {worker.lastName} · {worker.role}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => { setAssignTaskDialogOpen(false); setSelectedTaskIndex(null); setSelectedWorkerId("") }} disabled={assigningTaskIndex !== null}>
              Cancel
            </Button>
            <Button onClick={handleConfirmAssignTask} disabled={!selectedWorkerId || assigningTaskIndex !== null}>
              {assigningTaskIndex !== null ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Assigning…</> : "Assign"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
