"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Calendar, Clock, FileText, Loader2, User, CheckCircle, Play, X } from "lucide-react"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { formatStatusText } from "@/lib/utils"
import api from "@/lib/axios"
import { toast } from "sonner"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import type { ItemMaintenance, MaintenanceTask } from "@/lib/validations/maintenance.validation"

interface ItemMaintenanceDetailsDialogProps {
  maintenanceId: string
  itemMaintenanceId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
}

export function ItemMaintenanceDetailsDialog({
  maintenanceId,
  itemMaintenanceId,
  open,
  onOpenChange,
  onSuccess,
}: ItemMaintenanceDetailsDialogProps) {
  const [itemMaintenance, setItemMaintenance] = useState<ItemMaintenance | null>(null)
  const [loading, setLoading] = useState(true)
  const [maintenanceRecord, setMaintenanceRecord] = useState<any>(null)
  const [users, setUsers] = useState<Array<{ id: string; firstName: string; lastName: string; email: string }>>([])
  const [showCompletionForm, setShowCompletionForm] = useState(false)
  const [completionNotes, setCompletionNotes] = useState("")
  const [actualDuration, setActualDuration] = useState<number | undefined>()
  const [actualCost, setActualCost] = useState<number | undefined>()
  const [startingLoading, setStartingLoading] = useState(false)
  const [completingLoading, setCompletingLoading] = useState(false)
  const [cancellingLoading, setCancellingLoading] = useState(false)
  const { formatCurrency, formatDate, getCurrencySymbol } = useFormatting()

  useEffect(() => {
    if (open && maintenanceId && itemMaintenanceId) {
      fetchItemMaintenanceDetails()
    }
  }, [open, maintenanceId, itemMaintenanceId])

  const fetchItemMaintenanceDetails = async () => {
    try {
      setLoading(true)
      
      // Fetch all item maintenances for this maintenance record
      const response = await api.get(`/api/maintenance/${maintenanceId}/item-maintenances`)
      
      if (response.data?.success) {
        const itemMaintenances = response.data.data || []
        const found = itemMaintenances.find((im: ItemMaintenance) => im.id === itemMaintenanceId)
        
        if (found) {
          setItemMaintenance(found)
        }
      }

      // Also fetch the main maintenance record for context
      const maintenanceResponse = await api.get(`/api/maintenance/${maintenanceId}`)
      if (maintenanceResponse.data?.success) {
        setMaintenanceRecord(maintenanceResponse.data.data)
      }

      // Fetch users for task assignment display
      try {
        const usersResponse = await api.get("/api/users?role=worker,technician,user,manager")
        if (usersResponse.data?.success) {
          setUsers(usersResponse.data.data || [])
        }
      } catch (error) {
        console.error("Error fetching users:", error)
      }
    } catch (error) {
      console.error("Error fetching item maintenance details:", error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Loading Maintenance Schedule</DialogTitle>
            <DialogDescription>
              Please wait while we load the schedule details.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  if (!itemMaintenance) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Schedule Not Found</DialogTitle>
            <DialogDescription>
              The requested maintenance schedule could not be found.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end">
            <Button onClick={() => onOpenChange(false)}>Close</Button>
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  // Parse tasks
  const tasks: MaintenanceTask[] = Array.isArray(itemMaintenance.tasks)
    ? itemMaintenance.tasks
    : itemMaintenance.tasks
    ? (typeof itemMaintenance.tasks === 'string' ? JSON.parse(itemMaintenance.tasks) : [])
    : []

  // Group tasks by category
  const groupedTasks = tasks.reduce((acc: any, task: MaintenanceTask, index: number) => {
    const category = task.category || "Uncategorized"
    if (!acc[category]) {
      acc[category] = []
    }
    acc[category].push({ ...task, index })
    return acc
  }, {})

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case "completed":
        return "default"
      case "in_progress":
        return "secondary"
      case "scheduled":
        return "outline"
      default:
        return "outline"
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed":
        return "bg-green-100 text-green-800"
      case "in_progress":
        return "bg-blue-100 text-blue-800"
      case "scheduled":
        return "bg-yellow-100 text-yellow-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  const getPriorityColor = (priority: string | null) => {
    switch (priority) {
      case "low":
        return "bg-green-100 text-green-800"
      case "medium":
        return "bg-yellow-100 text-yellow-800"
      case "high":
        return "bg-orange-100 text-orange-800"
      case "critical":
      case "urgent":
        return "bg-red-100 text-red-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  const handleStart = async () => {
    try {
      setStartingLoading(true)
      const response = await api.post(`/api/maintenance/${maintenanceId}/item-maintenances/${itemMaintenanceId}`, {
        status: "in_progress",
      })
      
      if (response.data?.success) {
        toast.success("Maintenance schedule started successfully")
        await fetchItemMaintenanceDetails()
        onSuccess?.()
      } else {
        toast.error(response.data?.error || "Failed to start maintenance schedule")
      }
    } catch (error: any) {
      console.error("Error starting maintenance schedule:", error)
      toast.error(error.response?.data?.error || "Failed to start maintenance schedule")
    } finally {
      setStartingLoading(false)
    }
  }

  const handleComplete = async () => {
    try {
      setCompletingLoading(true)
      const completionData: any = {
        status: "completed",
      }
      
      // Store completion data in notes (since ItemMaintenance doesn't have separate fields)
      const notesData = {
        completionNotes,
        actualDuration,
        actualCost,
      }
      if (completionNotes || actualDuration || actualCost) {
        completionData.notes = JSON.stringify(notesData)
      }
      
      const response = await api.post(`/api/maintenance/${maintenanceId}/item-maintenances/${itemMaintenanceId}`, completionData)
      
      if (response.data?.success) {
        toast.success("Maintenance schedule completed successfully")
        setShowCompletionForm(false)
        setCompletionNotes("")
        setActualDuration(undefined)
        setActualCost(undefined)
        await fetchItemMaintenanceDetails()
        onSuccess?.()
      } else {
        toast.error(response.data?.error || "Failed to complete maintenance schedule")
      }
    } catch (error: any) {
      console.error("Error completing maintenance schedule:", error)
      toast.error(error.response?.data?.error || "Failed to complete maintenance schedule")
    } finally {
      setCompletingLoading(false)
    }
  }

  const handleCancel = async () => {
    try {
      setCancellingLoading(true)
      const response = await api.post(`/api/maintenance/${maintenanceId}/item-maintenances/${itemMaintenanceId}`, {
        status: "cancelled",
        notes: "Cancelled by user",
      })
      
      if (response.data?.success) {
        toast.success("Maintenance schedule cancelled successfully")
        await fetchItemMaintenanceDetails()
        onSuccess?.()
      } else {
        toast.error(response.data?.error || "Failed to cancel maintenance schedule")
      }
    } catch (error: any) {
      console.error("Error cancelling maintenance schedule:", error)
      toast.error(error.response?.data?.error || "Failed to cancel maintenance schedule")
    } finally {
      setCancellingLoading(false)
    }
  }

  const actionLoading = startingLoading || completingLoading || cancellingLoading
  const currentStatus = itemMaintenance?.status || "pending"

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between mt-4">
            <div>
              <DialogTitle className="text-xl">{itemMaintenance.name}</DialogTitle>
              <DialogDescription className="mt-1">
                {maintenanceRecord?.equipmentName || maintenanceRecord?.title || "Maintenance Schedule"}
                {maintenanceRecord?.equipmentLocation && ` • ${maintenanceRecord.equipmentLocation}`}
              </DialogDescription>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={getStatusBadgeVariant(itemMaintenance.status || "pending") as any} className={getStatusColor(itemMaintenance.status || "pending")}>
                {formatStatusText(itemMaintenance.status || "pending")}
              </Badge>
              {itemMaintenance.priority && (
                <Badge variant="outline" className={getPriorityColor(itemMaintenance.priority)}>
                  {itemMaintenance.priority.charAt(0).toUpperCase() + itemMaintenance.priority.slice(1)} Priority
                </Badge>
              )}
            </div>
          </div>
        </DialogHeader>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Details */}
          <div className="lg:col-span-2 space-y-6">
            {/* Schedule Information */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Schedule Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm text-muted-foreground">Start Date</p>
                      <p className="font-medium">
                        {itemMaintenance.startDate
                          ? formatDate(new Date(itemMaintenance.startDate))
                          : "-"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm text-muted-foreground">End Date</p>
                      <p className="font-medium">
                        {itemMaintenance.noEndDate
                          ? "No End Date"
                          : itemMaintenance.endDate
                          ? formatDate(new Date(itemMaintenance.endDate))
                          : "-"}
                      </p>
                    </div>
                  </div>
                </div>
                {itemMaintenance.notes && (
                  <>
                    <Separator />
                    <div>
                      <p className="text-sm text-muted-foreground mb-2">Notes</p>
                      <p className="text-sm">{itemMaintenance.notes}</p>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            {/* Tasks */}
            {tasks.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Tasks ({tasks.length})</CardTitle>
                </CardHeader>
                <CardContent>
                  {Object.entries(groupedTasks).map(([category, categoryTasks]: [string, any]) => (
                    <div key={category} className="mb-6 last:mb-0">
                      <h4 className="font-medium mb-3 text-sm text-muted-foreground uppercase tracking-wide">
                        {category}
                      </h4>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Task</TableHead>
                            <TableHead>Assigned To</TableHead>
                            <TableHead>Due Date</TableHead>
                            <TableHead>Status</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {categoryTasks.map((task: MaintenanceTask & { index: number }) => {
                            const assignedUser = task.assignedTo
                              ? users.find((u) => u.id === task.assignedTo)
                              : null

                            return (
                              <TableRow key={task.index}>
                                <TableCell className="font-medium">{task.name}</TableCell>
                                <TableCell>
                                  {assignedUser
                                    ? `${assignedUser.firstName} ${assignedUser.lastName}`
                                    : task.assignedTo
                                    ? "Assigned"
                                    : "-"}
                                </TableCell>
                                <TableCell>
                                  {task.dueDate
                                    ? formatDate(new Date(task.dueDate))
                                    : "-"}
                                </TableCell>
                                <TableCell>
                                  <Badge
                                    variant={getStatusBadgeVariant(task.status || "pending") as any}
                                    className={getStatusColor(task.status || "pending")}
                                  >
                                    {task.status === "in_progress"
                                      ? "In Progress"
                                      : task.status === "completed"
                                      ? "Completed"
                                      : "Pending"}
                                  </Badge>
                                </TableCell>
                              </TableRow>
                            )
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {tasks.length === 0 && (
              <Card>
                <CardContent className="py-8 text-center text-muted-foreground">
                  No tasks assigned to this schedule.
                </CardContent>
              </Card>
            )}

            {/* Completion Form */}
            {showCompletionForm && (
              <Card>
                <CardHeader>
                  <CardTitle>Complete Maintenance</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="actualDuration">Actual Duration (hours)</Label>
                      <Input
                        id="actualDuration"
                        type="number"
                        step="0.5"
                        min="0"
                        value={actualDuration || ""}
                        onChange={(e) => setActualDuration(e.target.value ? Number(e.target.value) : undefined)}
                        placeholder="e.g., 2.5"
                      />
                    </div>
                    <div>
                      <Label htmlFor="actualCost">Actual Cost ({getCurrencySymbol()})</Label>
                      <Input
                        id="actualCost"
                        type="number"
                        step="0.01"
                        min="0"
                        value={actualCost || ""}
                        onChange={(e) => setActualCost(e.target.value ? Number(e.target.value) : undefined)}
                        placeholder="e.g., 150.00"
                      />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="completionNotes">Completion Notes</Label>
                    <Textarea
                      id="completionNotes"
                      value={completionNotes}
                      onChange={(e) => setCompletionNotes(e.target.value)}
                      placeholder="Describe the work completed, any issues found, etc."
                      rows={3}
                    />
                  </div>
                  <div className="flex justify-end space-x-2">
                    <Button
                      variant="outline"
                      onClick={() => setShowCompletionForm(false)}
                      disabled={actionLoading}
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={handleComplete}
                      disabled={actionLoading}
                    >
                      {completingLoading ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <CheckCircle className="mr-2 h-4 w-4" />
                      )}
                      Complete Maintenance
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Maintenance Record Context */}
            {maintenanceRecord && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Maintenance Record</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div>
                    <p className="text-sm text-muted-foreground">Title</p>
                    <p className="font-medium">{maintenanceRecord.title}</p>
                  </div>
                  {maintenanceRecord.project && (
                    <div>
                      <p className="text-sm text-muted-foreground">Project</p>
                      <p className="font-medium">{maintenanceRecord.project.name}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Actions */}
            {(currentStatus === "pending" || currentStatus === "scheduled" || currentStatus === "in_progress") && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Actions</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {(currentStatus === "pending" || currentStatus === "scheduled") && (
                    <Button
                      className="w-full"
                      onClick={handleStart}
                      disabled={actionLoading}
                    >
                      {startingLoading ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Play className="mr-2 h-4 w-4" />
                      )}
                      Start Maintenance
                    </Button>
                  )}

                  {currentStatus === "in_progress" && (
                    <Button
                      className="w-full"
                      onClick={() => setShowCompletionForm(true)}
                      disabled={actionLoading}
                    >
                      <CheckCircle className="mr-2 h-4 w-4" />
                      Mark Complete
                    </Button>
                  )}

                  {(currentStatus === "pending" || currentStatus === "scheduled" || currentStatus === "in_progress") && (
                    <Button
                      variant="destructive"
                      className="w-full"
                      onClick={handleCancel}
                      disabled={actionLoading}
                    >
                      {cancellingLoading ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <X className="mr-2 h-4 w-4" />
                      )}
                      Cancel Maintenance
                    </Button>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

