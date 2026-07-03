"use client"

import { useState, useEffect } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader2, Users } from "lucide-react"
import api from "@/lib/axios"
import { showErrorToast, showSuccessToast } from "@/lib/utils/toast"

interface AssignWorkerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Single maintenance ID (used from details/context menu) */
  maintenanceId?: string | null
  /** Multiple IDs (used from bulk action bar) */
  maintenanceIds?: string[]
  onSuccess?: () => void
}

export function AssignWorkerDialog({
  open,
  onOpenChange,
  maintenanceId,
  maintenanceIds,
  onSuccess,
}: AssignWorkerDialogProps) {
  const [workers, setWorkers] = useState<Array<{ id: string; firstName: string; lastName: string; email: string; role: string }>>([])
  const [selectedWorkerId, setSelectedWorkerId] = useState<string>("")
  const [loading, setLoading] = useState(false)
  const [fetchingWorkers, setFetchingWorkers] = useState(false)

  // Resolve which IDs we're assigning to
  const targetIds: string[] = maintenanceIds && maintenanceIds.length > 0
    ? maintenanceIds
    : maintenanceId ? [maintenanceId] : []

  const isBulk = targetIds.length > 1

  useEffect(() => {
    if (open && targetIds.length > 0) {
      fetchWorkers()
    } else {
      setSelectedWorkerId("")
    }
  }, [open])

  const fetchWorkers = async () => {
    try {
      setFetchingWorkers(true)
      const response = await api.get("/api/users?role=worker,technician")
      if (response.data.success) {
        setWorkers(response.data.data || [])
      }
    } catch (error) {
      console.error("Error fetching workers:", error)
    } finally {
      setFetchingWorkers(false)
    }
  }

  const handleAssign = async () => {
    if (targetIds.length === 0 || !selectedWorkerId) return

    try {
      setLoading(true)
      // Assign to all target IDs (in parallel)
      const results = await Promise.allSettled(
        targetIds.map(id =>
          api.post(`/api/maintenance/${id}/assign`, { assignedTo: selectedWorkerId })
        )
      )

      const succeeded = results.filter(r => r.status === "fulfilled").length
      const failed = results.filter(r => r.status === "rejected").length

      if (succeeded > 0 && failed === 0) {
        showSuccessToast(
          isBulk
            ? `Associate assigned to ${succeeded} record${succeeded !== 1 ? "s" : ""}`
            : "Associate assigned successfully"
        )
        onSuccess?.()
        onOpenChange(false)
        setSelectedWorkerId("")
      } else if (succeeded > 0 && failed > 0) {
        showSuccessToast(`Assigned to ${succeeded} record${succeeded !== 1 ? "s" : ""}, ${failed} failed`)
        onSuccess?.()
        onOpenChange(false)
        setSelectedWorkerId("")
      } else {
        showErrorToast("Failed to assign associate")
      }
    } catch (error: any) {
      showErrorToast(error.response?.data?.error || "Failed to assign associate")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Assign Associate</DialogTitle>
          <DialogDescription>
            {isBulk
              ? `Assign an associate to ${targetIds.length} selected maintenance tasks.`
              : "Select an associate to assign to this maintenance task."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          {isBulk && (
            <div className="flex items-center gap-2 rounded-md bg-primary/10 border border-primary/20 px-3 py-2">
              <Users className="h-4 w-4 text-primary shrink-0" />
              <span className="text-sm text-foreground">
                <span className="font-semibold">{targetIds.length} records</span> will be assigned to the selected associate
              </span>
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="worker">Associate / Technician</Label>
            {fetchingWorkers ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="ml-2 text-sm text-muted-foreground">Loading associates...</span>
              </div>
            ) : workers.length === 0 ? (
              <div className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
                No associates or technicians found in your company
              </div>
            ) : (
              <Select value={selectedWorkerId} onValueChange={setSelectedWorkerId}>
                <SelectTrigger id="worker">
                  <SelectValue placeholder="Select an associate" />
                </SelectTrigger>
                <SelectContent>
                  {workers.map((worker) => (
                    <SelectItem key={worker.id} value={worker.id}>
                      {worker.firstName} {worker.lastName} — {worker.role}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={handleAssign} disabled={loading || !selectedWorkerId || fetchingWorkers}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isBulk ? `Assign to ${targetIds.length} records` : "Assign"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
