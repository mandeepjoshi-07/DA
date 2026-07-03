"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import {
  Activity,
  ArrowLeft,
  CheckCircle,
  Clock,
  FileText,
  Filter,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  Navigation,
  RefreshCw,
  Search,
  Wrench,
} from "lucide-react"
import { toast } from "sonner"
import api from "@/lib/axios"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { WorkerMap } from "@/components/dashboard/worker-map"
import { formatStatusText } from "@/lib/utils"
import { usePreferences } from "@/lib/contexts/preferences-context"

interface ProjectHistory {
  project: {
    id: string
    name: string
    clientName: string
    status: string
    address: string
    latitude: number | null
    longitude: number | null
    radius: number
  }
  workers: Array<{
    workerId: string
    workerName: string
    workerEmail: string
    workerPhone: string
    sessions: number
    totalMinutes: number
    locationLogs: number
    firstSeen: string | null
    lastSeen: string | null
  }>
  workSessions: Array<{
    id: string
    workerId: string
    workerName: string
    workerEmail: string
    workType: string
    status: string
    checkInTime: string
    checkOutTime: string | null
    duration: number | null
    recentLocations: Array<{ id: string; latitude: number; longitude: number; accuracy?: number; timestamp: string }>
  }>
  locationLogs: Array<{
    id: string
    workerId: string
    workerName: string
    workerEmail: string
    workSessionId: string | null
    projectId?: string | null
    projectName?: string | null
    latitude: number
    longitude: number
    accuracy?: number
    altitude?: number
    speed?: number
    heading?: number
    timestamp: string
    createdAt?: string
  }>
}

interface WorkerActivity {
  activityLogs: Array<{ id: string; action: string; description: string; timestamp: string; userId: string; userName: string; userEmail: string }>
  maintenanceRecords: Array<{ id: string; title: string; equipmentName: string; status: string; checkInTime: string | null; completedDate: string | null; assignedWorkerName: string; completionNotes?: string }>
  serviceCallAssignments: Array<{ id: string; machineName: string; clientName: string; technicianId: string; technicianName: string; technicianEmail: string; checkInTime: string | null; completedAt: string | null; status: string; purpose: string | null; notes: string | null }>
  amcAssignments: Array<{ id: string; contractNo: string; quarter: string; completedAt: string | null; notes: string }>
}

type WorkerLocationLog = ProjectHistory["locationLogs"][number]


const formatTimeAgo = (timestamp: string) => {
  const diffMs = Date.now() - new Date(timestamp).getTime()
  const h = Math.floor(diffMs / 3600000)
  const m = Math.floor((diffMs % 3600000) / 60000)
  if (h > 0) return `${h}h ${m}m ago`
  if (m > 0) return `${m}m ago`
  return "Just now"
}

const getEventIcon = (type: string) => {
  if (type.includes("check_in") || type.includes("arrived")) return <LogIn className="h-5 w-5 text-green-600 dark:text-green-400" />
  if (type.includes("check_out") || type.includes("left")) return <LogOut className="h-5 w-5 text-red-600 dark:text-red-400" />
  if (type.includes("task")) return <CheckCircle className="h-5 w-5 text-blue-600 dark:text-blue-400" />
  if (type.startsWith("maintenance")) return <Wrench className="h-5 w-5 text-orange-500 dark:text-orange-400" />
  if (type.startsWith("service")) return <FileText className="h-5 w-5 text-purple-600 dark:text-purple-400" />
  if (type === "amc") return <CheckCircle className="h-5 w-5 text-teal-600 dark:text-teal-400" />
  return <Activity className="h-5 w-5 text-gray-600 dark:text-muted-foreground" />
}

const getEventBadge = (type: string) => {
  if (type.includes("check_in") || type.includes("arrived")) return <Badge className="bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-400">Check In</Badge>
  if (type.includes("check_out") || type.includes("left")) return <Badge className="bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-400">Check Out</Badge>
  if (type.includes("task")) return <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-400">Task Update</Badge>
  if (type === "maintenance_start") return <Badge className="bg-orange-100 text-orange-800 dark:bg-orange-500/15 dark:text-orange-400">Maintenance Started</Badge>
  if (type === "maintenance_done") return <Badge className="bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-400">Maintenance Done</Badge>
  if (type === "service_start") return <Badge className="bg-purple-100 text-purple-800 dark:bg-purple-500/15 dark:text-purple-400">Service Call Started</Badge>
  if (type === "service_done") return <Badge className="bg-purple-100 text-purple-800 dark:bg-purple-500/15 dark:text-purple-400">Service Call Done</Badge>
  if (type === "amc") return <Badge className="bg-teal-100 text-teal-800 dark:bg-teal-500/15 dark:text-teal-400">AMC Completed</Badge>
  return <Badge className="bg-gray-100 text-gray-800 dark:bg-muted dark:text-muted-foreground">{formatStatusText(type)}</Badge>
}

export default function WorkerSiteWorkerHistoryPage() {
  const { formatDateTime } = usePreferences()
  const params = useParams<{ id: string; workerId: string }>()
  const searchParams = useSearchParams()
  const router = useRouter()
  const [history, setHistory] = useState<ProjectHistory | null>(null)
  const [workerActivity, setWorkerActivity] = useState<WorkerActivity | null>(null)
  const [trackingLocationLogs, setTrackingLocationLogs] = useState<WorkerLocationLog[]>([])
  const [loading, setLoading] = useState(true)
  const [activityLoading, setActivityLoading] = useState(true)
  const [error, setError] = useState("")
  const [activeTab, setActiveTab] = useState("activity")
  const [search, setSearch] = useState("")
  const [feedFilter, setFeedFilter] = useState("all")

  const loadHistory = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const query = new URLSearchParams()
      const from = searchParams.get("from")
      const to = searchParams.get("to")
      if (from) query.set("from", from)
      if (to) query.set("to", to)
      query.set("workerId", params.workerId)
      const res = await api.get(`/api/admin/worker-sites/${params.id}/history?${query.toString()}`, { suppressErrorToast: true } as any)
      setHistory(res.data.data)
    } catch (err: any) {
      const message = err.response?.data?.error || "Failed to load worker history"
      setError(message)
      toast.error(message)
    } finally {
      setLoading(false)
    }
  }, [params.id, params.workerId, searchParams])

  const loadWorkerActivity = useCallback(async () => {
    setActivityLoading(true)
    try {
      const res = await api.get(`/api/admin/workers/${params.workerId}/activity`, { suppressErrorToast: true } as any)
      if (res.data.success) setWorkerActivity(res.data.data)
    } catch {
      setWorkerActivity(null)
    } finally {
      setActivityLoading(false)
    }
  }, [params.workerId])

  const loadTrackingLocationLogs = useCallback(async () => {
    try {
      const query = new URLSearchParams()
      const from = searchParams.get("from")
      const to = searchParams.get("to")
      query.set("workerId", params.workerId)
      query.set("limit", "1000")
      if (from) query.set("from", `${from}T00:00:00.000Z`)
      if (to) query.set("to", `${to}T23:59:59.999Z`)
      const res = await api.get(`/api/dashboard/tracking/location-logs?${query.toString()}`, { suppressErrorToast: true } as any)
      if (res.data.success) setTrackingLocationLogs(res.data.data || [])
    } catch {
      setTrackingLocationLogs([])
    }
  }, [params.workerId, searchParams])

  useEffect(() => { loadHistory() }, [loadHistory])
  useEffect(() => { loadWorkerActivity() }, [loadWorkerActivity])
  useEffect(() => { loadTrackingLocationLogs() }, [loadTrackingLocationLogs])

  const worker = useMemo(() => history?.workers.find((item) => item.workerId === params.workerId) || null, [history, params.workerId])
  const fallbackWorker = useMemo(() => {
    if (worker) return null
    const locationLog = trackingLocationLogs.find((log) => log.workerId === params.workerId) || history?.locationLogs.find((log) => log.workerId === params.workerId)
    const activityLog = workerActivity?.activityLogs.find((log) => log.userId === params.workerId)
    const maintenance = workerActivity?.maintenanceRecords.find((record) => record.assignedWorkerName)
    const service = workerActivity?.serviceCallAssignments.find((assignment) => assignment.technicianId === params.workerId)
    const name = locationLog?.workerName || activityLog?.userName || maintenance?.assignedWorkerName || service?.technicianName || "Associates Details"
    const email = locationLog?.workerEmail || activityLog?.userEmail || service?.technicianEmail || ""

    return {
      workerId: params.workerId,
      workerName: name,
      workerEmail: email,
      workerPhone: "",
      sessions: 0,
      totalMinutes: 0,
      locationLogs: 0,
      firstSeen: null,
      lastSeen: null,
    }
  }, [worker, history, workerActivity, trackingLocationLogs, params.workerId])
  const displayWorker = worker || fallbackWorker
  const workerSessions = useMemo(() => {
    if (!history) return []
    return history.workSessions
      .filter((session) => session.workerId === params.workerId)
      .sort((a, b) => new Date(b.checkInTime).getTime() - new Date(a.checkInTime).getTime())
  }, [history, params.workerId])
  const latestSession = workerSessions[0]
  const isActive = !!latestSession && (!latestSession.checkOutTime || latestSession.status === "active")
  const workerLocations = useMemo(() => {
    const logsById = new Map<string, WorkerLocationLog>()
    history?.locationLogs.forEach((log) => logsById.set(log.id, log))
    trackingLocationLogs.forEach((log) => logsById.set(log.id, log))
    return Array.from(logsById.values())
      .filter((log) => log.workerId === params.workerId)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
  }, [history, trackingLocationLogs, params.workerId])

  const unifiedFeed = useMemo(() => {
    if (!workerActivity) return []
    type FeedItem = { id: string; type: string; timestamp: string; workerName: string; description: string; subText: string }
    const events: FeedItem[] = []
    workerActivity.activityLogs.forEach((log) => events.push({ id: log.id, type: log.action, timestamp: String(log.timestamp), workerName: log.userName, description: log.description || log.action, subText: "" }))
    workerActivity.maintenanceRecords.filter((r) => r.checkInTime).forEach((r) => events.push({ id: `ms-${r.id}`, type: "maintenance_start", timestamp: String(r.checkInTime), workerName: r.assignedWorkerName, description: `Started maintenance: ${r.title}`, subText: r.equipmentName }))
    workerActivity.maintenanceRecords.filter((r) => r.completedDate).forEach((r) => events.push({ id: `md-${r.id}`, type: "maintenance_done", timestamp: String(r.completedDate), workerName: r.assignedWorkerName, description: `Completed maintenance: ${r.title}`, subText: r.completionNotes || r.equipmentName }))
    workerActivity.serviceCallAssignments.filter((a) => a.checkInTime).forEach((a) => events.push({ id: `ss-${a.id}`, type: "service_start", timestamp: String(a.checkInTime), workerName: a.technicianName, description: `Started service: ${a.machineName}${a.purpose ? ` - ${a.purpose}` : ""}`, subText: a.clientName }))
    workerActivity.serviceCallAssignments.filter((a) => a.completedAt).forEach((a) => events.push({ id: `sd-${a.id}`, type: "service_done", timestamp: String(a.completedAt), workerName: a.technicianName, description: `Completed service: ${a.machineName}`, subText: a.notes || a.clientName }))
    workerActivity.amcAssignments.filter((a) => a.completedAt).forEach((a) => events.push({ id: `amc-${a.id}`, type: "amc", timestamp: String(a.completedAt), workerName: displayWorker?.workerName || "", description: `AMC Completed: Contract ${a.contractNo} - ${a.quarter}`, subText: a.notes || "" }))
    return events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
  }, [workerActivity, displayWorker])

  const filteredFeed = useMemo(() => {
    const term = search.toLowerCase()
    return unifiedFeed.filter((event) => {
      const matchesFilter =
        feedFilter === "all" ||
        (feedFilter === "check_in" && (event.type.includes("check_in") || event.type.includes("arrived"))) ||
        (feedFilter === "check_out" && (event.type.includes("check_out") || event.type.includes("left"))) ||
        (feedFilter === "task" && event.type.includes("task")) ||
        (feedFilter === "maintenance" && event.type.startsWith("maintenance")) ||
        (feedFilter === "service" && event.type.startsWith("service")) ||
        (feedFilter === "amc" && event.type === "amc")
      const matchesSearch = !term || event.workerName.toLowerCase().includes(term) || event.description.toLowerCase().includes(term) || event.subText.toLowerCase().includes(term)
      return matchesFilter && matchesSearch
    })
  }, [unifiedFeed, feedFilter, search])

  const mapData = useMemo(() => {
    if (!history || !displayWorker) return null
    const latestLocation = [...workerLocations].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())[0]
    const projectCoordinates = history.project.latitude !== null && history.project.longitude !== null
      ? { lat: history.project.latitude, lng: history.project.longitude }
      : null
    const workerCoordinates = latestLocation
      ? { lat: latestLocation.latitude, lng: latestLocation.longitude }
      : latestSession?.recentLocations?.[0]
        ? { lat: latestSession.recentLocations[0].latitude, lng: latestSession.recentLocations[0].longitude }
        : null
    const mapWorker = {
      id: displayWorker.workerId,
      name: displayWorker.workerName,
      status: isActive ? ("on_site" as const) : ("offline" as const),
      currentProject: history.project.name,
      location: history.project.address,
      lastUpdate: latestLocation?.timestamp || displayWorker.lastSeen,
      coordinates: workerCoordinates,
      checkInTime: latestSession?.checkInTime || null,
    }
    const project = {
      id: history.project.id,
      name: history.project.name,
      address: history.project.address,
      coordinates: projectCoordinates,
      activeWorkers: isActive ? 1 : 0,
      geofence: { radius: history.project.radius },
    }
    const selectedProject = {
      ...project,
      activeWorkerCount: isActive ? 1 : 0,
      activeWorkSessions: isActive && latestSession ? [{
        workerId: displayWorker.workerId,
        workerName: displayWorker.workerName,
        workerEmail: displayWorker.workerEmail,
        status: latestSession.status,
        checkInTime: latestSession.checkInTime,
        checkOutTime: latestSession.checkOutTime,
        workType: latestSession.workType,
        lastLocation: latestLocation ? { latitude: latestLocation.latitude, longitude: latestLocation.longitude, timestamp: latestLocation.timestamp } : null,
      }] : [],
      status: history.project.status,
    }
    return {
      workers: [mapWorker],
      projects: [project],
      projectsWithWorkers: [selectedProject],
      locationLogs: workerLocations.map((log) => ({
        ...log,
        projectId: log.projectId || history.project.id,
        projectName: log.projectName || history.project.name,
        workSessionId: log.workSessionId || "",
        accuracy: log.accuracy ?? null,
        altitude: log.altitude ?? null,
        speed: log.speed ?? null,
        heading: log.heading ?? null,
        createdAt: log.createdAt || log.timestamp,
      })),
      selectedProject,
    }
  }, [history, displayWorker, workerLocations, latestSession, isActive])

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <Button variant="outline" size="icon" onClick={() => router.push(`/worker-sites/${params.id}/history`)}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-foreground">
              {displayWorker?.workerName || "Associate Details"}
            </h1>
            <p className="text-sm text-gray-500 dark:text-muted-foreground mt-0.5">
              {history ? `${history.project.name} - ${history.project.address}` : "Loading associate history"}
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => { loadHistory(); loadWorkerActivity(); loadTrackingLocationLogs() }} disabled={loading || activityLoading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading || activityLoading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {error && <Alert><AlertDescription>{error}</AlertDescription></Alert>}

      {loading && !history ? (
        <Card>
          <CardContent className="p-10 text-center text-gray-500">
            <Loader2 className="h-8 w-8 animate-spin mx-auto mb-3 text-blue-600" />
            Loading associate details...
          </CardContent>
        </Card>
      ) : history && displayWorker ? (
        <>
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
            <TabsList className="flex w-full overflow-x-auto gap-1 py-1 justify-start">
              <TabsTrigger value="activity" className="flex whitespace-nowrap items-center gap-2 px-4 py-2">
                <Activity className="h-4 w-4" /> Associate Activity Logs
              </TabsTrigger>
              <TabsTrigger value="map" className="flex whitespace-nowrap items-center gap-2 px-4 py-2">
                <MapPin className="h-4 w-4" /> Live Location Map
              </TabsTrigger>
              <TabsTrigger value="locations" className="flex whitespace-nowrap items-center gap-2 px-4 py-2">
                <Navigation className="h-4 w-4" /> Location Logs
              </TabsTrigger>
            </TabsList>

            <TabsContent value="activity">
              <Card className="shadow-lg border-0 bg-gradient-to-br from-white to-purple-50/30 dark:from-card dark:to-card">
                <CardHeader className="pb-4">
                  <CardTitle className="flex items-center gap-3 text-xl">
                    <div className="p-2 bg-purple-100 dark:bg-purple-500/20 rounded-lg">
                      <Activity className="h-6 w-6 text-purple-600" />
                    </div>
                    <div>
                      <span>Associate Activity Logs</span>
                      <div className="text-sm font-normal text-muted-foreground mt-0.5">
                        {displayWorker.workerName} - check-in, check-out, tasks, maintenance, AMC, service calls
                      </div>
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {unifiedFeed.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 mb-6">
                      {[
                        { key: "all", label: "Total", value: unifiedFeed.length, bg: "from-purple-50 to-purple-100 dark:from-purple-500/10 dark:to-purple-500/15", border: "border-purple-200 dark:border-purple-500/30", text: "text-purple-700 dark:text-purple-400", sub: "text-purple-600 dark:text-purple-300", icon: <Activity className="h-4 w-4 text-white" />, iconBg: "bg-purple-500" },
                        { key: "check_in", label: "Check In", value: unifiedFeed.filter(e => e.type.includes("check_in") || e.type.includes("arrived")).length, bg: "from-green-50 to-green-100 dark:from-green-500/10 dark:to-green-500/15", border: "border-green-200 dark:border-green-500/30", text: "text-green-700 dark:text-green-400", sub: "text-green-600 dark:text-green-300", icon: <LogIn className="h-4 w-4 text-white" />, iconBg: "bg-green-500" },
                        { key: "check_out", label: "Check Out", value: unifiedFeed.filter(e => e.type.includes("check_out") || e.type.includes("left")).length, bg: "from-red-50 to-red-100 dark:from-red-500/10 dark:to-red-500/15", border: "border-red-200 dark:border-red-500/30", text: "text-red-700 dark:text-red-400", sub: "text-red-600 dark:text-red-300", icon: <LogOut className="h-4 w-4 text-white" />, iconBg: "bg-red-500" },
                        { key: "task", label: "Task Update", value: unifiedFeed.filter(e => e.type.includes("task")).length, bg: "from-blue-50 to-blue-100 dark:from-blue-500/10 dark:to-blue-500/15", border: "border-blue-200 dark:border-blue-500/30", text: "text-blue-700 dark:text-blue-400", sub: "text-blue-600 dark:text-blue-300", icon: <CheckCircle className="h-4 w-4 text-white" />, iconBg: "bg-blue-500" },
                        { key: "maintenance", label: "Maintenance", value: unifiedFeed.filter(e => e.type.startsWith("maintenance")).length, bg: "from-orange-50 to-orange-100 dark:from-orange-500/10 dark:to-orange-500/15", border: "border-orange-200 dark:border-orange-500/30", text: "text-orange-700 dark:text-orange-400", sub: "text-orange-600 dark:text-orange-300", icon: <Wrench className="h-4 w-4 text-white" />, iconBg: "bg-orange-500" },
                        { key: "service", label: "Service Call", value: unifiedFeed.filter(e => e.type.startsWith("service")).length, bg: "from-purple-50 to-purple-100 dark:from-purple-500/10 dark:to-purple-500/15", border: "border-purple-200 dark:border-purple-500/30", text: "text-purple-700 dark:text-purple-400", sub: "text-purple-600 dark:text-purple-300", icon: <FileText className="h-4 w-4 text-white" />, iconBg: "bg-purple-500" },
                        { key: "amc", label: "AMC", value: unifiedFeed.filter(e => e.type === "amc").length, bg: "from-teal-50 to-teal-100 dark:from-teal-500/10 dark:to-teal-500/15", border: "border-teal-200 dark:border-teal-500/30", text: "text-teal-700 dark:text-teal-400", sub: "text-teal-600 dark:text-teal-300", icon: <CheckCircle className="h-4 w-4 text-white" />, iconBg: "bg-teal-500" },
                      ].map((item) => (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => setFeedFilter(item.key)}
                          className={`text-center p-3 bg-gradient-to-br ${item.bg} rounded-xl border ${item.border} shadow-sm hover:shadow-md transition-shadow`}
                        >
                          <div className="flex items-center justify-center mb-1">
                            <div className={`p-1.5 ${item.iconBg} rounded-full`}>{item.icon}</div>
                          </div>
                          <div className={`text-2xl font-bold ${item.text}`}>{item.value}</div>
                          <div className={`text-[11px] font-medium ${item.sub}`}>{item.label}</div>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 mb-6 p-4 bg-gradient-to-r from-gray-50 to-purple-50 dark:from-card dark:to-card rounded-xl border border-gray-200 dark:border-border">
                    <div className="flex items-center gap-2">
                      <Filter className="h-4 w-4 text-gray-500 dark:text-muted-foreground" />
                      <Input placeholder="Search" value={search} onChange={(event) => setSearch(event.target.value)} className="w-48" />
                    </div>
                    <select
                      value={feedFilter}
                      onChange={(event) => setFeedFilter(event.target.value)}
                      className="text-sm border border-gray-300 dark:border-border rounded-lg px-3 py-1.5 bg-white dark:bg-background dark:text-foreground focus:ring-2 focus:ring-purple-500 min-w-[160px]"
                    >
                      <option value="all">Total Activities</option>
                      <option value="check_in">Check In</option>
                      <option value="check_out">Check Out</option>
                      <option value="task">Task Update</option>
                      <option value="maintenance">Maintenance</option>
                      <option value="service">Service Call</option>
                      <option value="amc">AMC</option>
                    </select>
                  </div>

                  <div className="space-y-4">
                    {activityLoading ? (
                      <div className="text-center py-10">
                        <Loader2 className="h-8 w-8 animate-spin text-purple-500 mx-auto mb-3" />
                        <p className="text-sm font-medium text-muted-foreground">Loading activity data...</p>
                      </div>
                    ) : filteredFeed.length === 0 ? (
                      <div className="text-center py-10 text-muted-foreground">
                        <Activity className="h-12 w-12 mx-auto mb-4 text-muted-foreground/40" />
                        <p className="text-lg font-medium">No activity found</p>
                        <p className="text-sm">Activity data will appear here when available</p>
                      </div>
                    ) : filteredFeed.map((event) => (
                      <div key={event.id} className="p-4 bg-white dark:bg-card rounded-lg border border-gray-200 dark:border-border shadow-sm hover:shadow-md transition-shadow">
                        <div className="flex items-start gap-4">
                          <div className="mt-1">{getEventIcon(event.type)}</div>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-start justify-between gap-3 mb-1">
                              <div>
                                <div className="flex items-center gap-2 mb-1">
                                  <h4 className="font-medium text-gray-900 dark:text-foreground">{event.workerName}</h4>
                                  {getEventBadge(event.type)}
                                </div>
                                <p className="text-sm text-gray-700 dark:text-muted-foreground">{formatStatusText(event.description)}</p>
                                {event.subText && <p className="text-xs text-gray-500 dark:text-muted-foreground/70 mt-0.5">{event.subText}</p>}
                              </div>
                              <div className="flex flex-col items-end gap-1">
                                <Badge className="bg-gray-100 text-gray-800 dark:bg-muted dark:text-muted-foreground">
                                  <Clock className="h-3 w-3 mr-1" />
                                  {formatTimeAgo(event.timestamp)}
                                </Badge>
                                <span className="text-xs text-gray-500 dark:text-muted-foreground/70">{formatDateTime(event.timestamp)}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="map">
              {mapData ? (
                <WorkerMap
                  workers={mapData.workers}
                  projects={mapData.projects}
                  projectsWithWorkers={mapData.projectsWithWorkers}
                  locationLogs={mapData.locationLogs}
                  selectedWorker={params.workerId}
                  onWorkerSelect={() => {}}
                  selectedProject={mapData.selectedProject}
                  showTrails
                />
              ) : (
                <Card>
                  <CardContent className="p-10 text-center text-gray-500">No map data found for this worker.</CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="locations">
              <Card className="shadow-lg border-0 bg-gradient-to-br from-white to-blue-50/30 dark:from-card dark:to-card">
                <CardHeader>
                  <CardTitle>Location Logs - {displayWorker.workerName}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="border rounded-lg overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Associate</TableHead>
                          <TableHead>Project</TableHead>
                          <TableHead>Timestamp</TableHead>
                          <TableHead>Coordinates</TableHead>
                          <TableHead>Accuracy</TableHead>
                          <TableHead className="text-right">Map</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {workerLocations.length === 0 ? (
                          <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">No location logs found</TableCell></TableRow>
                        ) : workerLocations.map((log) => (
                          <TableRow key={log.id}>
                            <TableCell>
                              <div className="font-medium">{log.workerName}</div>
                              <div className="text-xs text-muted-foreground">{log.workerEmail}</div>
                            </TableCell>
                            <TableCell>{log.projectName || "No Project"}</TableCell>
                            <TableCell>{formatDateTime(log.timestamp)}</TableCell>
                            <TableCell className="font-mono text-sm">
                              <div>{log.latitude.toFixed(6)}</div>
                              <div>{log.longitude.toFixed(6)}</div>
                            </TableCell>
                            <TableCell>{log.accuracy ? `${log.accuracy.toFixed(0)}m` : "-"}</TableCell>
                            <TableCell className="text-right">
                              <Button variant="outline" size="sm" onClick={() => window.open(`https://www.google.com/maps?q=${log.latitude},${log.longitude}`, "_blank")}>
                                <Navigation className="h-4 w-4 mr-2" />
                                View
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      ) : (
        <Card>
          <CardContent className="p-10 text-center text-gray-500">Associate not found for this site/date range.</CardContent>
        </Card>
      )}
    </div>
  )
}
