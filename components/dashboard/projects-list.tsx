"use client"

import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { ExternalLink } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { type DashboardProject } from "@/lib/services/dashboard.service"
import { formatStatusText } from "@/lib/utils"
import { useAuth } from "@/contexts/AuthContext"
import { toast } from "sonner"

const TABS = ["All", "In Progress", "Pending"] as const

interface ProjectsListProps {
  projects: DashboardProject[]
  loading?: boolean
  onRefresh?: () => void
  refreshing?: boolean
  title?: string
  description?: string
  showViewAll?: boolean
  maxItems?: number
}

export function ProjectsList({
  projects,
  loading = false,
  onRefresh,
  refreshing = false,
  title = "Recent Projects",
  description = "Your latest HVAC projects and their status",
  showViewAll = true,
  maxItems = 5
}: ProjectsListProps) {
  const displayProjects = projects.slice(0, maxItems)

  const { user } = useAuth()
  const hasProjectPermission = (() => {
    if (!user) return false
    const role = user.role
    if (['super_admin', 'superAdmin', 'admin', 'owner'].includes(role)) return true
    const perms = Array.isArray(user.permissions) ? user.permissions.map((p: any) => String(p).toUpperCase()) : []
    return perms.includes('PROJECTS')
  })()

  const handleProjectClick = (e: React.MouseEvent, projectId: string) => {
    if (!hasProjectPermission) {
      e.preventDefault()
      toast.error("You don't have permission to access Projects")
    }
  }

  const [activeTab, setActiveTab] = useState<(typeof TABS)[number]>("All")

  if (loading) {
    return (
      <Card className="h-full flex flex-col">
        <CardHeader className="flex-shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <Skeleton className="h-6 w-32 mb-2" />
              <Skeleton className="h-4 w-48" />
            </div>
            <div className="flex items-center gap-2">
              <Skeleton className="h-8 w-20" />
              <Skeleton className="h-8 w-20" />
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex-1 overflow-hidden">
          <div className="space-y-3">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-3 border rounded-lg gap-3 flex-shrink-0">
                <div className="space-y-1 flex-1 min-w-0">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <Skeleton className="h-5 w-32" />
                    <div className="flex flex-wrap items-center gap-2">
                      <Skeleton className="h-5 w-16" />
                      <Skeleton className="h-4 w-12" />
                    </div>
                  </div>
                  <Skeleton className="h-4 w-48" />
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-1.5 w-24 rounded-full" />
                    <Skeleton className="h-4 w-8" />
                  </div>
                </div>
                <Skeleton className="h-8 w-8 rounded" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    )
  }

  // Statuses come from the DB as snake_case (e.g. "in_progress") — normalize before matching.
  const normalizeStatus = (status: string) => status.toLowerCase().replace(/_/g, " ")

  const getStatusBadgeColor = (status: string) => {
    switch (normalizeStatus(status)) {
      case "in progress":
      case "active":
        return "bg-[#0081E9]/10 text-[#0081E9]"
      case "completed":
        return "bg-emerald-500/10 text-emerald-600"
      case "blocked":
        return "bg-red-500/10 text-red-600"
      default:
        return "bg-slate-500/10 text-slate-500"
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority?.toLowerCase()) {
      case "low":
        return "text-emerald-600"
      case "medium":
        return "text-amber-600"
      case "high":
        return "text-orange-600"
      case "critical":
      case "urgent":
        return "text-red-600"
      default:
        return "text-slate-400"
    }
  }

  const isPending = (status: string) => !["in progress", "active"].includes(normalizeStatus(status))

  const tabFilteredProjects = displayProjects.filter((project) => {
    if (activeTab === "All") return true
    if (activeTab === "In Progress") return !isPending(project.status)
    return isPending(project.status)
  })

  return (
    <Card className="h-full flex flex-col border-slate-100 shadow-sm">
      <CardContent className="flex-1 overflow-hidden p-5">
        <div className="flex justify-between items-center mb-4">
          <div className="text-[14px] font-bold text-slate-900">{title}</div>
          {showViewAll && (
            <Link href="/projects" className="text-[11.5px] font-semibold text-[#0081E9]">
              View all →
            </Link>
          )}
        </div>

        <div className="flex gap-1 mb-4 pb-4 border-b border-slate-100">
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`text-[11.5px] px-3 py-1.5 rounded-lg cursor-pointer transition-colors ${
                activeTab === tab
                  ? "bg-slate-900 text-white font-semibold"
                  : "bg-transparent text-slate-500 font-medium hover:text-slate-800"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {tabFilteredProjects.length === 0 ? (
          <div className="text-center py-8 text-slate-400 h-full flex items-center justify-center">
            <div>
              <p>No projects found</p>
              <p className="text-sm">Create your first project to get started</p>
            </div>
          </div>
        ) : (
          <div className={`${tabFilteredProjects.length > 4 ? 'overflow-y-auto max-h-96 pr-2' : ''}`}>
            {tabFilteredProjects.map((project, index) => (
              <div
                key={project.id}
                className={`py-3 flex items-center justify-between gap-3 ${index !== tabFilteredProjects.length - 1 ? "border-b border-slate-100" : ""}`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={hasProjectPermission ? `/projects/${project.id}` : '#'} onClick={(e) => handleProjectClick(e, project.id)}>
                      <span className="text-[13px] font-semibold text-slate-900 hover:text-[#0081E9] cursor-pointer truncate">
                        {project.name}
                      </span>
                    </Link>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${getStatusBadgeColor(project.status)}`}>
                      {formatStatusText(project.status)}
                    </span>
                    {project.priority && (
                      <span className={`text-[10.5px] font-medium ${getPriorityColor(project.priority)}`}>
                        {project.priority}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                    Client: {project.client} · Manager: {project.manager}
                  </div>
                  <div className="flex items-center gap-2 mt-1.5">
                    <div className="w-24 bg-slate-100 rounded-full h-1.5">
                      <div
                        className="bg-[#0081E9] h-1.5 rounded-full transition-all duration-300"
                        style={{ width: `${Math.round(project.progress)}%` }}
                      ></div>
                    </div>
                    <span className="text-[10.5px] text-slate-400">{Math.round(project.progress)}%</span>
                  </div>
                </div>
                <Link
                  href={hasProjectPermission ? `/projects/${project.id}` : '#'}
                  onClick={(e) => handleProjectClick(e, project.id)}
                  className="shrink-0 p-1.5 rounded-md text-slate-400 hover:text-[#0081E9] hover:bg-[#0081E9]/10 transition-colors"
                >
                  <ExternalLink className="h-4 w-4" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
