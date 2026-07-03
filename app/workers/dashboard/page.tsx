"use client"

import { useState, useEffect } from "react"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { MapPin, Clock, CheckCircle, AlertCircle, Calendar, User, LogOut, Timer, BarChart3, ClipboardList, TrendingUp, Leaf, Wrench, AlertTriangle } from "lucide-react"
import WorkerNav from "../components/worker-nav"
import { toast } from "sonner"
import { useNotifications } from "@/hooks/use-notifications"
import api from "@/lib/axios"

interface Project {
  id: string
  name: string
  status: string
  statusLabel?: string
  priority: string
  locationAddress: string
  locationCity: string
  locationState: string
  clientName: string
  taskCount: number
  stageCount: number
  sessionTime: {
    totalMinutes: number
    totalSessions: number
    averageMinutes: number
  }
}

interface DashboardStats {
  totalProjects: number
  activeProjects: number
  completedTasks: number
  pendingTasks: number
  overdueTasks: number
  totalSessions: number
  totalDuration: number
  averageDuration: number
  workDays: number
}

interface RecentActivity {
  id: string
  action: string
  description: string
  project: {
    id: string
    name: string
  }
  timestamp: string
}

interface ActiveSession {
  id: string
  projectId: string
  projectName: string
  projectAddress: string
  checkInTime: string
  workType: string
  currentDuration: number
  status: string
}

interface HrmsSummary {
  today: {
    checkIn: string | null
    checkOut: string | null
    status: string
    totalMinutes: number | null
    workHours: string | null
    isOutsideOffice: boolean
    approvalStatus: string
  } | null
  monthSummary: { present: number; absent: number; onLeave: number; pending: number; total: number }
  leaveBalances: Array<{ leaveTypeName: string; leaveTypeCode: string; totalDays: number; usedDays: number; remainingDays: number }>
  recentLeaves: Array<{ id: string; startDate: string; endDate: string; totalDays: number; status: string; reason: string; leaveTypeName: string }>
}

export default function WorkerDashboard() {
  const { formatDateTime } = useFormatting()
  const [user, setUser] = useState<any>(null)
  const [projects, setProjects] = useState<Project[]>([])
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [recentActivities, setRecentActivities] = useState<RecentActivity[]>([])
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(null)
  const [hrmsSummary, setHrmsSummary] = useState<HrmsSummary | null>(null)
  const [maintenanceStats, setMaintenanceStats] = useState<{ pending: number; overdue: number; inProgress: number } | null>(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter()
  const { initialize, saveTokenToServer, removeTokenFromServer } = useNotifications()

  useEffect(() => {
    const token:any = localStorage.getItem("workerToken")
    if (!token) {
      router.push("/workers/login")
      return
    }

    fetchWorkerData()
    
    // Initialize notifications
    initialize().then((success) => {
      if (success) {
        console.log('Notifications initialized successfully')
      }
    })
  }, [router, initialize])

  const fetchWorkerData = async () => {
    try {
      const token = localStorage.getItem("workerToken")
      
      if (!token) {
        router.push("/workers/login")
        return
      }

      // Set axios default authorization header
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`
      
      // Fetch user profile
      const userResponse = await api.get("/api/workers/auth/me")
      setUser(userResponse.data.data.user)
      
      // Save FCM token if available
      if (userResponse.data.data.user?.id) {
        await saveTokenToServer(userResponse.data.data.user.id, token)
      }

      // Fetch dashboard data
      const dashboardResponse = await api.get("/api/workers/dashboard")
      setStats(dashboardResponse.data.data.stats)
      setRecentActivities(dashboardResponse.data.data.recentActivities)

      // Fetch active session
      const sessionResponse = await api.get("/api/workers/sessions")
      setActiveSession(sessionResponse.data.data.activeSession)

      // Fetch projects
      const projectsResponse = await api.get("/api/workers/projects")
      setProjects(projectsResponse.data.data.projects)

      // Fetch HRMS summary
      try {
        const hrmsRes = await api.get("/api/workers/hrms-summary")
        if (hrmsRes.data.success) setHrmsSummary(hrmsRes.data.data)
      } catch {}

      // Fetch maintenance stats
      try {
        const maintRes = await api.get("/api/workers/maintenance")
        if (maintRes.data.success) setMaintenanceStats(maintRes.data.stats)
      } catch {}
    } catch (error: any) {
      console.error("Error fetching worker data:", error)
      if (error.response?.status === 401) {
        localStorage.removeItem("workerToken")
        router.push("/workers/login")
      } else {
        toast.error("Failed to load dashboard data")
      }
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = async () => {
    // Remove FCM token from server
    if (user?.id) {
      const token = localStorage.getItem("workerToken")
      await removeTokenFromServer(user.id, token || undefined)
    }
    
    localStorage.removeItem("workerToken")
    router.push("/workers/login")
  }

  const formatTime = (dt: string | null) => {
    if (!dt) return "—"
    return new Date(dt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
  }

  const attendanceStatusColor: Record<string, string> = {
    present:          "bg-green-100 text-green-800",
    late:             "bg-yellow-100 text-yellow-800",
    absent:           "bg-red-100 text-red-800",
    on_leave:         "bg-yellow-100 text-yellow-800",
    pending_approval: "bg-orange-100 text-orange-800",
    missed_logout:    "bg-red-100 text-red-800",
    half_day:         "bg-purple-100 text-purple-800",
  }

  const leaveStatusColor: Record<string, string> = {
    approved: "bg-green-100 text-green-800",
    rejected: "bg-red-100 text-red-800",
    pending:  "bg-yellow-100 text-yellow-800",
    cancelled:"bg-red-100 text-red-800",
  }

  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-gray-900"></div>
          <p className="mt-4 text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <WorkerNav user={user} onLogout={handleLogout} />
      
      {/* Main Content */}
      <div className="lg:ml-64">  
   

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Active Session Alert */}
        {activeSession && (
          <Card className="mb-8 border-green-200 bg-green-50">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <Timer className="h-6 w-6 text-green-600" />
                  <div>
                    <h3 className="font-semibold text-green-900">Currently Active Session</h3>
                    <p className="text-sm text-green-700">
                      {activeSession.projectName} • {formatDuration(activeSession.currentDuration)}
                    </p>
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={() => router.push("/workers/sessions")}>
                  Manage Session
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Stats Cards */}
        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Projects</CardTitle>
                <Calendar className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.totalProjects}</div>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Active Projects</CardTitle>
                <AlertCircle className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.activeProjects}</div>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Work Sessions</CardTitle>
                <BarChart3 className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.totalSessions || 0}</div>
                <p className="text-xs text-muted-foreground">
                  {stats.workDays || 0} work days
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Hours</CardTitle>
                <Clock className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatDuration(stats.totalDuration || 0)}</div>
                <p className="text-xs text-muted-foreground">
                  {formatDuration(stats.averageDuration || 0)} avg/session
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Completed Tasks</CardTitle>
                <CheckCircle className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.completedTasks}</div>
                <p className="text-xs text-muted-foreground">
                  {stats.pendingTasks} pending
                </p>
              </CardContent>
            </Card>
          </div>
        )}

        {/* HRMS Section */}
        {hrmsSummary && (
          <div className="space-y-4 mb-8">
            <h2 className="text-lg font-semibold text-gray-800">Attendance & Leave</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Today's Attendance */}
              <Card className={hrmsSummary.today ? "border-green-200" : "border-gray-200"}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Today&apos;s Attendance</CardTitle>
                  <Clock className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  {hrmsSummary.today ? (
                    <div className="space-y-1">
                      <span className={`text-xs px-2 py-0.5 rounded-full capitalize font-medium ${attendanceStatusColor[hrmsSummary.today.status] || "bg-gray-100 text-gray-800"}`}>
                        {hrmsSummary.today.status.replace(/_/g, " ")}
                      </span>
                      <div className="text-xs text-muted-foreground mt-1">
                        In: {formatTime(hrmsSummary.today.checkIn)}
                        {hrmsSummary.today.checkOut && <span> · Out: {formatTime(hrmsSummary.today.checkOut)}</span>}
                      </div>
                      {hrmsSummary.today.workHours && (
                        <div className="text-xs text-muted-foreground">{parseFloat(hrmsSummary.today.workHours).toFixed(1)}h worked</div>
                      )}
                      {hrmsSummary.today.isOutsideOffice && (
                        <div className="text-xs text-orange-600 flex items-center gap-1 mt-1">
                          <MapPin className="h-3 w-3" /> Outside office
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-sm text-muted-foreground">Not checked in</div>
                  )}
                </CardContent>
              </Card>

              {/* Monthly Summary */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">This Month</CardTitle>
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-700">{hrmsSummary.monthSummary.present}</div>
                  <p className="text-xs text-muted-foreground">days present</p>
                  <div className="flex gap-2 mt-2 text-xs">
                    {hrmsSummary.monthSummary.absent > 0 && <span className="text-red-600">{hrmsSummary.monthSummary.absent} absent</span>}
                    {hrmsSummary.monthSummary.onLeave > 0 && <span className="text-blue-600">{hrmsSummary.monthSummary.onLeave} on leave</span>}
                    {hrmsSummary.monthSummary.pending > 0 && <span className="text-orange-600">{hrmsSummary.monthSummary.pending} pending</span>}
                  </div>
                </CardContent>
              </Card>

              {/* Leave Balance */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Leave Balance</CardTitle>
                  <Leaf className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  {hrmsSummary.leaveBalances.length === 0 ? (
                    <div className="text-sm text-muted-foreground">No balance data</div>
                  ) : (
                    <div className="space-y-1">
                      {hrmsSummary.leaveBalances.slice(0, 3).map((lb, i) => (
                        <div key={i} className="flex justify-between text-xs">
                          <span className="text-muted-foreground">{lb.leaveTypeCode || lb.leaveTypeName}</span>
                          <span className="font-medium">{lb.remainingDays} / {lb.totalDays}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Leave Request Status */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Leave Requests</CardTitle>
                  <ClipboardList className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  {hrmsSummary.recentLeaves.length === 0 ? (
                    <div className="text-sm text-muted-foreground">No requests</div>
                  ) : (
                    <div className="space-y-1.5">
                      {hrmsSummary.recentLeaves.slice(0, 3).map((lv) => (
                        <div key={lv.id} className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground truncate max-w-[80px]">{lv.leaveTypeName}</span>
                          <span className={`px-1.5 py-0.5 rounded-full capitalize ${leaveStatusColor[lv.status] || "bg-gray-100 text-gray-800"}`}>
                            {lv.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* Maintenance Summary */}
        {maintenanceStats && (maintenanceStats.pending > 0 || maintenanceStats.inProgress > 0 || maintenanceStats.overdue > 0) && (
          <div className="mb-8">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                <Wrench className="h-5 w-5 text-blue-600" />
                Maintenance Tasks
              </h2>
              <Button variant="outline" size="sm" onClick={() => router.push("/workers/maintenance")}>
                View All
              </Button>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Card className={maintenanceStats.overdue > 0 ? "border-red-200 bg-red-50" : ""}>
                <CardContent className="p-4 text-center">
                  <AlertTriangle className={`h-5 w-5 mx-auto mb-1 ${maintenanceStats.overdue > 0 ? "text-red-500" : "text-gray-300"}`} />
                  <p className={`text-2xl font-bold ${maintenanceStats.overdue > 0 ? "text-red-600" : "text-gray-400"}`}>{maintenanceStats.overdue}</p>
                  <p className="text-xs text-muted-foreground">Overdue</p>
                </CardContent>
              </Card>
              <Card className={maintenanceStats.inProgress > 0 ? "border-orange-200 bg-orange-50" : ""}>
                <CardContent className="p-4 text-center">
                  <Clock className={`h-5 w-5 mx-auto mb-1 ${maintenanceStats.inProgress > 0 ? "text-orange-500" : "text-gray-300"}`} />
                  <p className={`text-2xl font-bold ${maintenanceStats.inProgress > 0 ? "text-orange-600" : "text-gray-400"}`}>{maintenanceStats.inProgress}</p>
                  <p className="text-xs text-muted-foreground">In Progress</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <Calendar className="h-5 w-5 mx-auto mb-1 text-blue-400" />
                  <p className="text-2xl font-bold text-blue-600">{maintenanceStats.pending}</p>
                  <p className="text-xs text-muted-foreground">Scheduled</p>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Projects */}
          <Card>
            <CardHeader>
              <CardTitle>My Projects</CardTitle>
              <CardDescription>Projects assigned to you</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {projects.length === 0 ? (
                  <p className="text-gray-500 text-center py-4">No projects assigned</p>
                ) : (
                  projects.map((project) => (
                    <div key={project.id} className="border rounded-lg p-4">
                      <div className="flex justify-between items-start mb-2">
                        <h3 className="font-semibold">{project.name}</h3>
                        <Badge variant={project.status === "In Progress" || project.status === "in_progress" ? "default" : "secondary"}>
                          {project.statusLabel || project.status}
                        </Badge>
                      </div>
                      
                      <div className="text-sm text-gray-600 mb-2">
                        <div className="flex items-center mb-1">
                          <MapPin className="h-4 w-4 mr-1" />
                          {project.locationAddress}, {project.locationCity}, {project.locationState}
                        </div>
                        <div className="flex items-center">
                          <User className="h-4 w-4 mr-1" />
                          {project.clientName}
                        </div>
                      </div>
                      
                      <div className="space-y-2">
                        <div className="flex justify-between items-center">
                          <div className="text-sm text-gray-500">
                            {project.taskCount} tasks, {project.stageCount} stages
                          </div>
                          <div className="space-x-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => router.push(`/workers/projects/${project.id}`)}
                            >
                              View Details
                            </Button>
                          </div>
                        </div>
                        
                        {/* Session Time Stats */}
                        {project.sessionTime.totalSessions > 0 && (
                          <div className="bg-blue-50 rounded-lg p-2">
                            <div className="flex items-center justify-between text-xs">
                              <div className="flex items-center space-x-3">
                                <span className="flex items-center text-blue-700">
                                  <Clock className="h-3 w-3 mr-1" />
                                  {formatDuration(project.sessionTime.totalMinutes)}
                                </span>
                                <span className="text-blue-600">
                                  {project.sessionTime.totalSessions} sessions
                                </span>
                                <span className="text-blue-500">
                                  Avg: {formatDuration(project.sessionTime.averageMinutes)}
                                </span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          {/* Recent Activities */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Activities</CardTitle>
              <CardDescription>Your recent location and task updates</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {recentActivities.length === 0 ? (
                  <p className="text-gray-500 text-center py-4">No recent activities</p>
                ) : (
                  recentActivities.map((activity) => (
                    <div key={activity.id} className="flex items-start space-x-3">
                      <div className="flex-shrink-0">
                        <div className="w-2 h-2 bg-blue-500 rounded-full mt-2"></div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900">
                          {activity.description}
                        </p>
                        {activity.project?.name && (
                          <p className="text-sm text-gray-500">
                            {activity.project.name}
                          </p>
                        )}
                        <p className="text-xs text-gray-400">
                          {formatDateTime(activity.timestamp)}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
      </div>
    </div>
  )
}
