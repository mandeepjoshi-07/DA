"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { toast } from "sonner"
import api from "@/lib/axios"
import { databaseService } from "@/lib/services/database.service"
import type {
  DatabaseStats,
  TableStats,
  BackupRecord,
  SlowQuery,
  MaintenanceLog,
  BackupSchedule,
} from "@/lib/services/database.service"
import {
  Database,
  Server,
  HardDrive,
  Activity,
  Download,
  Upload,
  RefreshCw,
  AlertTriangle,
  CheckCircle,
  Trash2,
  Archive,
  FileText,
  Clock,
  Zap,
} from "lucide-react"

export default function DatabasePage() {
  const [isLoading, setIsLoading] = useState(false)
  const [backupStatus, setBackupStatus] = useState<"idle" | "running" | "completed" | "error">("idle")

  // State for API data
  const [dbStats, setDbStats] = useState<DatabaseStats>({
    totalSize: "—",
    totalTables: 0,
    totalRecords: 0,
    activeConnections: 0,
    avgQueryTime: "—",
    uptime: "—",
    lastBackup: "—",
    storageUsed: 0,
    memoryUsage: 0,
    cpuUsage: 0,
    dbVersion: "MySQL",
  })

  const [tableStats, setTableStats] = useState<TableStats[]>([])
  const [backupHistory, setBackupHistory] = useState<BackupRecord[]>([])
  const [slowQueries, setSlowQueries] = useState<SlowQuery[]>([])
  const [maintenanceLogs, setMaintenanceLogs] = useState<MaintenanceLog[]>([])
  const [backupSchedule, setBackupSchedule] = useState<BackupSchedule>({
    dailyBackupTime: "03:00",
    retentionPeriod: 30,
    enabled: true,
  })

  // Load initial data
  useEffect(() => {
    loadDatabaseData()
  }, [])

  const loadDatabaseData = async () => {
    setIsLoading(true)
    const base = "/api/super-admin/database"

    // Fire all requests in parallel; each resolves independently so one failure doesn't block others
    const [statsRes, tablesRes, backupRes, perfRes, maintRes] = await Promise.allSettled([
      api.get(base),
      api.get(`${base}/tables`),
      api.get(`${base}/backup`),
      api.get(`${base}/performance?type=slow-queries`),
      api.get(`${base}/maintenance`),
    ])

    if (statsRes.status === "fulfilled") {
      const d = statsRes.value.data?.data
      if (d) setDbStats(d)
    }
    if (tablesRes.status === "fulfilled") {
      const d = tablesRes.value.data?.data
      if (Array.isArray(d)) setTableStats(d)
    }
    if (backupRes.status === "fulfilled") {
      const d = backupRes.value.data?.data
      if (Array.isArray(d)) setBackupHistory(d)
    }
    if (perfRes.status === "fulfilled") {
      const d = perfRes.value.data?.data
      if (Array.isArray(d)) setSlowQueries(d)
    }
    if (maintRes.status === "fulfilled") {
      const d = maintRes.value.data?.data
      if (Array.isArray(d)) setMaintenanceLogs(d)
    }

    setIsLoading(false)
  }

  const handleBackup = async (type: "full" | "incremental") => {
    try {
      setIsLoading(true)
      setBackupStatus("running")

      const res = await api.post("/api/super-admin/database/backup", { type })

      if (res.data?.success) {
        toast.success(res.data.message || `${type} backup initiated successfully`)
        setBackupStatus("completed")
        const hist = await api.get("/api/super-admin/database/backup").catch(() => null)
        if (hist?.data?.data) setBackupHistory(hist.data.data)
      } else {
        setBackupStatus("error")
        toast.error(res.data?.message || "Failed to create backup")
      }
    } catch (error) {
      setBackupStatus("error")
      toast.error("Failed to create backup")
    } finally {
      setIsLoading(false)
      // Reset status after 5 seconds
      setTimeout(() => setBackupStatus("idle"), 5000)
    }
  }

  const handleOptimize = async () => {
    try {
      setIsLoading(true)

      const res = await api.post("/api/super-admin/database/maintenance", { operation: "optimize" })
      if (res.data?.success) {
        toast.success(res.data.data?.message || "Database optimization completed successfully")
        const logs = await api.get("/api/super-admin/database/maintenance").catch(() => null)
        if (logs?.data?.data) setMaintenanceLogs(logs.data.data)
      } else {
        toast.error(res.data?.message || "Database optimization failed")
      }
    } catch (error) {
      toast.error("Database optimization failed")
    } finally {
      setIsLoading(false)
    }
  }

  const handleCleanTemp = async () => {
    try {
      setIsLoading(true)

      const res = await api.post("/api/super-admin/database/maintenance", { operation: "clean-temp" })
      if (res.data?.success) {
        toast.success(res.data.data?.message || "Temporary data cleaned successfully")
        const logs = await api.get("/api/super-admin/database/maintenance").catch(() => null)
        if (logs?.data?.data) setMaintenanceLogs(logs.data.data)
      } else {
        toast.error(res.data?.message || "Failed to clean temporary data")
      }
    } catch (error) {
      toast.error("Failed to clean temporary data")
    } finally {
      setIsLoading(false)
    }
  }

  const handleUpdateSchedule = async () => {
    try {
      const res = await api.post("/api/super-admin/database/backup/schedule/update", backupSchedule)
      if (res.data?.success) {
        toast.success("Backup schedule updated successfully")
      } else {
        toast.error(res.data?.message || "Failed to update backup schedule")
      }
    } catch (error) {
      toast.error("Failed to update backup schedule")
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Database Management</h1>
          <p className="text-muted-foreground">Monitor database performance, manage backups, and optimize queries</p>
        </div>
        <div className="flex items-center gap-2">
          {backupStatus === "running" && (
            <Badge variant="secondary">
              <RefreshCw className="h-3 w-3 mr-1 animate-spin" />
              Backup Running...
            </Badge>
          )}
          {backupStatus === "completed" && (
            <Badge variant="secondary" className="bg-green-100 text-green-800">
              <CheckCircle className="h-3 w-3 mr-1" />
              Backup Completed
            </Badge>
          )}
          <Button onClick={loadDatabaseData} variant="outline" size="sm">
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Database Status Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Database Size</p>
                <p className="text-2xl font-bold">{dbStats.totalSize}</p>
              </div>
              <HardDrive className="h-8 w-8 text-blue-600" />
            </div>
            <div className="mt-4">
              <Progress value={dbStats.storageUsed} className="h-2" />
              <p className="text-xs text-muted-foreground mt-1">{dbStats.storageUsed}% used</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Active Connections</p>
                <p className="text-2xl font-bold">{dbStats.activeConnections}</p>
              </div>
              <Activity className="h-8 w-8 text-green-600" />
            </div>
            <div className="mt-4">
              <Progress value={dbStats.memoryUsage} className="h-2" />
              <p className="text-xs text-muted-foreground mt-1">{dbStats.memoryUsage}% memory used</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Records</p>
                <p className="text-2xl font-bold">{(dbStats.totalRecords ?? 0).toLocaleString()}</p>
              </div>
              <Database className="h-8 w-8 text-purple-600" />
            </div>
            <div className="mt-4">
              <p className="text-xs text-muted-foreground">Across {dbStats.totalTables} tables</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Avg Query Time</p>
                <p className="text-2xl font-bold">{dbStats.avgQueryTime}</p>
              </div>
              <Zap className="h-8 w-8 text-yellow-600" />
            </div>
            <div className="mt-4">
              <Progress value={dbStats.cpuUsage} className="h-2" />
              <p className="text-xs text-muted-foreground mt-1">{dbStats.cpuUsage}% CPU usage</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview" className="flex items-center gap-2">
            <Database className="h-4 w-4" />
            Overview
          </TabsTrigger>
          <TabsTrigger value="backups" className="flex items-center gap-2">
            <Archive className="h-4 w-4" />
            Backups
          </TabsTrigger>
          <TabsTrigger value="performance" className="flex items-center gap-2">
            <Activity className="h-4 w-4" />
            Performance
          </TabsTrigger>
          <TabsTrigger value="maintenance" className="flex items-center gap-2">
            <Server className="h-4 w-4" />
            Maintenance
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Database className="h-5 w-5" />
                  Database Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-sm font-medium">Database Version</Label>
                    <p className="text-sm text-muted-foreground">{dbStats.dbVersion || "MySQL"}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Uptime</Label>
                    <p className="text-sm text-muted-foreground">{dbStats.uptime}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Last Backup</Label>
                    <p className="text-sm text-muted-foreground">{dbStats.lastBackup}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Total Tables</Label>
                    <p className="text-sm text-muted-foreground">{dbStats.totalTables} tables</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Total Records</Label>
                    <p className="text-sm text-muted-foreground">{(dbStats.totalRecords ?? 0).toLocaleString()}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Active Connections</Label>
                    <p className="text-sm text-muted-foreground">{dbStats.activeConnections}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-5 w-5" />
                  Real-time Metrics
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div>
                    <div className="flex justify-between text-sm">
                      <span>Storage Usage</span>
                      <span>{dbStats.storageUsed}%</span>
                    </div>
                    <Progress value={dbStats.storageUsed} className="h-2" />
                  </div>
                  <div>
                    <div className="flex justify-between text-sm">
                      <span>Memory Usage</span>
                      <span>{dbStats.memoryUsage}%</span>
                    </div>
                    <Progress value={dbStats.memoryUsage} className="h-2" />
                  </div>
                  <div>
                    <div className="flex justify-between text-sm">
                      <span>CPU Usage</span>
                      <span>{dbStats.cpuUsage}%</span>
                    </div>
                    <Progress value={dbStats.cpuUsage} className="h-2" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Table Statistics</CardTitle>
              <CardDescription>Overview of all database tables and their current status</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {tableStats.map((table, index) => (
                  <div key={index} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center gap-4">
                      <Database className="h-5 w-5 text-muted-foreground" />
                      <div>
                        <p className="font-medium">{table.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {table.records.toLocaleString()} records • {table.size}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-muted-foreground">Last updated</p>
                      <p className="text-sm font-medium">{table.lastUpdated}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="backups" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Archive className="h-5 w-5" />
                  Create Backup
                </CardTitle>
                <CardDescription>Create a new database backup manually</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Alert>
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    Backups may temporarily impact database performance during creation.
                  </AlertDescription>
                </Alert>

                <div className="flex gap-2">
                  <Button onClick={() => handleBackup("full")} disabled={isLoading} className="flex-1">
                    {isLoading ? (
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Download className="h-4 w-4 mr-2" />
                    )}
                    Full Backup
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => handleBackup("incremental")}
                    disabled={isLoading}
                    className="flex-1"
                  >
                    <Upload className="h-4 w-4 mr-2" />
                    Incremental
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="h-5 w-5" />
                  Backup Schedule
                </CardTitle>
                <CardDescription>Automated backup configuration</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="backupTime">Daily Backup Time</Label>
                  <Input
                    id="backupTime"
                    type="time"
                    value={backupSchedule.dailyBackupTime}
                    onChange={(e) => setBackupSchedule((prev) => ({ ...prev, dailyBackupTime: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="retention">Retention Period (days)</Label>
                  <Input
                    id="retention"
                    type="number"
                    value={backupSchedule.retentionPeriod}
                    onChange={(e) =>
                      setBackupSchedule((prev) => ({ ...prev, retentionPeriod: Number.parseInt(e.target.value) }))
                    }
                  />
                </div>
                <Button onClick={handleUpdateSchedule} className="w-full">
                  Update Schedule
                </Button>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Backup History</CardTitle>
              <CardDescription>Recent database backups and their status</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {backupHistory.map((backup) => (
                  <div key={backup.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center gap-4">
                      <Archive className="h-5 w-5 text-muted-foreground" />
                      <div>
                        <p className="font-medium">{backup.date}</p>
                        <p className="text-sm text-muted-foreground">
                          {backup.type} • {backup.size} • {backup.duration}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={backup.status === "Completed" ? "secondary" : "destructive"}
                        className={backup.status === "Completed" ? "bg-green-100 text-green-800" : ""}
                      >
                        {backup.status === "Completed" ? (
                          <CheckCircle className="h-3 w-3 mr-1" />
                        ) : (
                          <AlertTriangle className="h-3 w-3 mr-1" />
                        )}
                        {backup.status}
                      </Badge>
                      {backup.status === "Completed" && (
                        <Button variant="outline" size="sm">
                          <Download className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="performance" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5" />
                Slow Query Analysis
              </CardTitle>
              <CardDescription>Queries that are taking longer than expected to execute</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {slowQueries.map((query, index) => (
                  <div key={index} className="p-4 border rounded-lg">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <code className="text-sm bg-muted p-2 rounded block mb-2">{query.query}</code>
                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          <span>Table: {query.table}</span>
                          <span>Executions: {query.executions}</span>
                        </div>
                      </div>
                      <Badge variant="destructive">{query.duration}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="maintenance" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Server className="h-5 w-5" />
                  Database Optimization
                </CardTitle>
                <CardDescription>Optimize database performance and clean up unused data</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Alert>
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    Optimization may take several minutes and temporarily impact performance.
                  </AlertDescription>
                </Alert>

                <div className="space-y-2">
                  <Button onClick={handleOptimize} disabled={isLoading} className="w-full">
                    {isLoading ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" /> : <Zap className="h-4 w-4 mr-2" />}
                    Optimize Database
                  </Button>
                  <Button
                    onClick={handleCleanTemp}
                    disabled={isLoading}
                    variant="outline"
                    className="w-full bg-transparent"
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Clean Temporary Data
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Maintenance Logs
                </CardTitle>
                <CardDescription>Recent maintenance activities and their results</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {maintenanceLogs.map((log) => (
                    <div key={log.id} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                      <div>
                        <p className="text-sm font-medium">{log.operation}</p>
                        <p className="text-xs text-muted-foreground">{log.date}</p>
                      </div>
                      <Badge variant="secondary" className="bg-green-100 text-green-800">
                        <CheckCircle className="h-3 w-3 mr-1" />
                        {log.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
