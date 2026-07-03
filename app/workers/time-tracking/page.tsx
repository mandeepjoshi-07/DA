"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

import {
  Clock,
  BarChart3,
  TrendingUp,
  Calendar,
  MapPin,
  Loader2,
  Timer,
  Target
} from "lucide-react"
import { toast } from "sonner"
import WorkerNav from "../components/worker-nav"
import { useFormatting } from "@/lib/hooks/use-formatting"

interface TimeTrackingData {
  period: {
    type: string
    startDate: string
    endDate: string
  }
  summary: {
    totalSessions: number
    totalDuration: number
    averageDuration: number
    uniqueProjects: number
    workDays: number
    averageDailyDuration: number
  }
  projectStats: Array<{
    projectId: string
    projectName: string
    projectAddress: string
    totalDuration: number
    sessionCount: number
    averageDuration: number
  }>
  workTypeStats: Array<{
    workType: string
    totalDuration: number
    sessionCount: number
    averageDuration: number
  }>
  dailyStats: Array<{
    date: string
    sessionCount: number
    totalDuration: number
    avgDuration: number
  }>
  recentSessions: Array<{
    id: string
    projectName: string
    projectAddress: string
    checkInTime: string
    checkOutTime: string
    duration: number
    workType: string
    workCompleted: string
  }>
}

export default function TimeTrackingPage() {
  const { formatDate, formatDateTime } = useFormatting()
  const [user, setUser] = useState<any>(null)
  const [data, setData] = useState<TimeTrackingData | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedPeriod, setSelectedPeriod] = useState("week")
  const [selectedProject, setSelectedProject] = useState("")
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
      fetchTimeTrackingData()
    }
  }, [user, selectedPeriod, selectedProject])

  const fetchUserData = async () => {
    try {
      const token = localStorage.getItem("workerToken")

      const response = await fetch("/api/workers/auth/me", {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (!response.ok) {
        localStorage.removeItem("workerToken")
        router.push("/workers/login")
        return
      }

      const userData = await response.json()
      setUser(userData.data.user)
    } catch (error) {
      console.error("Error fetching user data:", error)
      toast.error("Failed to load user data")
    }
  }

  const fetchTimeTrackingData = async () => {
    try {
      setLoading(true)
      const token = localStorage.getItem("workerToken")

      const params = new URLSearchParams({
        period: selectedPeriod,
        ...(selectedProject && { projectId: selectedProject })
      })

      const response = await fetch(`/api/workers/time-tracking?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (response.ok) {
        const data = await response.json()
        setData(data.data)
      } else {
        toast.error("Failed to load time tracking data")
      }
    } catch (error) {
      console.error("Error fetching time tracking data:", error)
      toast.error("Failed to load time tracking data")
    } finally {
      setLoading(false)
    }
  }

  const formatDuration = (minutes: number) => {
    if (!minutes || isNaN(minutes) || minutes < 0) return "0m"
    const hours = Math.floor(minutes / 60)
    const mins = Math.floor(minutes % 60)
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`
  }


  const getWorkTypeColor = (workType: string) => {
    const colors: Record<string, string> = {
      installation: "bg-blue-100 text-blue-800",
      maintenance: "bg-green-100 text-green-800",
      repair: "bg-red-100 text-red-800",
      inspection: "bg-yellow-100 text-yellow-800",
      other: "bg-gray-100 text-gray-800"
    }
    return colors[workType] || colors.other
  }

  if (loading && !data) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Loading time tracking data...</p>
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
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900">Time Tracking</h1>
            <p className="text-gray-600">Track your work hours and productivity</p>
          </div>

          {/* Filters */}
          <div className="mb-8 flex flex-wrap gap-4">
            <div className="flex items-center space-x-2">
              <label className="text-sm font-medium">Period:</label>
              <select value={selectedPeriod} onChange={(e) => setSelectedPeriod(e.target.value)} className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50">
                <option value="week">This Week</option>
                <option value="month">This Month</option>
                <option value="year">This Year</option>
              </select>
            </div>

            <div className="flex items-center space-x-2">
              <label className="text-sm font-medium">Project:</label>

              <select
                value={selectedProject || "all"}
                onChange={(e) =>
                  setSelectedProject(e.target.value === "all" ? "" : e.target.value)
                }
                className="w-48 h-10 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Projects</option>
                {data?.projectStats.map((project) => (
                  <option key={project.projectId} value={project.projectId}>
                    {project.projectName}
                  </option>
                ))}
              </select>
            </div>


            <Button onClick={fetchTimeTrackingData} variant="outline" size="sm">
              Refresh
            </Button>
          </div>

          {data && (
            <>
              {/* Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Sessions</CardTitle>
                    <BarChart3 className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{data.summary.totalSessions}</div>
                    <p className="text-xs text-muted-foreground">
                      {data.summary.workDays} work days
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Duration</CardTitle>
                    <Clock className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {formatDuration(data.summary.totalDuration)}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {formatDuration(data.summary.averageDailyDuration)} avg/day
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Average Session</CardTitle>
                    <Timer className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {formatDuration(data.summary.averageDuration)}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      per session
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Projects</CardTitle>
                    <Target className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{data.summary.uniqueProjects}</div>
                    <p className="text-xs text-muted-foreground">
                      unique projects
                    </p>
                  </CardContent>
                </Card>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Project Statistics */}
                <Card>
                  <CardHeader>
                    <CardTitle>Project Breakdown</CardTitle>
                    <CardDescription>Time spent per project</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {data.projectStats.length === 0 ? (
                        <p className="text-gray-500 text-center py-4">No project data available</p>
                      ) : (
                        data.projectStats.map((project) => (
                          <div key={project.projectId} className="flex items-center justify-between p-3 border rounded-lg">
                            <div className="flex-1">
                              <h4 className="font-medium">{project.projectName}</h4>
                              <p className="text-sm text-gray-600">{project.projectAddress}</p>
                              <div className="flex items-center space-x-4 mt-1">
                                <span className="text-xs text-gray-500">
                                  {project.sessionCount} sessions
                                </span>
                                <span className="text-xs text-gray-500">
                                  {formatDuration(project.averageDuration)} avg
                                </span>
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="font-semibold">
                                {formatDuration(project.totalDuration)}
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Work Type Statistics */}
                <Card>
                  <CardHeader>
                    <CardTitle>Work Type Breakdown</CardTitle>
                    <CardDescription>Time spent by work type</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {data.workTypeStats.length === 0 ? (
                        <p className="text-gray-500 text-center py-4">No work type data available</p>
                      ) : (
                        data.workTypeStats.map((workType) => (
                          <div key={workType.workType} className="flex items-center justify-between p-3 border rounded-lg">
                            <div className="flex items-center space-x-3">
                              <Badge className={getWorkTypeColor(workType.workType)}>
                                {workType.workType}
                              </Badge>
                              <div>
                                <div className="text-sm text-gray-500">
                                  {workType.sessionCount} sessions
                                </div>
                                <div className="text-xs text-gray-400">
                                  {formatDuration(workType.averageDuration)} avg
                                </div>
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="font-semibold">
                                {formatDuration(workType.totalDuration)}
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Daily Statistics */}
              <Card className="mt-8">
                <CardHeader>
                  <CardTitle>Daily Breakdown</CardTitle>
                  <CardDescription>Work sessions by day</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {data.dailyStats.length === 0 ? (
                      <p className="text-gray-500 text-center py-4">No daily data available</p>
                    ) : (
                      data.dailyStats.map((day) => {
                        console.log('Rendering day:', {
                          date: day.date,
                          sessionCount: day.sessionCount,
                          totalDuration: day.totalDuration,
                          avgDuration: day.avgDuration
                        })

                        return (
                          <div key={day.date} className="flex items-center justify-between p-3 border rounded-lg">
                            <div className="flex items-center space-x-4">
                              <Calendar className="h-4 w-4 text-gray-400" />
                              <div>
                                <div className="font-medium">{formatDate(day.date)}</div>
                                <div className="text-sm text-gray-500">
                                  {day.sessionCount} sessions
                                </div>
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="font-semibold">
                                {formatDuration(day.totalDuration)}
                              </div>
                              <div className="text-sm text-gray-500">
                                {formatDuration(day.avgDuration)} avg
                              </div>
                            </div>
                          </div>
                        )
                      })
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Recent Sessions */}
              <Card className="mt-8">
                <CardHeader>
                  <CardTitle>Recent Sessions</CardTitle>
                  <CardDescription>Your latest work sessions</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {data.recentSessions.length === 0 ? (
                      <p className="text-gray-500 text-center py-4">No recent sessions</p>
                    ) : (
                      data.recentSessions.map((session) => (
                        <div key={session.id} className="flex items-center justify-between p-4 border rounded-lg">
                          <div className="flex-1">
                            <div className="flex items-center space-x-2 mb-1">
                              <h4 className="font-medium">{session.projectName}</h4>
                              <Badge className={getWorkTypeColor(session.workType)}>
                                {session.workType}
                              </Badge>
                            </div>
                            <p className="text-sm text-gray-600 mb-2">{session.projectAddress}</p>
                            <div className="flex items-center space-x-4 text-xs text-gray-500">
                              <span>
                                In: {formatDateTime(session.checkInTime)}
                              </span>
                              <span>
                                Out: {formatDateTime(session.checkOutTime)}
                              </span>
                            </div>
                            {session.workCompleted && (
                              <p className="text-sm text-gray-700 mt-2 italic">
                                "{session.workCompleted}"
                              </p>
                            )}
                          </div>
                          <div className="text-right">
                            <div className="font-semibold">
                              {formatDuration(session.duration)}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
