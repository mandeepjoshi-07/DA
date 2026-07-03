"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"

import {
  MapPin,
  Calendar,
  User,
  Search,
  Filter,
  Eye,
  Clock,
  CheckCircle,
  AlertCircle,
  Map,
  Navigation,
  LogOut
} from "lucide-react"
import { toast } from "sonner"
import WorkerNav from "../components/worker-nav"
import api from "@/lib/axios"
import { useFormatting } from "@/lib/hooks/use-formatting"

interface Project {
  id: string
  name: string
  status: string
  statusLabel?: string
  priority: string
  locationAddress: string
  locationCity: string
  locationState: string
  locationZip: string
  clientName: string
  clientEmail: string
  taskCount: number
  stageCount: number
  hasCoordinates: boolean
  coordinates?: {
    latitude: number
    longitude: number
    radius: number
  }
  sessionTime: {
    totalMinutes: number
    totalSessions: number
    averageMinutes: number
  }
  isChecked: boolean
  createdAt: string
  updatedAt: string
}

export default function WorkerProjectsPage() {
  const [user, setUser] = useState<any>(null)
  const [projects, setProjects] = useState<Project[]>([])
  const [filteredProjects, setFilteredProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [priorityFilter, setPriorityFilter] = useState("")
  const router = useRouter()

  const handleLogout = () => {
    localStorage.removeItem("workerToken")
    router.push("/workers/login")
  }

  useEffect(() => {
    const token = localStorage.getItem("workerToken")
    if (!token) {
      router.push("/workers/login")
      return
    }

    fetchUserData()
  }, [router])

  useEffect(() => {
    if (user) {
      fetchProjects()
    }
  }, [user])

  useEffect(() => {
    filterProjects()
  }, [projects, searchTerm, statusFilter, priorityFilter])

  const fetchUserData = async () => {
    try {
      const token = localStorage.getItem("workerToken")

      if (!token) {
        router.push("/workers/login")
        return
      }

      // Set axios default authorization header
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`

      const response = await api.get("/api/workers/auth/me")
      setUser(response.data.data.user)
    } catch (error: any) {
      console.error("Error fetching user data:", error)
      if (error.response?.status === 401) {
        localStorage.removeItem("workerToken")
        router.push("/workers/login")
      } else {
        toast.error("Failed to load user data")
      }
    }
  }

  const fetchProjects = async () => {
    try {
      setLoading(true)

      const response = await api.get("/api/workers/projects")
      setProjects(response.data.data.projects)
    } catch (error: any) {
      console.error("Error fetching projects:", error)
      if (error.response?.status === 401) {
        localStorage.removeItem("workerToken")
        router.push("/workers/login")
      } else {
        toast.error("Failed to load projects")
      }
    } finally {
      setLoading(false)
    }
  }

  const filterProjects = () => {
    let filtered = projects

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(project =>
        project.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        project.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        project.locationAddress.toLowerCase().includes(searchTerm.toLowerCase()) ||
        project.locationCity.toLowerCase().includes(searchTerm.toLowerCase())
      )
    }

    // Status filter
    if (statusFilter) {
      filtered = filtered.filter(project => project.status === statusFilter)
    }

    // Priority filter
    if (priorityFilter) {
      filtered = filtered.filter(project => project.priority === priorityFilter)
    }

    setFilteredProjects(filtered)
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Pending':
        return 'bg-yellow-100 text-yellow-800'
      case 'In Progress':
        return 'bg-blue-100 text-blue-800'
      case 'in_progress':
        return 'bg-blue-100 text-blue-800'
      case 'On Hold':
        return 'bg-yellow-100 text-yellow-800'
      case 'Completed':
        return 'bg-green-100 text-green-800'
      case 'Cancelled':
        return 'bg-red-100 text-red-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority?.toLowerCase()) {
      case 'low':
        return 'bg-green-100 text-green-800'
      case 'medium':
        return 'bg-yellow-100 text-yellow-800'
      case 'high':
        return 'bg-orange-100 text-orange-800'
      case 'critical':
      case 'urgent':
        return 'bg-red-100 text-red-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const { formatDate } = useFormatting()

  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading projects...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <WorkerNav user={user} onLogout={handleLogout} />

      {/* Main Content */}
      <div className="lg:ml-64 pt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900">My Projects</h1>
            <p className="text-gray-600">Projects assigned to you</p>
          </div>

          {/* Filters */}
          <Card className="mb-8">
            <CardContent className="pt-6">
              <div className="flex flex-wrap gap-4">
                <div className="flex-1 min-w-64">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                    <Input
                      placeholder="Search projects..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>

                <div className="min-w-48">
                  <select
                    value={statusFilter || "all"}
                    onChange={(e) => setStatusFilter(e.target.value === "all" ? "" : e.target.value)}
                    className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="" disabled>All Statuses</option>
                    <option value="all">All Statuses</option>
                    <option value="Pending">Pending</option>
                    <option value="in_progress">In Progress</option>
                    <option value="On Hold">On Hold</option>
                    <option value="Completed">Completed</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>

                <div className="min-w-48">
                  <select
                    value={priorityFilter || "all"}
                    onChange={(e) => setPriorityFilter(e.target.value === "all" ? "" : e.target.value)}
                    className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="" disabled>All Priorities</option>
                    <option value="all">All Priorities</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>

                <Button
                  variant="outline"
                  onClick={() => {
                    setSearchTerm("")
                    setStatusFilter("")
                    setPriorityFilter("")
                  }}
                >
                  Clear Filters
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Projects Grid */}
          {
            filteredProjects.length === 0 ? (
              <Card>
                <CardContent className="text-center py-12">
                  <div className="text-gray-400 mb-4">
                    <MapPin className="h-12 w-12 mx-auto" />
                  </div>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">
                    {projects.length === 0 ? "No projects assigned" : "No projects match your filters"}
                  </h3>
                  <p className="text-gray-500">
                    {projects.length === 0
                      ? "You don't have any projects assigned to you yet."
                      : "Try adjusting your search or filter criteria."
                    }
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProjects.map((project) => (
                  <Card key={project.id} className="hover:shadow-lg transition-shadow">
                    <CardHeader>
                      <div className="flex justify-between items-start mb-2">
                        <CardTitle className="text-lg line-clamp-2">{project.name}</CardTitle>
                        <div className="flex space-x-1">
                          <Badge className={getStatusColor(project.status)}>
                            {project.statusLabel || project.status}
                          </Badge>
                        </div>
                      </div>
                      <CardDescription className="flex items-center space-x-2">
                        <Badge className={getPriorityColor(project.priority)}>
                          {project.priority} Priority
                        </Badge>
                        {project.hasCoordinates && (
                          <Badge variant="outline" className="text-green-600">
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Location Set
                          </Badge>
                        )}
                      </CardDescription>
                    </CardHeader>

                    <CardContent className="space-y-4">
                      {/* Location */}
                      <div className="flex items-start space-x-2">
                        <MapPin className="h-4 w-4 text-gray-400 mt-0.5 flex-shrink-0" />
                        <div className="text-sm text-gray-600">
                          <p>{project.locationAddress}</p>
                          <p>{project.locationCity}, {project.locationState} {project.locationZip}</p>
                        </div>
                      </div>

                      {/* Client */}
                      <div className="flex items-start space-x-2">
                        <User className="h-4 w-4 text-gray-400 mt-0.5 flex-shrink-0" />
                        <div className="text-sm text-gray-600">
                          <p className="font-medium">{project.clientName}</p>
                          <p className="text-xs">{project.clientEmail}</p>
                        </div>
                      </div>

                      {/* Stats */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-sm text-gray-500">
                          <div className="flex items-center space-x-4">
                            <span className="flex items-center">
                              <Clock className="h-4 w-4 mr-1" />
                              {project.taskCount} tasks
                            </span>
                            <span className="flex items-center">
                              <Calendar className="h-4 w-4 mr-1" />
                              {project.stageCount} stages
                            </span>
                          </div>
                        </div>

                        {/* Session Time Stats */}
                        {project.sessionTime.totalSessions > 0 && (
                          <div className="bg-blue-50 rounded-lg p-3">
                            <div className="flex items-center justify-between text-sm">
                              <div className="flex items-center space-x-4">
                                <span className="flex items-center text-blue-700">
                                  <Clock className="h-4 w-4 mr-1" />
                                  {formatDuration(project.sessionTime.totalMinutes)}
                                </span>
                                <span className="text-blue-600">
                                  {project.sessionTime.totalSessions} sessions
                                </span>
                                <span className="text-blue-500 text-xs">
                                  Avg: {formatDuration(project.sessionTime.averageMinutes)}
                                </span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Dates */}
                      <div className="text-xs text-gray-400 space-y-1">
                        <p>Created: {formatDate(project.createdAt)}</p>
                        <p>Updated: {formatDate(project.updatedAt)}</p>
                      </div>

                      {/* Actions */}
                      <div className="flex flex-wrap gap-2 pt-2">
                        {project.isChecked && (
                          <Button
                            variant="default"
                            size="sm"
                            className="flex-1 min-w-[120px] bg-red-600 hover:bg-red-700 text-white"
                            onClick={() => router.push("/workers/sessions")}
                          >
                            <LogOut className="h-4 w-4 mr-2" />
                            Check Out
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1 min-w-[120px]"
                          onClick={() => router.push(`/workers/projects/${project.id}`)}
                        >
                          <Eye className="h-4 w-4 mr-2" />
                          View Details
                        </Button>
                        {project.hasCoordinates && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="flex-1 min-w-[120px]"
                            onClick={() => router.push(`/workers/projects/${project.id}/location`)}
                          >
                            <Map className="h-4 w-4 mr-2" />
                            Map
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )
          }

          {/* Summary */}
          {
            filteredProjects.length > 0 && (
              <Card className="mt-8">
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-lg font-medium">Project Summary</h3>
                      <p className="text-sm text-gray-600">
                        Showing {filteredProjects.length} of {projects.length} projects
                      </p>
                    </div>
                    <div className="flex space-x-6 text-sm">
                      <div className="text-center">
                        <div className="font-semibold text-green-600">
                          {filteredProjects.filter(p => p.status === 'in_progress').length}
                        </div>
                        <div className="text-gray-500">In Progress</div>
                      </div>
                      <div className="text-center">
                        <div className="font-semibold text-blue-600">
                          {filteredProjects.filter(p => p.status === 'Pending').length}
                        </div>
                        <div className="text-gray-500">Pending</div>
                      </div>
                      <div className="text-center">
                        <div className="font-semibold text-gray-600">
                          {filteredProjects.filter(p => p.status === 'Completed').length}
                        </div>
                        <div className="text-gray-500">Completed</div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          }
        </div >
      </div >
    </div >
  )
}
