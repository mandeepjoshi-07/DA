"use client"

import React, { useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import api from "@/lib/axios"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Users, Mail, Phone, ArrowRight } from "lucide-react"

// ─── Types ────────────────────────────────────────────────────────────────────

interface ClientSummary {
  clientName: string
  clientEmail: string | null
  clientPhone: string | null
  clientId: string | null
  // pre-computed by API (Mode 1)
  totalProjects: number
  pendingMaintenanceCount: number
  overdueCount: number
  projects: {
    projectId: string
    projectName: string
    projectStatus: string
    items: {
      maintenanceId: string
      status: string
      derivedStatus?: string
      isOverdue?: boolean
      priority: string
      scheduledDate: string | null
      maintenanceTemplate: { serviceType?: string } | null
    }[]
  }[]
}

interface Props {
  filters?: {
    search?: string
    status?: string
    priority?: string
    type?: string
    serviceType?: string
  }
  onViewMaintenance?: (id: string) => void
  onEditMaintenance?: (id: string) => void
  onAssignWorker?: (id: string) => void
  onViewItemMaintenance?: (maintenanceId: string, itemMaintenanceId: string) => void
}

// ─── Component ────────────────────────────────────────────────────────────────

export function ClientGroupedMaintenance({ filters = {} }: Props) {
  const router = useRouter()
  const [clients, setClients] = useState<ClientSummary[]>([])
  const [isLoading, setIsLoading] = useState(true)

  // ── Fetch ──────────────────────────────────────────────────────────────────

  const fetchData = useCallback(async () => {
    setIsLoading(true)
    try {
      const res = await api.get("/api/maintenance/client-view")
      if (res.data.success) setClients(res.data.data || [])
    } catch (e) {
      console.error("Error fetching client maintenance:", e)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  // ── Client-side filtering ──────────────────────────────────────────────────

  const filtered = clients
    .map(client => {
      // Filter projects' items based on status, priority, serviceType, search
      const filteredProjects = client.projects
        .map(project => ({
          ...project,
          items: project.items.filter(item => {
            if (filters.status && filters.status !== "all" && (item.derivedStatus || item.status) !== filters.status) return false
            if (filters.priority && filters.priority !== "all" && item.priority !== filters.priority) return false
            if (filters.serviceType && filters.serviceType !== "all") {
              const st = item.maintenanceTemplate?.serviceType || "free"
              if (st !== filters.serviceType) return false
            }
            return true
          }),
        }))
        .filter(p => p.items.length > 0)

      // Search filter on client name / project name
      if (filters.search) {
        const q = filters.search.toLowerCase()
        const matchesClient =
          client.clientName?.toLowerCase().includes(q) ||
          client.clientEmail?.toLowerCase().includes(q) ||
          client.clientPhone?.includes(q)
        const matchesProject = filteredProjects.some(p => p.projectName.toLowerCase().includes(q))
        if (!matchesClient && !matchesProject) return null
      }

      return filteredProjects.length > 0 ? { ...client, projects: filteredProjects } : null
    })
    .filter(Boolean) as ClientSummary[]

  // ── Loading ────────────────────────────────────────────────────────────────

  if (isLoading) {
    return (
      <div className="rounded-md border overflow-hidden">
        <div className="bg-muted/50 border-b px-4 py-3"><Skeleton className="h-4 w-48" /></div>
        {[1, 2, 3].map(i => (
          <div key={i} className="border-b px-4 py-4 flex items-center gap-4">
            <Skeleton className="h-9 w-9 rounded-full flex-shrink-0" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-3 w-52" />
            </div>
            <Skeleton className="h-7 w-7 rounded-full" />
            <Skeleton className="h-7 w-7 rounded-full" />
            <Skeleton className="h-7 w-7 rounded-full" />
            <Skeleton className="h-7 w-16 rounded" />
          </div>
        ))}
      </div>
    )
  }

  if (filtered.length === 0) {
    return (
      <div className="rounded-md border py-16 text-center text-muted-foreground">
        <Users className="h-12 w-12 mx-auto mb-3 opacity-30" />
        <p className="font-medium">No client maintenance records found</p>
        <p className="text-sm mt-1">Maintenance records linked to projects will appear here</p>
      </div>
    )
  }

  // Check if any filter is active (affects whether we use API pre-computed stats)
  const hasActiveFilters = !!(
    (filters.status && filters.status !== "all") ||
    (filters.priority && filters.priority !== "all") ||
    (filters.serviceType && filters.serviceType !== "all") ||
    filters.search
  )

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="rounded-md border overflow-hidden">
      <table className="w-full text-sm">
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
          {filtered.map(client => {
            const allItems     = client.projects.flatMap(p => p.items)
            const totalRecords = hasActiveFilters ? allItems.length                                      : client.pendingMaintenanceCount
            const overdueCount = hasActiveFilters ? allItems.filter(i => i.isOverdue || (i.derivedStatus || i.status) === "overdue").length : client.overdueCount
            const projectCount = hasActiveFilters ? client.projects.length : client.totalProjects
            const clientKey    = client.clientId || client.clientName

            return (
              <tr
                key={clientKey}
                className="border-b hover:bg-muted/30 cursor-pointer transition-colors"
                onClick={() =>
                  router.push(
                    client.clientId
                      ? `/maintenance/client?id=${encodeURIComponent(client.clientId)}`
                      : `/maintenance/client?name=${encodeURIComponent(client.clientName)}`
                  )
                }
              >
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-full bg-purple-100 flex items-center justify-center flex-shrink-0">
                      <Users className="h-4 w-4 text-purple-600" />
                    </div>
                    <div>
                      <p className="font-medium">{client.clientName}</p>
                      <div className="flex items-center gap-3 mt-0.5">
                        {client.clientEmail && (
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Mail className="h-3 w-3" />{client.clientEmail}
                          </span>
                        )}
                        {client.clientPhone && (
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Phone className="h-3 w-3" />{client.clientPhone}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-center">
                  <span className="inline-flex items-center justify-center h-7 w-7 rounded-full bg-blue-100 text-blue-700 text-xs font-semibold">
                    {projectCount}
                  </span>
                </td>
                <td className="px-4 py-3 text-center">
                  <span className="inline-flex items-center justify-center h-7 min-w-7 px-2 rounded-full bg-yellow-100 text-yellow-700 text-xs font-semibold">
                    {totalRecords}
                  </span>
                </td>
                <td className="px-4 py-3 text-center">
                  {overdueCount > 0 ? (
                    <span className="inline-flex items-center justify-center h-7 min-w-7 px-2 rounded-full bg-red-100 text-red-700 text-xs font-semibold">
                      {overdueCount}
                    </span>
                  ) : <span className="text-green-600 text-xs font-medium">—</span>}
                </td>
                <td className="px-4 py-3 text-right">
                  <Button size="sm" variant="ghost">
                    View <ArrowRight className="h-3.5 w-3.5 ml-1" />
                  </Button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
