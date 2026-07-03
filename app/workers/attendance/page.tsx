"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { DatePicker } from "@/components/ui/date-picker"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { 
  Calendar, 
  Clock, 
  CheckCircle, 
  AlertCircle,
  Loader2,
  TrendingUp,
  MapPin,
  Timer
} from "lucide-react"
import { toast } from "sonner"
import WorkerNav from "../components/worker-nav"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { usePreferences } from "@/lib/contexts/preferences-context"

interface AttendanceData {
  summary: {
    totalSessions: number
    totalDuration: number
    averageDuration: number
    uniqueProjects: number
    completedSessions: number
    completionRate: number
  }
  activeSession: {
    id: string
    projectId: string
    projectName: string
    projectAddress: string
    checkInTime: string
    workType: string
    currentDuration: number
  } | null
  attendanceByDate: Array<{
    date: string
    sessions: Array<{
      id: string
      projectName: string
      checkInTime: string
      checkOutTime: string
      duration: number
      workType: string
      status: string
    }>
    totalDuration: number
    projectCount: number
  }>
  dateRange: {
    startDate: string
    endDate: string
  }
}

export default function AttendancePage() {
  const [user, setUser] = useState<any>(null)
  const [data, setData] = useState<AttendanceData | null>(null)
  const [loading, setLoading] = useState(true)
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const router = useRouter()
  const { formatDate, formatDateTime } = useFormatting()
  const { getDatePlaceholder } = usePreferences()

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

    // Set default date range (current month)
    const now = new Date()
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1)
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0)
    
    setStartDate(firstDay.toISOString().split('T')[0])
    setEndDate(lastDay.toISOString().split('T')[0])

    fetchUserData()
  }, [router])

  useEffect(() => {
    if (user && startDate && endDate) {
      fetchAttendanceData()
    }
  }, [user, startDate, endDate])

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

  const fetchAttendanceData = async () => {
    try {
      setLoading(true)
      const token = localStorage.getItem("workerToken")
      
      const params = new URLSearchParams({
        startDate,
        endDate
      })

      const response = await fetch(`/api/workers/attendance?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      
      if (response.ok) {
        const data = await response.json()
        setData(data.data)
      } else {
        toast.error("Failed to load attendance data")
      }
    } catch (error) {
      console.error("Error fetching attendance data:", error)
      toast.error("Failed to load attendance data")
    } finally {
      setLoading(false)
    }
  }

  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800'
      case 'active':
        return 'bg-blue-100 text-blue-800'
      case 'force_checked_out':
        return 'bg-red-100 text-red-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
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
          <p className="text-gray-600">Loading attendance data...</p>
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
          <h1 className="text-3xl font-bold text-gray-900">Attendance</h1>
          <p className="text-gray-600">Track your work attendance and sessions</p>
        </div>

        {/* Date Range Filter */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>Date Range</CardTitle>
            <CardDescription>Select the date range for attendance data</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-4">
              <div className="flex-1 min-w-48">
                <Label htmlFor="startDate">Start Date</Label>
                <DatePicker
                  value={startDate ? new Date(startDate + "T12:00:00") : undefined}
                  onChange={(date) => setStartDate(date ? date.toISOString().split("T")[0] : "")}
                />
              </div>
              <div className="flex-1 min-w-48">
                <Label htmlFor="endDate">End Date</Label>
                <DatePicker
                  value={endDate ? new Date(endDate + "T12:00:00") : undefined}
                  onChange={(date) => setEndDate(date ? date.toISOString().split("T")[0] : "")}
                />
              </div>
              <div className="flex items-end">
                <Button onClick={fetchAttendanceData} disabled={loading}>
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Loading...
                    </>
                  ) : (
                    "Refresh"
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {data && (
          <>
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Sessions</CardTitle>
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{data.summary.totalSessions}</div>
                  <p className="text-xs text-muted-foreground">
                    {data.summary.completedSessions} completed
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Hours</CardTitle>
                  <Clock className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {formatDuration(data.summary.totalDuration)}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {formatDuration(data.summary.averageDuration)} avg/session
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Completion Rate</CardTitle>
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{data.summary.completionRate}%</div>
                  <p className="text-xs text-muted-foreground">
                    sessions completed
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Projects</CardTitle>
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{data.summary.uniqueProjects}</div>
                  <p className="text-xs text-muted-foreground">
                    unique projects
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Active Session */}
            {data.activeSession && (
              <Card className="mb-8">
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Timer className="h-5 w-5 mr-2 text-green-500" />
                    Currently Active Session
                  </CardTitle>
                  <CardDescription>
                    You are currently checked in to a project
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold text-lg">{data.activeSession.projectName}</h3>
                      <p className="text-sm text-gray-600 flex items-center">
                        <MapPin className="h-4 w-4 mr-1" />
                        {data.activeSession.projectAddress}
                      </p>
                      <div className="flex items-center space-x-4 mt-2">
                        <span className="text-sm text-gray-500">
                          Checked in: {formatDateTime(data.activeSession.checkInTime)}
                        </span>
                        <Badge className={getWorkTypeColor(data.activeSession.workType)}>
                          {data.activeSession.workType}
                        </Badge>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold text-green-600">
                        {formatDuration(data.activeSession.currentDuration)}
                      </div>
                      <p className="text-sm text-gray-500">current duration</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Attendance by Date */}
            <Card>
              <CardHeader>
                <CardTitle>Daily Attendance</CardTitle>
                <CardDescription>
                  Your work sessions from {formatDate(data.dateRange.startDate)} to {formatDate(data.dateRange.endDate)}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {data.attendanceByDate.length === 0 ? (
                    <p className="text-gray-500 text-center py-8">No attendance data for the selected period</p>
                  ) : (
                    data.attendanceByDate.map((day) => (
                      <div key={day.date} className="border rounded-lg p-4">
                        <div className="flex items-center justify-between mb-4">
                          <div>
                            <h3 className="font-semibold text-lg">{formatDate(day.date)}</h3>
                            <p className="text-sm text-gray-600">
                              {day.sessions.length} sessions • {day.projectCount} projects
                            </p>
                          </div>
                          <div className="text-right">
                            <div className="text-xl font-bold">
                              {formatDuration(day.totalDuration)}
                            </div>
                            <p className="text-sm text-gray-500">total time</p>
                          </div>
                        </div>

                        <div className="space-y-3">
                          {day.sessions.map((session) => (
                            <div key={session.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                              <div className="flex-1">
                                <div className="flex items-center space-x-2 mb-1">
                                  <h4 className="font-medium">{session.projectName}</h4>
                                  <Badge className={getWorkTypeColor(session.workType)}>
                                    {session.workType}
                                  </Badge>
                                  <Badge className={getStatusColor(session.status)}>
                                    {session.status}
                                  </Badge>
                                </div>
                                <div className="flex items-center space-x-4 text-sm text-gray-600">
                                  <span className="flex items-center">
                                    <Clock className="h-4 w-4 mr-1" />
                                    {(() => {
                                      const dateStr = session.checkInTime
                                      const date = dateStr.includes('T') && !dateStr.includes('Z') && !dateStr.includes('+') && !dateStr.includes('-', 10)
                                        ? new Date(dateStr + 'Z')
                                        : new Date(dateStr)
                                      return date.toLocaleTimeString('en-US', {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                        hour12: true,
                                        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
                                      })
                                    })()}
                                  </span>
                                  {session.checkOutTime && (
                                    <span className="flex items-center">
                                      <CheckCircle className="h-4 w-4 mr-1" />
                                      {(() => {
                                        const dateStr = session.checkOutTime
                                        const date = dateStr.includes('T') && !dateStr.includes('Z') && !dateStr.includes('+') && !dateStr.includes('-', 10)
                                          ? new Date(dateStr + 'Z')
                                          : new Date(dateStr)
                                        return date.toLocaleTimeString('en-US', {
                                          hour: '2-digit',
                                          minute: '2-digit',
                                          hour12: true,
                                          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
                                        })
                                      })()}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="text-right">
                                <div className="font-semibold">
                                  {formatDuration(session.duration)}
                                </div>
                              </div>
                            </div>
                          ))}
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
