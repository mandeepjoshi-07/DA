"use client"

import { useState, useEffect } from "react"
import { accountService, type TallyConnection, type TallySync } from "@/lib/services/account.service"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { DatePicker } from "@/components/ui/date-picker"

const strToDate = (s: string) => s ? new Date(s + "T12:00:00") : undefined
const dateToStr = (d: Date | undefined) => d ? d.toISOString().split("T")[0] : ""

import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { Plus, Settings, Download, Upload, RefreshCw, Trash2, Edit, CheckCircle, XCircle, Clock, Loader2 } from "lucide-react"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import { useSubscription } from "@/hooks/use-subscription"
import { useFeatureLimits } from "@/hooks/use-feature-limits"
import { PlanWarningDialog } from "@/components/plan-warning-dialog"
import { isSubscriptionActive } from "@/lib/utils/subscription-utils"
import { FeatureModule } from "@/lib/enums/feature-module"
import { ScrollableTable } from "@/components/ui/scrollable-table"

export default function TallyIntegrationPage() {
  const { formatDate, formatDateTime } = useFormatting()
  const { getDatePlaceholder } = usePreferences()
  const [connections, setConnections] = useState<TallyConnection[]>([])
  const [syncs, setSyncs] = useState<TallySync[]>([])
  const [loading, setLoading] = useState(true)
  const [connectionDialogOpen, setConnectionDialogOpen] = useState(false)
  const [syncDialogOpen, setSyncDialogOpen] = useState(false)
  const [editingConnection, setEditingConnection] = useState<TallyConnection | null>(null)
  const [testingConnection, setTestingConnection] = useState<string | null>(null)
  const [savingConnection, setSavingConnection] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [deletingConnection, setDeletingConnection] = useState<string | null>(null)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [connectionToDelete, setConnectionToDelete] = useState<{ id: string; name: string } | null>(null)
  const [syncHistoryPage, setSyncHistoryPage] = useState(1)
  const [syncHistoryLimit] = useState(20)
  const [syncHistoryTotal, setSyncHistoryTotal] = useState(0)
  const [syncStatusFilter, setSyncStatusFilter] = useState<"all" | "pending" | "in_progress" | "completed" | "failed">("all")
  const [loadingSyncHistory, setLoadingSyncHistory] = useState(false)

  // Subscription and feature limits
  const { subscription, loading: subscriptionLoading } = useSubscription()
  const { canCreate, loading: limitsLoading } = useFeatureLimits()
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false)

  const [connectionForm, setConnectionForm] = useState({
    connectionType: "local_file" as "xml_export" | "xml_import" | "tally_gateway" | "odbc" | "local_file",
    connectionName: "",
    host: "",
    port: "",
    database: "",
    username: "",
    password: "",
    filePath: "",
  })

  const [syncForm, setSyncForm] = useState({
    connectionId: "",
    syncType: "full" as "master" | "voucher" | "ledger" | "inventory" | "reports" | "full",
    direction: "export" as "export" | "import" | "bidirectional",
    fromDate: "",
    toDate: "",
    reportType: "" as "day-book" | "trial-balance" | "ledger-vouchers" | "ledger-outstandings" | "bills-payable" | "bills-receivable" | "group-outstandings" | "",
  })

  useEffect(() => {
    loadData()
  }, [])

  // Reload history when status filter changes
  useEffect(() => {
    setSyncHistoryPage(1)
    loadSyncHistory(1)
  }, [syncStatusFilter])

  // Poll for sync status updates every 3 seconds if there are pending/in_progress syncs
  useEffect(() => {
    const hasActiveSyncs = syncs.some(
      (sync) => sync.status === "pending" || sync.status === "in_progress"
    )

    if (!hasActiveSyncs) {
      return // Don't poll if no active syncs
    }

    const interval = setInterval(() => {
      loadSyncHistory(syncHistoryPage)
    }, 3000)

    return () => clearInterval(interval)
  }, [syncs, syncHistoryPage, syncStatusFilter])

  const loadData = async () => {
    try {
      setLoading(true)
      const [connRes, syncRes] = await Promise.all([
        accountService.getTallyConnections(),
        accountService.getTallySyncHistory({ 
          page: syncHistoryPage, 
          limit: syncHistoryLimit,
          status: syncStatusFilter 
        }),
      ])

      if (connRes.success && connRes.data) {
        setConnections(connRes.data)
      }

      if (syncRes.success && syncRes.data) {
        setSyncs(syncRes.data || [])
        setSyncHistoryTotal(syncRes.data.length || 0)
        setSyncHistoryPage(1)
      }
    } catch (error) {
      console.error("Error loading data:", error)
      toast.error("Failed to load Tally integration data")
    } finally {
      setLoading(false)
    }
  }

  const loadSyncHistory = async (page: number = 1) => {
    try {
      setLoadingSyncHistory(true)
      const syncRes = await accountService.getTallySyncHistory({ 
        page, 
        limit: syncHistoryLimit,
        status: syncStatusFilter 
      })


      if (syncRes.success && syncRes.data) {
        setSyncs(syncRes.data || [])
        setSyncHistoryTotal(syncRes.data.length || 0)
        setSyncHistoryPage(page)
      }
    } catch (error) {
      console.error("Error loading sync history:", error)
      toast.error("Failed to load sync history")
    } finally {
      setLoadingSyncHistory(false)
    }
  }

  const handleConnectionSubmit = async () => {
    try {
      if (!connectionForm.connectionName) {
        toast.error("Connection name is required")
        return
      }

      setSavingConnection(true)

      const data: any = {
        connectionType: connectionForm.connectionType,
        connectionName: connectionForm.connectionName,
      }

      if (connectionForm.connectionType === "tally_gateway" || connectionForm.connectionType === "odbc") {
        if (!connectionForm.host || !connectionForm.port) {
          toast.error("Host and port are required for Gateway/ODBC connections")
          setSavingConnection(false)
          return
        }
        data.host = connectionForm.host
        data.port = parseInt(connectionForm.port)
        data.username = connectionForm.username || undefined
        data.password = connectionForm.password || undefined
        if (connectionForm.connectionType === "odbc") {
          data.database = connectionForm.database || undefined
        }
      }

      if (connectionForm.connectionType === "local_file") {
        if (!connectionForm.filePath) {
          toast.error("File path is required for local file connections")
          setSavingConnection(false)
          return
        }
        data.filePath = connectionForm.filePath
      }

      let res
      if (editingConnection) {
        res = await accountService.updateTallyConnection(editingConnection.id, data)
      } else {
        res = await accountService.createTallyConnection(data)
      }

      if (res.success) {
        toast.success(editingConnection ? "Connection updated successfully" : "Connection created successfully")
        setConnectionDialogOpen(false)
        resetConnectionForm()
        loadData()
      } else {
        toast.error(res.message || "Failed to save connection")
      }
    } catch (error) {
      console.error("Error saving connection:", error)
      toast.error("Failed to save connection")
    } finally {
      setSavingConnection(false)
    }
  }

  const handleTestConnection = async (id: string) => {
    try {
      setTestingConnection(id)
      const res = await accountService.testTallyConnection(id)
      if (res.success) {
        toast.success("Connection test successful")
        loadData()
      } else {
        toast.error(res.message || "Connection test failed")
      }
    } catch (error) {
      toast.error("Failed to test connection")
    } finally {
      setTestingConnection(null)
    }
  }

  const handleDeleteClick = (connection: TallyConnection) => {
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true)
      return
    }
    setConnectionToDelete({ id: connection.id, name: connection.connectionName })
    setDeleteConfirmOpen(true)
  }

  const handleDeleteConfirm = async () => {
    if (!connectionToDelete) return

    setDeletingConnection(connectionToDelete.id)
    setDeleteConfirmOpen(false)
    try {
      const res = await accountService.deleteTallyConnection(connectionToDelete.id)
      if (res.success) {
        toast.success("Connection deleted successfully")
        loadData()
      } else {
        toast.error(res.message || "Failed to delete connection")
      }
    } catch (error) {
      toast.error("Failed to delete connection")
    } finally {
      setDeletingConnection(null)
      setConnectionToDelete(null)
    }
  }

  const handleSync = async () => {
    if (!isSubscriptionActive(subscription)) { setIsPlanWarningOpen(true); return }
    try {
      setSyncing(true)
      const data: any = {
        syncType: syncForm.syncType,
        direction: syncForm.direction,
      }

      if (syncForm.connectionId) {
        data.connectionId = syncForm.connectionId
      }

      if (syncForm.fromDate || syncForm.toDate) {
        data.dateRange = {
          from: syncForm.fromDate || undefined,
          to: syncForm.toDate || undefined,
        }
      }

      if (syncForm.syncType === "reports" && syncForm.reportType) {
        data.reportType = syncForm.reportType
      }

      const res = await accountService.createTallySync(data)
      if (res.success) {
        toast.success("Sync job created successfully")
        setSyncDialogOpen(false)
        resetSyncForm()
        loadData()
      } else {
        toast.error(res.message || "Failed to create sync job")
      }
    } catch (error) {
      console.error("Error creating sync:", error)
      toast.error("Failed to create sync job")
    } finally {
      setSyncing(false)
    }
  }

  const resetConnectionForm = () => {
    setConnectionForm({
      connectionType: "local_file",
      connectionName: "",
      host: "",
      port: "",
      database: "",
      username: "",
      password: "",
      filePath: "",
    })
    setEditingConnection(null)
  }

  // Check if user can create tally connections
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

    resetConnectionForm()
    setConnectionDialogOpen(true)
  }

  const resetSyncForm = () => {
    setSyncForm({
      connectionId: "",
      syncType: "full",
      direction: "export",
      fromDate: "",
      toDate: "",
      reportType: "",
    })
  }

  const openEditDialog = (connection: TallyConnection) => {
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true)
      return
    }
    setEditingConnection(connection)
    setConnectionForm({
      connectionType: connection.connectionType,
      connectionName: connection.connectionName,
      host: connection.host || "",
      port: connection.port?.toString() || "",
      database: connection.database || "",
      username: connection.username || "",
      password: "",
      filePath: connection.filePath || "",
    })
    setConnectionDialogOpen(true)
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "completed":
        return <Badge className="bg-green-100 text-green-800">Completed</Badge>
      case "in_progress":
        return <Badge className="bg-blue-100 text-blue-800">In Progress</Badge>
      case "failed":
        return <Badge className="bg-red-100 text-red-800">Failed</Badge>
      default:
        return <Badge className="bg-gray-100 text-gray-800">Pending</Badge>
    }
  }

  const getConnectionTypeLabel = (type: string) => {
    switch (type) {
      case "xml_export":
        return "XML Export"
      case "xml_import":
        return "XML Import"
      case "tally_gateway":
        return "Tally Gateway"
      case "odbc":
        return "ODBC"
      case "local_file":
        return "Local File"
      default:
        return type
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full w-full">
      {/* Header */}
      <div className="px-4 py-3  flex-shrink-0">
        <div className="flex items-center justify-between ">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg md:text-xl font-semibold">Tally Integration</h1>
              <PageInfoTooltip pageKey="tally" />
            </div>
            <p className="text-xs md:text-sm text-gray-600">Connect and sync with Tally (Remote & Local)</p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => {
                if (!isSubscriptionActive(subscription)) {
                  setIsPlanWarningOpen(true)
                  return
                }
                resetSyncForm()
                setSyncDialogOpen(true)
              }}
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              Sync Now
            </Button>
            <Button onClick={handleCreateClick}>
              <Plus className="h-4 w-4 mr-2" />
              New Connection
            </Button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <div className="space-y-6">
          {/* Connections */}
          <Card>
            <CardHeader>
              <CardTitle>Connections</CardTitle>
              <CardDescription>Manage your Tally connections</CardDescription>
            </CardHeader>
            <CardContent>
              {connections.length === 0 ? (
                <div className="text-center py-8">
                  <Settings className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                  <p className="text-sm text-gray-500 mb-4">No connections configured</p>
                  <Button
                    variant="outline"
                    onClick={handleCreateClick}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Create Connection
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {connections.map((conn) => {
                    const isConnected = conn.lastConnectedAt && new Date(conn.lastConnectedAt).getTime() > 0
                    const lastConnectedDate = conn.lastConnectedAt ? new Date(conn.lastConnectedAt) : null
                    const isRecentlyConnected = lastConnectedDate && (Date.now() - lastConnectedDate.getTime()) < 24 * 60 * 60 * 1000 // 24 hours

                    return (
                      <div key={conn.id} className="border rounded-lg p-4">
                        <div className="flex items-center justify-between mb-2">
                          <div>
                            <h3 className="font-semibold">{conn.connectionName}</h3>
                            <p className="text-sm text-gray-500">
                              {getConnectionTypeLabel(conn.connectionType)}
                              {isConnected && lastConnectedDate && (
                                <span className="ml-2 text-xs text-gray-400">
                                  • Last connected: {formatDateTime(lastConnectedDate)}
                                </span>
                              )}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            {isConnected && isRecentlyConnected && (
                              <Badge className="bg-green-100 text-green-800 border-green-300">
                                <CheckCircle className="h-3 w-3 mr-1" />
                                Connected
                              </Badge>
                            )}
                            <Badge className={conn.isActive ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>
                              {conn.isActive ? "Active" : "Inactive"}
                            </Badge>
                          </div>
                        </div>
                      <div className="flex items-center gap-2 mt-3">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleTestConnection(conn.id)}
                          disabled={testingConnection === conn.id}
                        >
                          {testingConnection === conn.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <CheckCircle className="h-4 w-4" />
                          )}
                          Test
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => openEditDialog(conn)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteClick(conn)}
                          disabled={deletingConnection === conn.id}
                        >
                          {deletingConnection === conn.id ? (
                            <Loader2 className="h-4 w-4 animate-spin text-red-600" />
                          ) : (
                            <Trash2 className="h-4 w-4 text-red-600" />
                          )}
                        </Button>
                      </div>
                    </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Sync History */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Sync History</CardTitle>
                  <CardDescription>View all sync operations and their status</CardDescription>
                </div>
                <Select value={syncStatusFilter} onValueChange={(value: any) => setSyncStatusFilter(value)}>
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="failed">Failed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              {loadingSyncHistory ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
                </div>
              ) : syncs.length === 0 ? (
                <div className="text-center py-8">
                  <RefreshCw className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                  <p className="text-sm text-gray-500">
                    {syncStatusFilter !== "all" 
                      ? `No syncs found with status: ${syncStatusFilter}` 
                      : "No sync history found"}
                  </p>
                </div>
              ) : (
                  <div className="space-y-4">
                    <ScrollableTable>
                    <Table className="min-w-[900px]">
                      <TableHeader>
                        <TableRow>
                          <TableHead>Type</TableHead>
                          <TableHead>Direction</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Connection</TableHead>
                          <TableHead>Progress</TableHead>
                          <TableHead>Date</TableHead>
                          <TableHead>Duration</TableHead>
                          <TableHead>Error</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {syncs.map((sync) => (
                          <TableRow key={sync.id}>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <Badge variant="outline">
                                  {sync.syncType.charAt(0).toUpperCase() + sync.syncType.slice(1)}
                                </Badge>
                                {(sync.status === "pending" || sync.status === "in_progress") && (
                                  <Loader2 className="h-3 w-3 animate-spin text-blue-600" />
                                )}
                                {sync.status === "completed" && (
                                  <CheckCircle className="h-3 w-3 text-green-600" />
                                )}
                                {sync.status === "failed" && (
                                  <XCircle className="h-3 w-3 text-red-600" />
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="secondary">
                                {sync.direction.charAt(0).toUpperCase() + sync.direction.slice(1)}
                              </Badge>
                            </TableCell>
                            <TableCell>{getStatusBadge(sync.status)}</TableCell>
                            <TableCell>
                              {sync.connection ? (
                                <span className="text-sm">{sync.connection.connectionName}</span>
                              ) : (
                                <span className="text-sm text-gray-400">Manual</span>
                              )}
                            </TableCell>
                            <TableCell>
                              {sync.status === "in_progress" && sync.totalRecords > 0 ? (
                                <div className="flex items-center gap-2 min-w-[150px]">
                                  <div className="flex-1 bg-gray-200 rounded-full h-2">
                                    <div
                                      className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                                      style={{
                                        width: `${Math.min(100, (sync.recordsSynced / sync.totalRecords) * 100)}%`,
                                      }}
                                    />
                                  </div>
                                  <span className="text-xs text-gray-500 whitespace-nowrap">
                                    {sync.recordsSynced}/{sync.totalRecords}
                                  </span>
                                </div>
                              ) : sync.totalRecords > 0 ? (
                                <span className="text-sm">
                                  {sync.recordsSynced} / {sync.totalRecords}
                                  {sync.totalRecords > 0 && (
                                    <span className="text-gray-500 ml-1">
                                      ({Math.round((sync.recordsSynced / sync.totalRecords) * 100)}%)
                                    </span>
                                  )}
                                </span>
                              ) : (
                                <span className="text-sm text-gray-400">-</span>
                              )}
                            </TableCell>
                            <TableCell>
                              <div className="text-sm">
                                <div>{formatDate(sync.syncDate)}</div>
                                <div className="text-xs text-gray-500">
                                  {formatDateTime(sync.syncDate).split(" ")[1]}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              {sync.status === "completed" && sync.lastSyncDate && sync.syncDate ? (
                                <span className="text-sm text-gray-600">
                                  {Math.round(
                                    (new Date(sync.lastSyncDate).getTime() -
                                      new Date(sync.syncDate).getTime()) /
                                      1000
                                  )}{" "}
                                  sec
                                </span>
                              ) : sync.status === "in_progress" ? (
                                <span className="text-sm text-blue-600">Running...</span>
                              ) : (
                                <span className="text-sm text-gray-400">-</span>
                              )}
                            </TableCell>
                            <TableCell>
                              {sync.errorMessage ? (
                                <div className="max-w-xs">
                                  <p className="text-xs text-red-600 truncate" title={sync.errorMessage}>
                                    {sync.errorMessage}
                                  </p>
                                </div>
                              ) : (
                                <span className="text-sm text-gray-400">-</span>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                    </TableBody>
                  </Table>
                    </ScrollableTable>

                    {/* Pagination */}
                    {syncHistoryTotal > syncHistoryLimit && (
                      <div className="flex items-center justify-between pt-4 border-t">
                        <div className="text-sm text-gray-500">
                          Showing {((syncHistoryPage - 1) * syncHistoryLimit) + 1} to{" "}
                          {Math.min(syncHistoryPage * syncHistoryLimit, syncHistoryTotal)} of {syncHistoryTotal} syncs
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => loadSyncHistory(syncHistoryPage - 1)}
                            disabled={syncHistoryPage === 1 || loadingSyncHistory}
                          >
                            Previous
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => loadSyncHistory(syncHistoryPage + 1)}
                            disabled={
                              syncHistoryPage * syncHistoryLimit >= syncHistoryTotal || loadingSyncHistory
                            }
                          >
                            Next
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Connection Dialog */}
      <Dialog open={connectionDialogOpen} onOpenChange={setConnectionDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingConnection ? "Edit Connection" : "New Connection"}</DialogTitle>
            <DialogDescription>
              {editingConnection ? "Update Tally connection settings" : "Configure a new Tally connection"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label>
                Connection Type <span className="text-red-500">*</span>
              </Label>
              <Select
                value={connectionForm.connectionType}
                onValueChange={(value: any) => setConnectionForm({ ...connectionForm, connectionType: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="local_file">Local File</SelectItem>
                  <SelectItem value="xml_export">XML Export</SelectItem>
                  <SelectItem value="xml_import">XML Import</SelectItem>
                  <SelectItem value="tally_gateway">Tally Gateway (Remote)</SelectItem>
                  <SelectItem value="odbc">ODBC (Remote)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>
                Connection Name <span className="text-red-500">*</span>
              </Label>
              <Input
                value={connectionForm.connectionName}
                onChange={(e) => setConnectionForm({ ...connectionForm, connectionName: e.target.value })}
                placeholder="e.g., Main Tally Connection"
              />
            </div>
            {(connectionForm.connectionType === "tally_gateway" || connectionForm.connectionType === "odbc") && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>
                      Host <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      value={connectionForm.host}
                      onChange={(e) => setConnectionForm({ ...connectionForm, host: e.target.value })}
                      placeholder="localhost or IP"
                    />
                  </div>
                  <div>
                    <Label>
                      Port <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      type="number"
                      value={connectionForm.port}
                      onChange={(e) => setConnectionForm({ ...connectionForm, port: e.target.value })}
                      placeholder="9000"
                    />
                  </div>
                </div>
                {connectionForm.connectionType === "odbc" && (
                  <div>
                    <Label>Database</Label>
                    <Input
                      value={connectionForm.database}
                      onChange={(e) => setConnectionForm({ ...connectionForm, database: e.target.value })}
                      placeholder="Database name"
                    />
                  </div>
                )}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Username</Label>
                    <Input
                      value={connectionForm.username}
                      onChange={(e) => setConnectionForm({ ...connectionForm, username: e.target.value })}
                      placeholder="Optional"
                    />
                  </div>
                  <div>
                    <Label>Password</Label>
                    <Input
                      type="password"
                      value={connectionForm.password}
                      onChange={(e) => setConnectionForm({ ...connectionForm, password: e.target.value })}
                      placeholder="Optional"
                    />
                  </div>
                </div>
              </>
            )}
            {connectionForm.connectionType === "local_file" && (
              <div>
                <Label>
                  File Path <span className="text-red-500">*</span>
                </Label>
                <Input
                  value={connectionForm.filePath}
                  onChange={(e) => setConnectionForm({ ...connectionForm, filePath: e.target.value })}
                  placeholder="C:\Tally\Data\Company.xml"
                />
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setConnectionDialogOpen(false)}
              disabled={savingConnection}
            >
              Cancel
            </Button>
            <Button onClick={handleConnectionSubmit} disabled={savingConnection}>
              {savingConnection ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  {editingConnection ? "Updating..." : "Creating..."}
                </>
              ) : (
                editingConnection ? "Update" : "Create"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Sync Dialog */}
      <Dialog open={syncDialogOpen} onOpenChange={setSyncDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Sync with Tally</DialogTitle>
            <DialogDescription>Configure sync parameters</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label>Connection</Label>
              <Select
                value={syncForm.connectionId || "none"}
                onValueChange={(value) => setSyncForm({ ...syncForm, connectionId: value === "none" ? "" : value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select connection (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None (Manual)</SelectItem>
                  {connections.filter((c) => c.isActive).map((conn) => (
                    <SelectItem key={conn.id} value={conn.id}>
                      {conn.connectionName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>
                  Sync Type <span className="text-red-500">*</span>
                </Label>
                <Select
                  value={syncForm.syncType}
                  onValueChange={(value: any) => setSyncForm({ ...syncForm, syncType: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="full">Full Sync (All Data)</SelectItem>
                    <SelectItem value="master">Accounting Masters (Groups & Ledgers)</SelectItem>
                    <SelectItem value="ledger">Ledgers Only</SelectItem>
                    <SelectItem value="voucher">Vouchers (Transactions)</SelectItem>
                    <SelectItem value="inventory">Inventory Masters (Stock Items & Units)</SelectItem>
                    <SelectItem value="reports">Reports (Day Book, Trial Balance, etc.)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>
                  Direction <span className="text-red-500">*</span>
                </Label>
                <Select
                  value={syncForm.direction}
                  onValueChange={(value: any) => setSyncForm({ ...syncForm, direction: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="export">Export to Tally</SelectItem>
                    <SelectItem value="import">Import from Tally</SelectItem>
                    <SelectItem value="bidirectional">Bidirectional</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {(syncForm.syncType === "voucher" || syncForm.syncType === "reports" || syncForm.syncType === "full") && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>From Date</Label>
                  <DatePicker
                    value={strToDate(syncForm.fromDate)}
                    onChange={(d) => setSyncForm({ ...syncForm, fromDate: dateToStr(d) })}
                  />
                </div>
                <div>
                  <Label>To Date</Label>
                  <DatePicker
                    value={strToDate(syncForm.toDate)}
                    onChange={(d) => setSyncForm({ ...syncForm, toDate: dateToStr(d) })}
                  />
                </div>
              </div>
            )}
            {syncForm.syncType === "reports" && (
              <div>
                <Label>Report Type</Label>
                <Select
                  value={syncForm.reportType}
                  onValueChange={(value: any) => setSyncForm({ ...syncForm, reportType: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select report type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="day-book">Day Book</SelectItem>
                    <SelectItem value="trial-balance">Trial Balance</SelectItem>
                    <SelectItem value="ledger-vouchers">Ledger Vouchers</SelectItem>
                    <SelectItem value="ledger-outstandings">Ledger Outstandings</SelectItem>
                    <SelectItem value="bills-payable">Bills Payable</SelectItem>
                    <SelectItem value="bills-receivable">Bills Receivable</SelectItem>
                    <SelectItem value="group-outstandings">Group Outstandings</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setSyncDialogOpen(false)}
              disabled={syncing}
            >
              Cancel
            </Button>
            <Button onClick={handleSync} disabled={syncing}>
              {syncing ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Starting...
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Start Sync
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Tally Connection</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{connectionToDelete?.name}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setDeleteConfirmOpen(false)
                setConnectionToDelete(null)
              }}
              disabled={deletingConnection !== null}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteConfirm}
              disabled={deletingConnection !== null}
            >
              {deletingConnection ? (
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
        action="create tally connections"
      />
    </div>
  )
}

