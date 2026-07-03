"use client"

import React, { useState, useRef, useEffect } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

import { Calendar, Wrench, AlertTriangle, CheckCircle, Plus, Search, RefreshCw, Building2, User, Users, Download, IndianRupee, List, CheckSquare, Square, MoreHorizontal, Trash2 } from "lucide-react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import api from "@/lib/axios"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { useMaintenance, useMaintenanceWidgetStats, useMaintenanceRecord } from "@/hooks/use-maintenance"
import { maintenanceService } from "@/lib/services/maintenance.service"
import { MaintenanceFormDialog, MaintenanceDetailsDialog, ItemMaintenanceDetailsDialog, MaintenanceCalendar } from "@/components/maintenance"
import { ProjectGroupedMaintenance, type ProjectGroupedMaintenanceRef } from "@/components/maintenance/project-grouped-maintenance"
import { ClientGroupedMaintenance } from "@/components/maintenance/client-grouped-maintenance"
import { AssignWorkerDialog } from "@/components/maintenance/assign-worker-dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { useDebounce } from "@/hooks/use-debounce"
import { formatStatusText } from "@/lib/utils"
import { useSubscription } from "@/hooks/use-subscription"
import { PlanWarningDialog } from "@/components/plan-warning-dialog"
import { isSubscriptionActive } from "@/lib/utils/subscription-utils"
import { FeatureModule } from "@/lib/enums/feature-module"
import { useFeatureLimits } from "@/hooks/use-feature-limits"
import { ScrollableTable } from "@/components/ui/scrollable-table"

// Wrapper component to load maintenance data for editing
function EditMaintenanceWrapper({
  maintenanceId,
  open,
  onOpenChange,
  onSuccess,
}: {
  maintenanceId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
}) {
  const { record, loading } = useMaintenanceRecord(maintenanceId)
  const [initialData, setInitialData] = React.useState<any>(undefined)
  const [shouldOpen, setShouldOpen] = React.useState(false)


  // Prepare initial data when record is loaded
  React.useEffect(() => {
    if (record && open) {
      const data = {
        title: record.title,
        description: record.description || "",
        equipmentName: record.equipmentName,
        equipmentLocation: record.equipmentLocation || "",
        type: record.type,
        priority: record.priority,
        scheduledDate: record.scheduledDate && record.scheduledDate !== null
          ? (() => {
            const dateValue = Object.prototype.toString.call(record.scheduledDate) === '[object Date]'
              ? record.scheduledDate as unknown as Date
              : new Date(record.scheduledDate as string)
            // Create a new date in local timezone to avoid UTC issues
            if (dateValue && !isNaN(dateValue.getTime())) {
              return new Date(dateValue.getFullYear(), dateValue.getMonth(), dateValue.getDate(), 12, 0, 0, 0)
            }
            return undefined
          })()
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
      }
      setInitialData(data)
      // Only open dialog after data is ready
      setShouldOpen(true)
    }
  }, [record, open])

  // Handle dialog close
  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      setShouldOpen(false)
      setInitialData(undefined)
    }
    onOpenChange(newOpen)
  }

  // Don't render if dialog should be closed or if we're still loading
  if (!open || (!record && loading)) {
    return null
  }

  // Only render dialog when data is ready
  if (!record || !initialData) {
    return null
  }

  return (
    <MaintenanceFormDialog
      open={shouldOpen && open}
      onOpenChange={handleOpenChange}
      onSuccess={onSuccess}
      maintenanceId={maintenanceId}
      initialData={initialData}
    />
  )
}

export default function MaintenancePage() {
  const router = useRouter()
  const searchParams = useSearchParams()

  useEffect(() => { router.replace("/not-found") }, [router])
  if (true) return null
  // const isLaunched = searchParams.get('launched') === 'true' || searchParams.get('lounched') === 'true' // Support both spellings
  const isLaunched = true
  const [showComingSoon, setShowComingSoon] = useState(false)
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [selectedMaintenanceId, setSelectedMaintenanceId] = useState<string | null>(null)
  const [viewMaintenanceId, setViewMaintenanceId] = useState<string | null>(null)
  const [editMaintenanceId, setEditMaintenanceId] = useState<string | null>(null)
  const [assignWorkerMaintenanceId, setAssignWorkerMaintenanceId] = useState<string | null>(null)
  const [bulkAssignIds, setBulkAssignIds] = useState<string[]>([])
  const [viewItemMaintenance, setViewItemMaintenance] = useState<{ maintenanceId: string; itemMaintenanceId: string } | null>(null)
  const [activeTab, setActiveTab] = useState<"project" | "individual" | "client" | "all">("client")
  const [selectedRecordIds, setSelectedRecordIds] = useState<Set<string>>(new Set())
  const [bulkAssignOpen, setBulkAssignOpen] = useState(false)
  const [bulkStatus, setBulkStatus] = useState("")
  const [exporting, setExporting] = useState(false)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [filters, setFilters] = useState({
    search: "",
    status: "all",
    priority: "all",
    type: "all",
    serviceType: "all",
  })
  const [page, setPage] = useState(1)
  const [showCalendar, setShowCalendar] = useState(false)
  const projectGroupedMaintenanceRef = useRef<ProjectGroupedMaintenanceRef>(null)
  const [savedExpandedState, setSavedExpandedState] = useState<{
    expandedProjects: Set<string>
    expandedItems: Set<string>
    expandedMaintenanceRecords: Set<string>
    expandedItemMaintenances: Set<string>
  } | null>(null)

  // Subscription and feature limits
  const { subscription, loading: subscriptionLoading } = useSubscription()
  const { canCreate, getCurrentCount, getLimit, loading: limitsLoading } = useFeatureLimits()
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false)

  const { widgetStats, loading: widgetStatsLoading, refresh: refreshWidgetStats } = useMaintenanceWidgetStats()
  const debouncedSearch = useDebounce(filters.search, 500)
  const debouncedFilters = {
    ...filters,
    search: debouncedSearch,
    page,
    limit: 50, // Show more records per page
    ...(filters.status !== "all" && { status: filters.status }),
    ...(filters.priority !== "all" && { priority: filters.priority }),
    ...(filters.type !== "all" && { type: filters.type }),
  }
  const {
    maintenanceRecords,
    loading: recordsLoading,
    refresh: refreshRecords,
    pagination
  } = useMaintenance(debouncedFilters)

  const { formatDate } = useFormatting()

  // Check if user can create maintenance records
  const handleCreateClick = async () => {
    // Check subscription status first
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true)
      return
    }

    // Check feature limits
    if (!(await canCreate(FeatureModule.MAINTENANCE))) {
      setIsPlanWarningOpen(true)
      return
    }

    setShowCreateDialog(true)
  }




  // Show coming soon modal automatically on page load if not launched
  useEffect(() => {
    if (!isLaunched) {
      setShowComingSoon(true)
    }
  }, [isLaunched])


  const handleRefresh = () => {
    setPage(1)
    refreshWidgetStats()
    refreshRecords()
  }

  const handleExport = async () => {
    setExporting(true)
    try {
      const params = new URLSearchParams()
      if (filters.status !== "all") params.set("status", filters.status)
      const res = await fetch(`/api/maintenance/export?${params.toString()}`)
      if (!res.ok) throw new Error("Export failed")
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `maintenance-report-${new Date().toISOString().split("T")[0]}.csv`
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      // silently fail — user sees no change
    } finally {
      setExporting(false)
    }
  }

  const toggleRecordSelect = (id: string) => {
    setSelectedRecordIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleSelectAll = () => {
    if (selectedRecordIds.size === maintenanceRecords.length) {
      setSelectedRecordIds(new Set())
    } else {
      setSelectedRecordIds(new Set(maintenanceRecords.map((r: any) => r.id)))
    }
  }

  const handleBulkStatusChange = async (newStatus: string) => {
    if (selectedRecordIds.size === 0) return
    try {
      await Promise.all(
        Array.from(selectedRecordIds).map(id =>
          api.post(`/api/maintenance/${id}/update`, { status: newStatus })
        )
      )
      setSelectedRecordIds(new Set())
      refreshRecords()
    } catch { /* silent */ }
  }

  const handleBulkDelete = () => {
    if (selectedRecordIds.size === 0) return
    setDeleteConfirmOpen(true)
  }

  const confirmBulkDelete = async () => {
    setDeleteConfirmOpen(false)
    try {
      await Promise.all(
        Array.from(selectedRecordIds).map(id =>
          api.post(`/api/maintenance/${id}/delete`, {})
        )
      )
      setSelectedRecordIds(new Set())
      refreshRecords()
    } catch { /* silent */ }
  }


  // Reset to page 1 when filters change
  React.useEffect(() => {
    setPage(1)
  }, [filters.status, filters.priority, filters.type, debouncedSearch])

  const handleMaintenanceClick = (id: string) => {
    setSelectedMaintenanceId(id)
  }

  const handleViewClick = (e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    setViewMaintenanceId(id)
  }

  const handleEditClick = (e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    // Save expanded state before opening edit dialog
    if (projectGroupedMaintenanceRef.current) {
      const expandedState = projectGroupedMaintenanceRef.current.getExpandedState()
      setSavedExpandedState(expandedState)
    }
    setEditMaintenanceId(id)
  }

  const handleCreateSuccess = () => {
    setShowCreateDialog(false)
    handleRefresh()
    // Refresh the project grouped maintenance table
    projectGroupedMaintenanceRef.current?.refresh()
  }

  const handleUpdateSuccess = (maintenanceId?: string) => {
    setSelectedMaintenanceId(null)
    setViewMaintenanceId(null)
    const updatedId = editMaintenanceId || maintenanceId
    setEditMaintenanceId(null)
    setAssignWorkerMaintenanceId(null)

    // Refresh all views immediately
    refreshRecords()
    refreshWidgetStats()
    projectGroupedMaintenanceRef.current?.refresh()

    // Restore expanded state after a short delay to allow data to load
    if (savedExpandedState) {
      setTimeout(() => {
        if (projectGroupedMaintenanceRef.current && savedExpandedState) {
          projectGroupedMaintenanceRef.current.restoreExpandedState(savedExpandedState)
          setSavedExpandedState(null) // Clear after restoring
        }
      }, 500) // Wait 500ms for data to load
    }
  }

  const handleViewClose = () => {
    setViewMaintenanceId(null)
  }

  const handleEditClose = () => {
    setEditMaintenanceId(null)
  }

  const handleViewItemMaintenance = (maintenanceId: string, itemMaintenanceId: string) => {
    setViewItemMaintenance({ maintenanceId, itemMaintenanceId })
  }

  const handleViewItemMaintenanceClose = () => {
    setViewItemMaintenance(null)
  }

  return (
    <div className="flex flex-col h-full w-full relative">
      <div className="space-y-6">
        <div className="flex justify-between items-center flex-wrap gap-2">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Maintenance</h1>
            <p className="text-muted-foreground">
              Track upcoming, ongoing, and completed services for all client equipment.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={handleRefresh} disabled={widgetStatsLoading || recordsLoading}>
              <RefreshCw className={`mr-2 h-4 w-4 ${widgetStatsLoading || recordsLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button variant="outline" onClick={() => setShowCalendar(!showCalendar)}>
              <Calendar className="mr-2 h-4 w-4" />
              {showCalendar ? 'List View' : 'Calendar'}
            </Button>
            <Button variant="outline" onClick={handleExport} disabled={exporting}>
              <Download className={`mr-2 h-4 w-4 ${exporting ? 'animate-bounce' : ''}`} />
              Export CSV
            </Button>
          </div>
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search maintenance records..."
                    value={filters.search}
                    onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                    className="pl-10"
                  />
                </div>
              </div>
              <select
                value={filters.status}
                onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                className="w-[180px] flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="all">All Status</option>
                <option value="scheduled">Scheduled</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="overdue">Overdue</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <select
                value={filters.priority}
                onChange={(e) => setFilters({ ...filters, priority: e.target.value })}
                className="w-[180px] flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="all">All Priorities</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
              <select
                value={filters.type}
                onChange={(e) => setFilters({ ...filters, type: e.target.value })}
                className="w-[180px] flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="all">All Types</option>
                <option value="preventive">Preventive</option>
                <option value="corrective">Corrective</option>
                <option value="emergency">Emergency</option>
                <option value="inspection">Inspection</option>
              </select>
              <select
                value={filters.serviceType}
                onChange={(e) => setFilters({ ...filters, serviceType: e.target.value })}
                className="w-[180px] flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="all">All Service Types</option>
                <option value="free">Free</option>
                <option value="paid">Paid</option>
                <option value="amc">AMC</option>
              </select>
            </div>
          </CardContent>
        </Card>

        {/* Maintenance Widget Stats */}
        {widgetStatsLoading ? (
          <div className="grid gap-4 md:grid-cols-4">
            {[...Array(4)].map((_, i) => (
              <Card key={i}>
                <CardHeader className="pb-2">
                  <div className="h-4 bg-muted rounded animate-pulse" />
                </CardHeader>
                <CardContent>
                  <div className="h-8 bg-muted rounded animate-pulse mb-2" />
                  <div className="h-3 bg-muted rounded animate-pulse w-2/3" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : widgetStats ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-blue-500" />
                  Upcoming This Month
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{widgetStats.scheduledThisMonth}</div>
                <p className="text-xs text-muted-foreground">{widgetStats.highPriorityCount} high priority</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  Completed This Month
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">{widgetStats.completedThisMonth}</div>
                <p className="text-xs text-muted-foreground">Services done</p>
              </CardContent>
            </Card>
            <Card className={widgetStats.overdue > 0 ? "border-red-500/30 bg-red-500/10" : ""}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <AlertTriangle className={`h-4 w-4 ${widgetStats.overdue > 0 ? "text-red-500" : "text-muted-foreground"}`} />
                  Overdue — Needs Action
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className={`text-2xl font-bold ${widgetStats.overdue > 0 ? "text-red-600" : ""}`}>{widgetStats.overdue}</div>
                <p className="text-xs text-muted-foreground">
                  {widgetStats.overdue > 0 ? "Please attend to these now" : "All services on track"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Wrench className="h-4 w-4 text-muted-foreground" />
                  Equipment Being Tracked
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{widgetStats.totalEquipment}</div>
                <p className="text-xs text-muted-foreground">Across all clients</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <IndianRupee className="h-4 w-4 text-purple-500" />
                  Cost This Month
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-purple-600">
                  ₹{((widgetStats as any).monthlyCost ?? 0).toLocaleString("en-IN")}
                </div>
                <p className="text-xs text-muted-foreground">Completed service cost</p>
              </CardContent>
            </Card>
          </div>
        ) : null}

        {/* Calendar or List View */}
        {showCalendar ? (
          <MaintenanceCalendar
            maintenanceRecords={maintenanceRecords}
            onMaintenanceClick={handleMaintenanceClick}
            loading={recordsLoading}
          />
        ) : (
          <Tabs value={activeTab} onValueChange={(v) => {
            if (v === "client") { router.push("/maintenance/client"); return }
            setActiveTab(v as any); setSelectedRecordIds(new Set())
          }} className="w-full">
            <TabsList className="w-auto">
              <TabsTrigger value="client" className="flex items-center gap-2">
                <Users className="h-4 w-4" />
                By Client
              </TabsTrigger>
              <TabsTrigger value="all" className="flex items-center gap-2">
                <List className="h-4 w-4" />
                All Records
              </TabsTrigger>
            </TabsList>

            {!showComingSoon && (
              <>
                {/* By Client navigates to /maintenance/client — TabsContent kept for activeTab="client" fallback */}
                <TabsContent value="client" className="mt-4">
                  <div className="space-y-4">
                    <ClientGroupedMaintenance
                      filters={filters}
                      onViewMaintenance={(id) => setViewMaintenanceId(id)}
                      onEditMaintenance={(id) => handleEditClick({ stopPropagation: () => {} } as React.MouseEvent, id)}
                      onAssignWorker={(id) => setAssignWorkerMaintenanceId(id)}
                      onViewItemMaintenance={handleViewItemMaintenance}
                    />
                  </div>
                </TabsContent>

                {/* ── All Records with bulk actions ── */}
                <TabsContent value="all" className="mt-4">
                  <div className="space-y-3">
                    {/* Bulk action bar */}
                    {selectedRecordIds.size > 0 && (
                      <div className="flex items-center gap-3 rounded-lg border border-primary/30 bg-primary/10 px-4 py-2.5">
                        <span className="text-sm font-medium text-foreground">{selectedRecordIds.size} selected</span>
                        <div className="flex items-center gap-2 ml-auto">
                          <Select onValueChange={(value) => { if (value) handleBulkStatusChange(value) }}>
                            <SelectTrigger className="h-9 text-sm w-[140px]">
                              <SelectValue placeholder="Change status…" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="scheduled">Scheduled</SelectItem>
                              <SelectItem value="in_progress">In Progress</SelectItem>
                              <SelectItem value="completed">Completed</SelectItem>
                              <SelectItem value="cancelled">Cancelled</SelectItem>
                            </SelectContent>
                          </Select>
                          <Button size="sm" variant="outline" onClick={() => setBulkAssignIds(Array.from(selectedRecordIds))}>
                            Assign Associate
                          </Button>
                          <Button size="sm" variant="destructive" onClick={handleBulkDelete}>
                            <Trash2 className="h-3.5 w-3.5 mr-1" />
                            Delete
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setSelectedRecordIds(new Set())}>
                            Clear
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Flat records table */}
                    <div className="rounded-md border bg-card overflow-hidden">
                      {recordsLoading ? (
                        <div className="py-12 text-center text-muted-foreground text-sm">Loading records…</div>
                      ) : maintenanceRecords.length === 0 ? (
                        <div className="py-12 text-center text-muted-foreground text-sm">No records found</div>
                      ) : (
                        <ScrollableTable>
                        <Table className="min-w-[900px]">
                          <TableHeader>
                            <TableRow className="text-xs uppercase text-muted-foreground">
                              <TableHead className="w-10">
                                <button onClick={toggleSelectAll} className="p-0 leading-none">
                                  {selectedRecordIds.size === maintenanceRecords.length && maintenanceRecords.length > 0
                                    ? <CheckSquare className="h-4 w-4 text-primary" />
                                    : <Square className="h-4 w-4 text-muted-foreground" />}
                                </button>
                              </TableHead>
                              <TableHead>Equipment</TableHead>
                              <TableHead>Status</TableHead>
                              <TableHead>Priority</TableHead>
                              <TableHead>Scheduled</TableHead>
                              <TableHead>Assigned To</TableHead>
                              <TableHead>Project</TableHead>
                              <TableHead />
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {maintenanceRecords.map((r: any) => {
                              const statusColors: Record<string, string> = {
                                scheduled: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
                                in_progress: "bg-yellow-500/15 text-yellow-600 dark:text-yellow-400",
                                completed: "bg-green-500/15 text-green-600 dark:text-green-400",
                                overdue: "bg-red-500/15 text-red-600 dark:text-red-400",
                                cancelled: "bg-muted text-muted-foreground",
                                pending: "bg-slate-500/15 text-slate-600 dark:text-slate-400",
                              }
                              const priorityColors: Record<string, string> = {
                                low: "bg-slate-500/15 text-slate-600 dark:text-slate-400",
                                medium: "bg-yellow-500/15 text-yellow-600 dark:text-yellow-400",
                                high: "bg-orange-500/15 text-orange-600 dark:text-orange-400",
                                critical: "bg-red-500/15 text-red-600 dark:text-red-400",
                              }
                              return (
                                <TableRow key={r.id} className={`hover:bg-muted/50 ${selectedRecordIds.has(r.id) ? "bg-primary/10" : ""}`}>
                                  <TableCell>
                                    <button onClick={() => toggleRecordSelect(r.id)} className="p-0 leading-none">
                                      {selectedRecordIds.has(r.id)
                                        ? <CheckSquare className="h-4 w-4 text-primary" />
                                        : <Square className="h-4 w-4 text-muted-foreground" />}
                                    </button>
                                  </TableCell>
                                  <TableCell>
                                    <p className="font-medium text-sm">{r.equipmentName}</p>
                                    {r.equipmentLocation && <p className="text-xs text-muted-foreground">{r.equipmentLocation}</p>}
                                  </TableCell>
                                  <TableCell>
                                    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium capitalize ${statusColors[r.status] || ""}`}>
                                      {r.status?.replace("_", " ")}
                                    </span>
                                  </TableCell>
                                  <TableCell>
                                    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium capitalize ${priorityColors[r.priority] || ""}`}>
                                      {r.priority}
                                    </span>
                                  </TableCell>
                                  <TableCell className="text-sm text-muted-foreground">
                                    {r.scheduledDate ? formatDate(new Date(r.scheduledDate)) : "—"}
                                  </TableCell>
                                  <TableCell className="text-sm text-muted-foreground">
                                    {r.assignedUser ? `${r.assignedUser.firstName} ${r.assignedUser.lastName}` : <span className="italic text-xs">Unassigned</span>}
                                  </TableCell>
                                  <TableCell className="text-sm text-muted-foreground">
                                    {r.project?.name || "—"}
                                  </TableCell>
                                  <TableCell>
                                    <DropdownMenu>
                                      <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" size="icon" className="h-7 w-7">
                                          <MoreHorizontal className="h-4 w-4" />
                                        </Button>
                                      </DropdownMenuTrigger>
                                      <DropdownMenuContent align="end">
                                        <DropdownMenuItem onClick={() => setViewMaintenanceId(r.id)}>View</DropdownMenuItem>
                                        <DropdownMenuItem onClick={() => handleEditClick({ stopPropagation: () => {} } as React.MouseEvent, r.id)}>Edit</DropdownMenuItem>
                                        <DropdownMenuItem onClick={() => setAssignWorkerMaintenanceId(r.id)}>Assign Associate</DropdownMenuItem>
                                      </DropdownMenuContent>
                                    </DropdownMenu>
                                  </TableCell>
                                </TableRow>
                              )
                            })}
                          </TableBody>
                        </Table>
                        </ScrollableTable>
                      )}
                    </div>
                  </div>
                </TabsContent>
              </>
            )}
          </Tabs>
        )}

        {/* Dialogs */}
        <MaintenanceFormDialog
          open={showCreateDialog}
          onOpenChange={setShowCreateDialog}
          onSuccess={handleCreateSuccess}
          minDate={new Date().toISOString().split('T')[0]}
          disablePastDates
        />

        {selectedMaintenanceId && (
          <MaintenanceDetailsDialog
            maintenanceId={selectedMaintenanceId}
            open={!!selectedMaintenanceId}
            onOpenChange={(open: boolean) => !open && setSelectedMaintenanceId(null)}
            onSuccess={handleUpdateSuccess}
          />
        )}

        {/* View Dialog */}
        {viewMaintenanceId && (
          <MaintenanceDetailsDialog
            maintenanceId={viewMaintenanceId}
            open={!!viewMaintenanceId}
            onOpenChange={(open: boolean) => !open && handleViewClose()}
            onSuccess={handleUpdateSuccess}
          />
        )}

        {/* Edit Dialog */}
        {editMaintenanceId && (
          <EditMaintenanceWrapper
            maintenanceId={editMaintenanceId}
            open={!!editMaintenanceId}
            onOpenChange={(open: boolean) => !open && handleEditClose()}
            onSuccess={handleUpdateSuccess}
          />
        )}

        {/* Assign Associate Dialog — single record */}
        <AssignWorkerDialog
          open={!!assignWorkerMaintenanceId}
          onOpenChange={(open: boolean) => !open && setAssignWorkerMaintenanceId(null)}
          maintenanceId={assignWorkerMaintenanceId}
          onSuccess={handleUpdateSuccess}
        />

        {/* Assign Associate Dialog — bulk from All Records tab */}
        <AssignWorkerDialog
          open={bulkAssignIds.length > 0}
          onOpenChange={(open: boolean) => !open && setBulkAssignIds([])}
          maintenanceIds={bulkAssignIds}
          onSuccess={() => { setBulkAssignIds([]); setSelectedRecordIds(new Set()); handleUpdateSuccess() }}
        />

        {/* ItemMaintenance Details Dialog */}
        {viewItemMaintenance && (
          <ItemMaintenanceDetailsDialog
            maintenanceId={viewItemMaintenance.maintenanceId}
            itemMaintenanceId={viewItemMaintenance.itemMaintenanceId}
            open={!!viewItemMaintenance}
            onOpenChange={(open: boolean) => !open && handleViewItemMaintenanceClose()}
            onSuccess={() => {
              // Refresh the ItemMaintenances for this maintenance record in the main table
              if (viewItemMaintenance) {
                projectGroupedMaintenanceRef.current?.refreshItemMaintenances(viewItemMaintenance.maintenanceId)
              }
            }}
          />
        )}

      </div>


      {/* Coming Soon Modal - Only covers main content area, not sidebar */}
      {showComingSoon && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-lg shadow-lg p-6 max-w-md w-full mx-4 sm:max-w-[425px]">
            <div className="space-y-4">
              <h2 className="text-xl font-semibold">Coming Soon</h2>
              <p className="text-sm text-gray-600">
                The Maintenance feature is currently under development and will be available soon. We're working hard to bring you this powerful tool. Stay tuned for updates!
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Delete Confirm Dialog */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Maintenance Records?</DialogTitle>
            <DialogDescription>
              This will permanently delete {selectedRecordIds.size} maintenance record{selectedRecordIds.size !== 1 ? "s" : ""}. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={confirmBulkDelete}>
              <Trash2 className="h-4 w-4 mr-2" />
              Delete {selectedRecordIds.size} Record{selectedRecordIds.size !== 1 ? "s" : ""}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Plan Warning Dialog */}
      <PlanWarningDialog
        open={isPlanWarningOpen}
        onOpenChange={setIsPlanWarningOpen}
        feature={FeatureModule.MAINTENANCE}
        action="create maintenance records"
      />
    </div>
  )
}
