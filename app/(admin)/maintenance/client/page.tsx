"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import { useSearchParams, useRouter } from "next/navigation"
import api from "@/lib/axios"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import {
  ArrowLeft, Users, Mail, Phone, Wrench, Calendar,
  CheckCircle, Clock, AlertTriangle, Search, Building2,
  ChevronRight, Package, Tag, Layers, Eye,
} from "lucide-react"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { MaintenanceDetailsDialog } from "@/components/maintenance"
import { AssignWorkerDialog } from "@/components/maintenance/assign-worker-dialog"
import { ScrollableTable } from "@/components/ui/scrollable-table"

// ─── Types ────────────────────────────────────────────────────────────────────

type Screen = "clients" | "projects" | "items" | "maintenance"

interface ClientSummary {
  clientId: string | null
  clientName: string
  clientEmail: string | null
  clientPhone: string | null
  totalProjects: number
  pendingMaintenanceCount: number
  overdueCount: number
}

interface ProjectSummary {
  projectId: string
  projectName: string
  projectStatus: string
  installedItemsCount: number
  dueServicesCount: number
  overdueServicesCount: number
  totalPendingCount: number
}

interface MaintenanceRecord {
  id: string
  title: string
  scheduledDate: string | null
  completedDate: string | null
  status: string
  derivedStatus?: string
  isOverdue?: boolean
  daysOverdue?: number
  type: string
  priority: string
  notes: string | null
  cost: number | null
  serviceType: string | null
  assignedTo: string | null
}

interface InstalledItem {
  stockOutItemId: string
  stockOutId: string
  inventoryItemId: string | null
  itemName: string
  itemCategory: string | null
  quantity: number
  serialNumbers: string[]
  installationDate: string | null
  templateId: string | null
  templateName: string | null
  templateFrequency: string | null
  serviceType: string | null
  servicePrice: number | null
  nextServiceDate: string | null
  overallStatus: string
  totalRecords: number
  completedCount: number
  overdueCount: number
  maintenanceRecords: MaintenanceRecord[]
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function serviceTypeBadge(st: string | null) {
  switch (st) {
    case "paid": return { label: "Paid",  cls: "bg-blue-100 text-blue-700 border-blue-200" }
    case "amc":  return { label: "AMC",   cls: "bg-purple-100 text-purple-700 border-purple-200" }
    default:     return { label: "Free",  cls: "bg-gray-100 text-gray-600 border-gray-200" }
  }
}

function itemStatusBadge(status: string) {
  switch (status) {
    case "overdue":    return { label: "Overdue",   cls: "bg-red-100 text-red-700 border-red-200", icon: <AlertTriangle className="h-3 w-3" /> }
    case "due_soon":   return { label: "Due Soon",  cls: "bg-orange-100 text-orange-700 border-orange-200", icon: <Clock className="h-3 w-3" /> }
    case "ok":         return { label: "OK",        cls: "bg-green-100 text-green-700 border-green-200", icon: <CheckCircle className="h-3 w-3" /> }
    case "all_done":   return { label: "All Done",  cls: "bg-green-100 text-green-700 border-green-200", icon: <CheckCircle className="h-3 w-3" /> }
    case "no_template":return { label: "No Template",cls: "bg-gray-100 text-gray-500 border-gray-200", icon: null }
    default:           return { label: "Scheduled", cls: "bg-blue-100 text-blue-700 border-blue-200", icon: <Calendar className="h-3 w-3" /> }
  }
}

function maintenanceStatusBadge(status: string) {
  switch (status) {
    case "completed":   return { label: "Completed",   cls: "bg-green-100 text-green-700" }
    case "in_progress": return { label: "In Progress", cls: "bg-yellow-100 text-yellow-700" }
    case "overdue":     return { label: "Overdue",     cls: "bg-red-100 text-red-700" }
    case "cancelled":   return { label: "Cancelled",   cls: "bg-gray-100 text-gray-500" }
    default:            return { label: "Scheduled",   cls: "bg-blue-100 text-blue-700" }
  }
}

function FrequencyLabel({ freq }: { freq: string | null }) {
  if (!freq) return null
  const map: Record<string, string> = { daily: "Daily", weekly: "Weekly", monthly: "Monthly", quarterly: "Quarterly", yearly: "Yearly", custom: "Custom" }
  return <span className="text-xs text-muted-foreground">({map[freq] || freq})</span>
}

// ─── Skeleton rows ─────────────────────────────────────────────────────────

function TableSkeleton({ cols = 4 }: { cols?: number }) {
  return (
    <>
      {[1, 2, 3, 4].map(i => (
        <tr key={i} className="border-b">
          {Array.from({ length: cols }).map((_, j) => (
            <td key={j} className="px-4 py-3"><Skeleton className="h-4 w-full" /></td>
          ))}
        </tr>
      ))}
    </>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ClientMaintenancePage() {
  const router        = useRouter()
  const searchParams  = useSearchParams()
  const urlClientId   = searchParams.get("id")
  const urlClientName = decodeURIComponent(searchParams.get("name") || "")

  // Start at "projects" if a client is specified via URL, else show all clients
  const [screen, setScreen]         = useState<Screen>(() => (urlClientId || urlClientName) ? "projects" : "clients")
  const [selectedClient, setSelectedClient] = useState<ClientSummary | null>(null)
  const [selectedProject, setSelectedProject] = useState<ProjectSummary | null>(null)
  const [selectedItem, setSelectedItem]   = useState<InstalledItem | null>(null)

  const [clients, setClients]           = useState<ClientSummary[]>([])
  const [projects, setProjects]         = useState<ProjectSummary[]>([])
  const [installedItems, setInstalledItems] = useState<InstalledItem[]>([])

  const [loading, setLoading]   = useState(true)
  const [search, setSearch]     = useState("")

  const [viewId, setViewId]     = useState<string | null>(null)
  const [assignId, setAssignId] = useState<string | null>(null)

  const { formatDate } = useFormatting()

  // ── Fetch helpers ──────────────────────────────────────────────────────────

  const fetchClients = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api.get("/api/maintenance/client-view")
      if (res.data.success) setClients(res.data.data || [])
    } finally { setLoading(false) }
  }, [])

  const fetchProjects = useCallback(async (clientId: string | null, clientName: string) => {
    setLoading(true)
    try {
      if (clientId) {
        const res = await api.get(`/api/maintenance/client-view?clientId=${encodeURIComponent(clientId)}`)
        if (res.data.success) {
          const d = res.data.data
          setProjects(d?.projects || [])
          // Update selectedClient with real info from API (fixes blank name when landing via ?id=)
          setSelectedClient(prev => ({
            clientId:                d.clientId    || prev?.clientId    || null,
            clientName:              d.clientName  || prev?.clientName  || clientName,
            clientEmail:             d.clientEmail || prev?.clientEmail || null,
            clientPhone:             d.clientPhone || prev?.clientPhone || null,
            totalProjects:           d.projects?.length ?? prev?.totalProjects ?? 0,
            pendingMaintenanceCount: prev?.pendingMaintenanceCount ?? 0,
            overdueCount:            prev?.overdueCount ?? 0,
          }))
        }
      } else {
        // Fall back: fetch all clients and find by name
        const res = await api.get("/api/maintenance/client-view")
        if (res.data.success) {
          const match = (res.data.data as any[]).find(c => c.clientName === clientName)
          if (match) {
            setProjects(match.projects || [])
            setSelectedClient(match)
          }
        }
      }
    } finally { setLoading(false) }
  }, [])

  const fetchInstalledItems = useCallback(async (projectId: string) => {
    setLoading(true)
    try {
      const res = await api.get(`/api/maintenance/client-view?projectId=${encodeURIComponent(projectId)}`)
      if (res.data.success) setInstalledItems(res.data.data?.installedItems || [])
    } finally { setLoading(false) }
  }, [])

  // ── Initial load ───────────────────────────────────────────────────────────

  const didInit = useRef(false)
  useEffect(() => {
    if (didInit.current) return
    didInit.current = true
    if (urlClientId || urlClientName) {
      const stub: ClientSummary = {
        clientId:               urlClientId,
        clientName:             urlClientName,
        clientEmail:            null,
        clientPhone:            null,
        totalProjects:          0,
        pendingMaintenanceCount:0,
        overdueCount:           0,
      }
      setSelectedClient(stub)
      fetchProjects(urlClientId, urlClientName)
    } else {
      // No client specified — go back to main maintenance page (client list is shown there)
      router.replace("/maintenance")
    }
  }, [])

  // ── Navigation helpers ─────────────────────────────────────────────────────

  const goToClients = () => {
    router.push("/maintenance")
  }

  const selectClient = (c: ClientSummary) => {
    setSelectedClient(c)
    setSearch("")
    setScreen("projects")
    fetchProjects(c.clientId, c.clientName)
  }

  const selectProject = (p: ProjectSummary) => {
    setSelectedProject(p)
    setSearch("")
    setScreen("items")
    fetchInstalledItems(p.projectId)
  }

  const selectItem = (item: InstalledItem) => {
    setSelectedItem(item)
    setSearch("")
    setScreen("maintenance")
  }

  const goBack = () => {
    setSearch("")
    if (screen === "maintenance") { setScreen("items"); setSelectedItem(null) }
    else if (screen === "items")  { setScreen("projects"); setSelectedProject(null) }
    else if (screen === "projects") { router.push("/maintenance") }
  }

  const refresh = () => {
    if (screen === "maintenance" && selectedProject) fetchInstalledItems(selectedProject.projectId)
    else if (screen === "items" && selectedProject) fetchInstalledItems(selectedProject.projectId)
    else if (screen === "projects" && selectedClient) fetchProjects(selectedClient.clientId, selectedClient.clientName)
  }

  // ── Breadcrumb ─────────────────────────────────────────────────────────────

  const Breadcrumb = () => (
    <div className="flex items-center gap-1 text-sm text-muted-foreground mb-4 flex-wrap">
      <span
        className="cursor-pointer hover:text-foreground font-medium"
        onClick={goToClients}
      >
        Maintenance
      </span>
      {(screen === "projects" || screen === "items" || screen === "maintenance") && selectedClient && (
        <>
          <ChevronRight className="h-3.5 w-3.5" />
          <span
            className={screen !== "projects" ? "cursor-pointer hover:text-foreground font-medium" : "font-semibold text-foreground"}
            onClick={screen !== "projects" ? () => { setScreen("projects"); setSelectedItem(null); setSelectedProject(null); setSearch(""); fetchProjects(selectedClient.clientId, selectedClient.clientName) } : undefined}
          >
            {selectedClient.clientName}
          </span>
        </>
      )}
      {(screen === "items" || screen === "maintenance") && selectedProject && (
        <>
          <ChevronRight className="h-3.5 w-3.5" />
          <span
            className={screen !== "items" ? "cursor-pointer hover:text-foreground font-medium" : "font-semibold text-foreground"}
            onClick={screen !== "items" ? () => { setScreen("items"); setSelectedItem(null); setSearch(""); fetchInstalledItems(selectedProject.projectId) } : undefined}
          >
            {selectedProject.projectName}
          </span>
        </>
      )}
      {screen === "maintenance" && selectedItem && (
        <>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-semibold text-foreground">{selectedItem.itemName}</span>
        </>
      )}
    </div>
  )

  // ─── Screen 1: All Clients ─────────────────────────────────────────────────

  if (screen === "clients") {
    const filtered = clients.filter(c => {
      if (!search) return true
      const q = search.toLowerCase()
      return c.clientName.toLowerCase().includes(q) || c.clientEmail?.toLowerCase().includes(q) || c.clientPhone?.includes(q)
    })

    return (
      <div className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => router.push("/maintenance")}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold">Client Maintenance</h1>
                <PageInfoTooltip pageKey="maintenance" />
              </div>
              <p className="text-muted-foreground text-sm mt-0.5">Select a client to view their installed items and service schedule</p>
            </div>
          </div>
        </div>

        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search clients…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1,2,3].map(i => <Card key={i}><CardContent className="p-4"><Skeleton className="h-14 w-full" /></CardContent></Card>)}
          </div>
        ) : filtered.length === 0 ? (
          <Card><CardContent className="py-16 text-center text-muted-foreground">
            <Users className="h-12 w-12 mx-auto mb-3 opacity-30" />
            <p className="font-medium">No clients with maintenance data found</p>
          </CardContent></Card>
        ) : (
          <ScrollableTable>
          <div className="rounded-md border overflow-hidden">
            <table className="w-full text-sm min-w-[900px]">
              <thead className="bg-muted/50 border-b">
                <tr>
                  <th className="text-left px-4 py-3 font-medium">Client</th>
                  <th className="text-center px-4 py-3 font-medium">Projects</th>
                  <th className="text-center px-4 py-3 font-medium">Pending Services</th>
                  <th className="text-center px-4 py-3 font-medium">Overdue</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {filtered.map(c => {
                  const key = c.clientId || c.clientName
                  return (
                    <tr key={key} className="border-b hover:bg-muted/30 cursor-pointer transition-colors" onClick={() => selectClient(c)}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-full bg-purple-100 flex items-center justify-center flex-shrink-0">
                            <Users className="h-4 w-4 text-purple-600" />
                          </div>
                          <div>
                            <p className="font-medium">{c.clientName}</p>
                            <div className="flex items-center gap-3 mt-0.5">
                              {c.clientEmail && <span className="text-xs text-muted-foreground flex items-center gap-1"><Mail className="h-3 w-3" />{c.clientEmail}</span>}
                              {c.clientPhone && <span className="text-xs text-muted-foreground flex items-center gap-1"><Phone className="h-3 w-3" />{c.clientPhone}</span>}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="inline-flex items-center justify-center h-7 w-7 rounded-full bg-blue-100 text-blue-700 text-xs font-semibold">{c.totalProjects}</span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="inline-flex items-center justify-center h-7 min-w-7 px-2 rounded-full bg-yellow-100 text-yellow-700 text-xs font-semibold">{c.pendingMaintenanceCount}</span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        {c.overdueCount > 0 ? (
                          <span className="inline-flex items-center justify-center h-7 min-w-7 px-2 rounded-full bg-red-100 text-red-700 text-xs font-semibold">{c.overdueCount}</span>
                        ) : <span className="text-green-600 text-xs font-medium">—</span>}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button size="sm" variant="ghost" onClick={() => selectClient(c)}>
                          View <ChevronRight className="h-3.5 w-3.5 ml-1" />
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          </ScrollableTable>
        )}
      </div>
    )
  }

  // ─── Screen 2: Projects for Selected Client ────────────────────────────────

  if (screen === "projects") {
    const filtered = projects.filter(p => !search || p.projectName.toLowerCase().includes(search.toLowerCase()))

    return (
      <div className="p-6 space-y-4 relative">
        <Breadcrumb />
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={goBack} className="h-8 w-8 p-0 flex-shrink-0">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-full bg-purple-100 flex items-center justify-center flex-shrink-0">
              <Users className="h-5 w-5 text-purple-600" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-bold leading-tight">
                {selectedClient?.clientName || "Client Projects"}
              </h1>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5">
                {selectedClient?.clientEmail && (
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Mail className="h-3 w-3" />{selectedClient.clientEmail}
                  </span>
                )}
                {selectedClient?.clientPhone && (
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Phone className="h-3 w-3" />{selectedClient.clientPhone}
                  </span>
                )}
                <span className="text-xs text-muted-foreground">Select a project to view installed items</span>
              </div>
            </div>
          </div>
        </div>

        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search projects…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>

        {loading ? (
          <div className="rounded-md border"><table className="w-full"><tbody><TableSkeleton cols={4} /></tbody></table></div>
        ) : filtered.length === 0 ? (
          <Card><CardContent className="py-16 text-center text-muted-foreground">
            <Building2 className="h-12 w-12 mx-auto mb-3 opacity-30" />
            <p className="font-medium">No projects found for this client</p>
          </CardContent></Card>
        ) : (
          <ScrollableTable>
          <div className="rounded-md border overflow-hidden">
            <table className="w-full text-sm min-w-[900px]">
              <thead className="bg-muted/50 border-b">
                <tr>
                  <th className="text-left px-4 py-3 font-medium">Project</th>
                  <th className="text-center px-4 py-3 font-medium">Installed Items</th>
                  <th className="text-center px-4 py-3 font-medium">Due Services</th>
                  <th className="text-center px-4 py-3 font-medium">Overdue</th>
                  <th className="text-center px-4 py-3 font-medium">Total Pending</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {filtered.map(p => (
                  <tr key={p.projectId} className="border-b hover:bg-muted/30 cursor-pointer transition-colors" onClick={() => selectProject(p)}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                          <Building2 className="h-4 w-4 text-blue-600" />
                        </div>
                        <div>
                          <p className="font-medium">{p.projectName}</p>
                          <span className="text-xs text-muted-foreground">
                            {p.projectStatus.split("_").map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700">
                        <Package className="h-3.5 w-3.5" />{p.installedItemsCount}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {p.dueServicesCount > 0 ? (
                        <span className="inline-flex items-center justify-center h-7 min-w-7 px-2 rounded-full bg-orange-100 text-orange-700 text-xs font-semibold">{p.dueServicesCount}</span>
                      ) : <span className="text-green-600 text-xs">—</span>}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {p.overdueServicesCount > 0 ? (
                        <span className="inline-flex items-center justify-center h-7 min-w-7 px-2 rounded-full bg-red-100 text-red-700 text-xs font-semibold">{p.overdueServicesCount}</span>
                      ) : <span className="text-green-600 text-xs">—</span>}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="text-sm text-muted-foreground">{p.totalPendingCount}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="ghost" onClick={() => selectProject(p)}>
                        View Items <ChevronRight className="h-3.5 w-3.5 ml-1" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </ScrollableTable>
        )}
      </div>
    )
  }

  // ─── Screen 3: Installed Items ─────────────────────────────────────────────

  if (screen === "items") {
    const filtered = installedItems.filter(item => {
      if (!search) return true
      const q = search.toLowerCase()
      return item.itemName.toLowerCase().includes(q) || item.itemCategory?.toLowerCase().includes(q)
    }).sort((a, b) => {
      if (a.overallStatus === "overdue" && b.overallStatus !== "overdue") return -1
      if (a.overallStatus !== "overdue" && b.overallStatus === "overdue") return 1
      return (a.nextServiceDate ? new Date(a.nextServiceDate).getTime() : Number.MAX_SAFE_INTEGER)
        - (b.nextServiceDate ? new Date(b.nextServiceDate).getTime() : Number.MAX_SAFE_INTEGER)
    })

    return (
      <div className="p-6 space-y-4 relative">
        <Breadcrumb />
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={goBack} className="h-8 w-8 p-0">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <Building2 className="h-5 w-5 text-blue-600" />
              {selectedProject?.projectName}
            </h1>
            <p className="text-muted-foreground text-sm">Installed items from stock-out — click an item to view service schedule</p>
          </div>
        </div>

        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search items…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>

        {loading ? (
          <div className="rounded-md border"><table className="w-full"><tbody><TableSkeleton cols={6} /></tbody></table></div>
        ) : filtered.length === 0 ? (
          <Card><CardContent className="py-16 text-center text-muted-foreground">
            <Package className="h-12 w-12 mx-auto mb-3 opacity-30" />
            <p className="font-medium">No installed items found</p>
            <p className="text-sm mt-1">Items appear here after stock-out is recorded for this project</p>
          </CardContent></Card>
        ) : (
          <ScrollableTable>
          <div className="rounded-md border overflow-hidden">
            <table className="w-full text-sm min-w-[900px]">
              <thead className="bg-muted/50 border-b">
                <tr>
                  <th className="text-left px-4 py-3 font-medium">Item</th>
                  <th className="text-left px-4 py-3 font-medium">Installed Date</th>
                  <th className="text-left px-4 py-3 font-medium">Service Type</th>
                  <th className="text-left px-4 py-3 font-medium">Template</th>
                  <th className="text-left px-4 py-3 font-medium">Next Service</th>
                  <th className="text-left px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {filtered.map(item => {
                  const st = serviceTypeBadge(item.serviceType)
                  const { label: statusLabel, cls: statusCls, icon: statusIcon } = itemStatusBadge(item.overallStatus)
                  return (
                    <tr key={item.stockOutItemId} className={`border-b hover:bg-muted/30 cursor-pointer transition-colors ${item.overallStatus === "overdue" ? "bg-red-50/40" : ""}`} onClick={() => selectItem(item)}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                            <Wrench className="h-4 w-4 text-green-600" />
                          </div>
                          <div>
                            <p className="font-medium">{item.itemName}</p>
                            <div className="flex items-center gap-2 mt-0.5">
                              {item.itemCategory && <span className="text-xs text-muted-foreground">{item.itemCategory}</span>}
                              <span className="text-xs text-muted-foreground">Qty: {item.quantity}</span>
                              {item.serialNumbers.length > 0 && (
                                <span className="text-xs text-muted-foreground">S/N: {item.serialNumbers.slice(0,2).join(", ")}{item.serialNumbers.length > 2 ? "…" : ""}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1 text-sm">
                          <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                          {item.installationDate ? formatDate(new Date(item.installationDate)) : "—"}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${st.cls}`}>
                          <Tag className="h-3 w-3 mr-1" />{st.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {item.templateName ? (
                          <div>
                            <p className="text-sm font-medium">{item.templateName}</p>
                            <FrequencyLabel freq={item.templateFrequency} />
                          </div>
                        ) : <span className="text-xs text-muted-foreground">No template</span>}
                      </td>
                      <td className="px-4 py-3">
                        {item.nextServiceDate ? (
                          <div className="flex items-center gap-1 text-sm">
                            <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                            {formatDate(new Date(item.nextServiceDate))}
                          </div>
                        ) : <span className="text-xs text-muted-foreground">—</span>}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${statusCls}`}>
                          {statusIcon}{statusLabel}
                        </span>
                        {item.overdueCount > 0 && (
                          <p className="text-xs text-red-600 mt-1">{item.overdueCount} pending overdue service{item.overdueCount > 1 ? "s" : ""}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button size="sm" variant="ghost" onClick={() => selectItem(item)}>
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          </ScrollableTable>
        )}
      </div>
    )
  }

  // ─── Screen 4: Maintenance Timeline for Selected Item ─────────────────────

  if (screen === "maintenance" && selectedItem) {
    // Always read from fresh installedItems after refresh; fall back to selectedItem snapshot
    const currentItem = installedItems.find(i => i.stockOutItemId === selectedItem.stockOutItemId) || selectedItem
    const st = serviceTypeBadge(currentItem.serviceType)
    const records = [...currentItem.maintenanceRecords].sort((a, b) => {
      if (a.isOverdue && !b.isOverdue) return -1
      if (!a.isOverdue && b.isOverdue) return 1
      return (a.scheduledDate ? new Date(a.scheduledDate).getTime() : Number.MAX_SAFE_INTEGER)
        - (b.scheduledDate ? new Date(b.scheduledDate).getTime() : Number.MAX_SAFE_INTEGER)
    })

    return (
      <div className="p-6 space-y-4 relative">
        <Breadcrumb />
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={goBack} className="h-8 w-8 p-0">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <Wrench className="h-5 w-5 text-green-600" />
              {selectedItem.itemName}
            </h1>
            <p className="text-muted-foreground text-sm">Maintenance schedule &amp; history for this installed item</p>
          </div>
        </div>

        {/* Item summary card */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card><CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-1">Service Type</p>
            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${st.cls}`}>
              <Tag className="h-3 w-3 mr-1" />{st.label}
            </span>
            {currentItem.servicePrice ? <p className="text-xs text-muted-foreground mt-1">₹{currentItem.servicePrice.toLocaleString()}</p> : null}
          </CardContent></Card>
          <Card><CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-1">Installed Date</p>
            <p className="text-sm font-medium">{currentItem.installationDate ? formatDate(new Date(currentItem.installationDate)) : "—"}</p>
          </CardContent></Card>
          <Card><CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-1">Template</p>
            <p className="text-sm font-medium">{currentItem.templateName || "—"}</p>
            <FrequencyLabel freq={currentItem.templateFrequency} />
          </CardContent></Card>
          <Card><CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-1">Progress</p>
            <p className="text-sm font-medium">{currentItem.completedCount} / {currentItem.totalRecords} completed</p>
            {currentItem.overdueCount > 0 && (
              <p className="text-xs text-red-600 mt-0.5">{currentItem.overdueCount} overdue</p>
            )}
          </CardContent></Card>
        </div>

        {/* Maintenance records table */}
        {records.length === 0 ? (
          <Card><CardContent className="py-12 text-center text-muted-foreground">
            <Layers className="h-10 w-10 mx-auto mb-3 opacity-30" />
            <p className="font-medium">No maintenance records yet</p>
            <p className="text-sm mt-1">Records are auto-created when a maintenance template is assigned</p>
          </CardContent></Card>
        ) : (
          <ScrollableTable>
          <div className="rounded-md border overflow-hidden">
            <table className="w-full text-sm min-w-[900px]">
              <thead className="bg-muted/50 border-b">
                <tr>
                  <th className="text-left px-4 py-3 font-medium">#</th>
                  <th className="text-left px-4 py-3 font-medium">Service Date</th>
                  <th className="text-left px-4 py-3 font-medium">Type</th>
                  <th className="text-left px-4 py-3 font-medium">Service</th>
                  <th className="text-left px-4 py-3 font-medium">Status</th>
                  <th className="text-left px-4 py-3 font-medium">Assigned</th>
                  <th className="px-4 py-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r, idx) => {
                  const { label: sLabel, cls: sCls } = maintenanceStatusBadge(r.derivedStatus || r.status)
                  const srv = serviceTypeBadge(r.serviceType)
                  const isActive = r.status !== "completed" && r.status !== "cancelled"
                  return (
                    <tr key={r.id} className={`border-b hover:bg-muted/30 transition-colors ${r.isOverdue ? "bg-red-50/40" : ""}`}>
                      <td className="px-4 py-3 text-muted-foreground font-mono text-xs">{idx + 1}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                          {r.scheduledDate ? formatDate(new Date(r.scheduledDate)) : "—"}
                        </div>
                        {r.completedDate && (
                          <p className="text-xs text-green-600 mt-0.5">Done: {formatDate(new Date(r.completedDate))}</p>
                        )}
                        {r.isOverdue && (
                          <p className="text-xs text-red-600 mt-0.5">{r.daysOverdue || 1} day{(r.daysOverdue || 1) > 1 ? "s" : ""} overdue</p>
                        )}
                      </td>
                      <td className="px-4 py-3 capitalize text-muted-foreground">{r.type || "—"}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${srv.cls}`}>
                          {srv.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${sCls}`}>
                          {sLabel}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{r.assignedTo || "—"}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setViewId(r.id)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          {isActive && (
                            <Button size="sm" variant="outline" className="text-xs h-7 px-2" onClick={() => setAssignId(r.id)}>
                              Assign
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          </ScrollableTable>
        )}

        {/* Dialogs */}
        {viewId && (
          <MaintenanceDetailsDialog
            maintenanceId={viewId}
            open={!!viewId}
            onOpenChange={open => { if (!open) setViewId(null) }}
            onSuccess={() => { setViewId(null); refresh() }}
            adminMode
          />
        )}
        {assignId && (
          <AssignWorkerDialog
            maintenanceId={assignId}
            open={!!assignId}
            onOpenChange={open => { if (!open) setAssignId(null) }}
            onSuccess={() => { setAssignId(null); refresh() }}
          />
        )}
      </div>
    )
  }

  // Fallback
  return null
}
