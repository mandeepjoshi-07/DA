"use client"

import { useState, useEffect, useRef } from "react"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  MapPin,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  Loader2,
  Navigation,
  Timer,
  History,
  Calendar
} from "lucide-react"
import { toast } from "sonner"
import WorkerNav from "../components/worker-nav"
import { WorkerLocationMap } from "@/components/workers/worker-location-map"
import { ProjectLocationMap } from "@/components/workers/project-location-map"
import api from "@/lib/axios"
import socketService from "@/lib/socket"

interface Project {
  id: string
  name: string
  locationAddress: string
  locationCity: string
  locationState: string
  locationZip: string
  hasCoordinates: boolean
  coordinates?: {
    latitude: number
    longitude: number
    radius: number
  }
}

interface ActiveSession {
  id: string
  projectId: string
  projectName: string
  projectAddress: string
  checkInTime: string
  workType: string
  notes: string
  currentDuration: number
  status: string
}

interface SessionHistory {
  id: string
  projectId: string
  projectName: string
  projectAddress: string
  checkInTime: string
  checkOutTime: string | null
  duration: number | null
  workType: string
  status: string
  notes: string | null
  workCompleted: string | null
  checkInLocation: any
  checkOutLocation: any
}

interface SessionHistoryResponse {
  sessions: SessionHistory[]
  statistics: {
    totalSessions: number
    totalDuration: number
    averageDuration: number
  }
}

export default function WorkerSessionsPage() {
  const { formatDate, formatDateTime } = useFormatting()
  const [user, setUser] = useState<any>(null)
  const [projects, setProjects] = useState<Project[]>([])
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(null)
  const [loading, setLoading] = useState(true)
  const [checkingIn, setCheckingIn] = useState(false)
  const [checkingOut, setCheckingOut] = useState(false)
  const [locationError, setLocationError] = useState("")
  const [verifyingLocation, setVerifyingLocation] = useState(false)
  const [locationVerification, setLocationVerification] = useState<any>(null)
  const [currentSessionDuration, setCurrentSessionDuration] = useState(0) // in seconds
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [isLocationTracking, setIsLocationTracking] = useState(false)
  const [locationTrackingError, setLocationTrackingError] = useState("")
  const [userLoaded, setUserLoaded] = useState(false)
  const locationIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const router = useRouter()

  // Session history state
  const [sessionHistory, setSessionHistory] = useState<SessionHistory[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyStats, setHistoryStats] = useState({
    totalSessions: 0,
    totalDuration: 0,
    averageDuration: 0
  })
  const [selectedProjectFilter, setSelectedProjectFilter] = useState("all")
  const [selectedWorkTypeFilter, setSelectedWorkTypeFilter] = useState("all")
  const [selectedStatusFilter, setSelectedStatusFilter] = useState("all")

  // Check-in form state
  const [selectedProject, setSelectedProject] = useState("")
  const [workType, setWorkType] = useState("")
  const [notes, setNotes] = useState("")

  // Check-out form state
  const [workCompleted, setWorkCompleted] = useState("")
  const [checkOutNotes, setCheckOutNotes] = useState("")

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

    fetchData()
  }, [router])

  // Listen for header checkout events to refresh active session
  useEffect(() => {
    const handleSessionRefresh = async () => {
      // Refresh active session when header checkout happens (which also checks out from project)
      try {
        const sessionResponse = await api.get("/api/workers/sessions")
        setActiveSession(sessionResponse.data.data.activeSession)
        // Also refresh session history - fetch it directly here to avoid dependency issues
        try {
          setHistoryLoading(true)
          const params: any = { limit: "1000" }
          if (selectedProjectFilter && selectedProjectFilter !== "all") {
            params.projectId = selectedProjectFilter
          }
          if (selectedWorkTypeFilter && selectedWorkTypeFilter !== "all") {
            params.workType = selectedWorkTypeFilter
          }
          if (selectedStatusFilter && selectedStatusFilter !== "all") {
            params.status = selectedStatusFilter
          }
          const historyResponse = await api.get("/api/workers/sessions/history", { params })
          const data: SessionHistoryResponse = historyResponse?.data?.data || []
          setSessionHistory(data.sessions)
          setHistoryStats(data.statistics)
        } catch (historyError) {
          console.error("Error refreshing session history:", historyError)
        } finally {
          setHistoryLoading(false)
        }
      } catch (error) {
        console.error("Error refreshing active session:", error)
      }
    }

    // Listen for custom event dispatched after header checkout
    window.addEventListener('sessionStatusRefresh', handleSessionRefresh)
    
    // Also listen for clock status refresh (header checkout)
    window.addEventListener('clockStatusRefresh', handleSessionRefresh)

    return () => {
      window.removeEventListener('sessionStatusRefresh', handleSessionRefresh)
      window.removeEventListener('clockStatusRefresh', handleSessionRefresh)
    }
  }, [selectedProjectFilter, selectedWorkTypeFilter, selectedStatusFilter])

  // Real-time timer for active session
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null

    if (activeSession) {
      // Calculate initial duration in seconds
      const checkInTime = new Date(activeSession.checkInTime).getTime()
      const now = Date.now()
      const initialDuration = Math.floor((now - checkInTime) / 1000) // in seconds
      setCurrentSessionDuration(initialDuration)
      setLastUpdated(new Date())

      // Update every second
      interval = setInterval(() => {
        const checkInTime = new Date(activeSession.checkInTime).getTime()
        const now = Date.now()
        const duration = Math.floor((now - checkInTime) / 1000) // in seconds
        console.log("Timer update:", duration, "seconds")
        setCurrentSessionDuration(duration)
        setLastUpdated(new Date())
      }, 1000)
    } else {
      setCurrentSessionDuration(0)
      setLastUpdated(null)
    }

    return () => {
      if (interval) {
        clearInterval(interval)
      }
    }
  }, [activeSession])

  // Auto-start location tracking when active session starts
  useEffect(() => {
    // Only proceed if user is loaded and not null/undefined and has required properties
    if (userLoaded && activeSession && user && user !== null && user !== undefined && user.id && user.company.id) {
      // Start location tracking automatically when session is active
      startLocationTracking()
    } else {
      // Stop location tracking when no active session or invalid user
      stopLocationTracking()
    }

    // Cleanup on unmount
    return () => {
      stopLocationTracking()
    }
  }, [activeSession, user, userLoaded]) // eslint-disable-line react-hooks/exhaustive-deps

  // Cleanup location tracking on unmount
  useEffect(() => {
    return () => {
      stopLocationTracking()
    }
  }, [])

  const fetchData = async () => {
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
      const userData = userResponse.data.data.user
      console.log('User data loaded:', userData)

      // Validate user data before setting
      if (userData && userData.id && userData.company.id) {
        setUser(userData)
        setUserLoaded(true)
      } else {
        console.error('Invalid user data received:', userData)
        toast.error("Invalid user data received. Please log in again.")
        localStorage.removeItem("workerToken")
        router.push("/workers/login")
        return
      }

      // Fetch projects
      const projectsResponse = await api.get("/api/workers/projects")
      setProjects(projectsResponse.data.data.projects)

      // Fetch active session
      const sessionResponse = await api.get("/api/workers/sessions")
      setActiveSession(sessionResponse.data.data.activeSession)

      // Fetch session history
      await fetchSessionHistory()
    } catch (error: any) {
      console.error("Error fetching data:", error)
      setUserLoaded(false)
      if (error.response?.status === 401) {
        localStorage.removeItem("workerToken")
        router.push("/workers/login")
      } else {
        toast.error("Failed to load data")
      }
    } finally {
      setLoading(false)
    }
  }

  const fetchSessionHistory = async () => {
    try {
      setHistoryLoading(true)

      const params: any = {
        limit: "1000" // Get all sessions
      }

      if (selectedProjectFilter && selectedProjectFilter !== "all") {
        params.projectId = selectedProjectFilter
      }
      if (selectedWorkTypeFilter && selectedWorkTypeFilter !== "all") {
        params.workType = selectedWorkTypeFilter
      }
      if (selectedStatusFilter && selectedStatusFilter !== "all") {
        params.status = selectedStatusFilter
      }

      const response = await api.get("/api/workers/sessions/history", { params })
      const data: SessionHistoryResponse = response?.data?.data || []

      setSessionHistory(data.sessions)
      setHistoryStats(data.statistics)
    } catch (error: any) {
      console.error("Error fetching session history:", error)
      if (error.response?.status === 401) {
        localStorage.removeItem("workerToken")
        router.push("/workers/login")
      } else {
        toast.error("Failed to load session history")
      }
    } finally {
      setHistoryLoading(false)
    }
  }

  const getCurrentLocation = (): Promise<{ latitude: number; longitude: number; accuracy: number }> => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation is not supported by this browser"))
        return
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy
          })
        },
        (error) => {
          let message = "Unable to get your location"
          switch (error.code) {
            case error.PERMISSION_DENIED:
              message = "Location access denied. Please enable location services."
              break
            case error.POSITION_UNAVAILABLE:
              message = "Location information unavailable."
              break
            case error.TIMEOUT:
              message = "Location request timed out."
              break
          }
          reject(new Error(message))
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 60000
        }
      )
    })
  }

  const getDetailedLocation = (): Promise<{
    latitude: number;
    longitude: number;
    accuracy: number;
    altitude: number | null;
    speed: number | null;
    heading: number | null;
  }> => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation is not supported by this browser"))
        return
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            altitude: position.coords.altitude,
            speed: position.coords.speed,
            heading: position.coords.heading
          })
        },
        (error) => {
          let message = "Unable to get your location"
          switch (error.code) {
            case error.PERMISSION_DENIED:
              message = "Location access denied. Please enable location services."
              break
            case error.POSITION_UNAVAILABLE:
              message = "Location information unavailable."
              break
            case error.TIMEOUT:
              message = "Location request timed out."
              break
          }
          reject(new Error(message))
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 30000 // 30 seconds for more frequent updates
        }
      )
    })
  }

  const sendLocationUpdate = async () => {
    if (!activeSession || !user) {
      console.warn('Cannot send location update: missing activeSession or user')
      return
    }

    // Check if user is null or undefined
    if (user === null || user === undefined) {
      console.warn('Cannot send location update: user is null or undefined')
      return
    }

    // Check if user has required properties
    if (!user.id || !user.company.id) {
      console.warn('Cannot send location update: user missing required properties (id or companyId)', {
        userId: user?.id,
        companyId: user?.company.id,
        userObject: user
      })
      return
    }

    try {
      const location = await getDetailedLocation()

      const locationData = {
        userId: user.id,
        workSessionId: activeSession.id,
        latitude: location.latitude,
        longitude: location.longitude,
        accuracy: location.accuracy,
        altitude: location.altitude || undefined,
        speed: location.speed || undefined,
        heading: location.heading || undefined,
        timestamp: new Date().toISOString(),
        companyId: user.company.id
      }

      // Send via Socket.IO
      socketService.sendLocationUpdate(locationData)

      console.log('Location update sent:', locationData)
    } catch (error: any) {
      console.error('Error sending location update:', error)
      setLocationTrackingError(error.message)
    }
  }

  const startLocationTracking = () => {
    if (!activeSession || !user) {
      console.warn('Cannot start location tracking: missing activeSession or user')
      return
    }

    // Check if user is null or undefined
    if (user === null || user === undefined) {
      console.warn('Cannot start location tracking: user is null or undefined')
      return
    }

    // Check if user has required properties
    if (!user.id || !user.company.id) {
      console.warn('Cannot start location tracking: user missing required properties (id or companyId)', {
        userId: user?.id,
        companyId: user?.company.id,
        userObject: user
      })
      return
    }

    console.log('Starting location tracking for user:', user.id, 'session:', activeSession.id)
    setIsLocationTracking(true)
    setLocationTrackingError("")

    // Connect to socket if not already connected
    socketService.connect()

    // Set up event listeners
    socketService.onLocationSaved((data) => {
      console.log('Location saved successfully:', data)
    })

    socketService.onLocationError((error) => {
      console.error('Location tracking error:', error)
      setLocationTrackingError(error.message)
    })

    // Send location update immediately
    sendLocationUpdate()

    // Set up interval to send location updates every 30 seconds
    locationIntervalRef.current = setInterval(() => {
      sendLocationUpdate()
    }, 30000) // 30 seconds
  }

  const stopLocationTracking = () => {
    setIsLocationTracking(false)
    setLocationTrackingError("")

    if (locationIntervalRef.current) {
      clearInterval(locationIntervalRef.current)
      locationIntervalRef.current = null
    }

    // Disconnect socket
    socketService.disconnect()
  }

  const handleCheckIn = async () => {
    if (!selectedProject || !workType) {
      toast.error("Please select a project and work type")
      return
    }

    setCheckingIn(true)
    setLocationError("")

    try {
      const location = await getCurrentLocation()

      const response = await api.post("/api/workers/sessions", {
        projectId: selectedProject,
        latitude: location.latitude,
        longitude: location.longitude,
        accuracy: location.accuracy,
        workType,
        notes,
      })

      const data = response.data

      if (data.success) {
        toast.success("Successfully checked in!")
        setSelectedProject("")
        setWorkType("")
        setNotes("")
        fetchData()
        
        // Dispatch custom event to refresh clock button if header session was created
        if (data.data?.headerSession) {
          window.dispatchEvent(new CustomEvent('clockStatusRefresh'))
        }
      } else {
        if (data.data?.verification?.isWithinRadius === false) {
          setLocationError(data.data.verification.message)
        } else {
          toast.error(data.error || "Failed to check in")
        }
      }
    } catch (error: any) {
      console.error("Check-in error:", error)
      if (error.message.includes("location")) {
        setLocationError(error.message)
      } else if (error.response?.data?.data?.verification?.isWithinRadius === false) {
        setLocationError(error.response.data.data.verification.message)
      } else {
        toast.error(error.response?.data?.error || "Failed to check in")
      }
    } finally {
      setCheckingIn(false)
    }
  }

  const handleCheckOut = async () => {
    if (!activeSession) return

    setCheckingOut(true)
    setLocationError("")

    try {
      const location = await getCurrentLocation()

      const response = await api.post("/api/workers/sessions", {
        sessionId: activeSession.id,
        latitude: location.latitude,
        longitude: location.longitude,
        accuracy: location.accuracy,
        workCompleted,
        notes: checkOutNotes,
      })

      const data = response.data

      if (data.success) {
        toast.success(`Successfully checked out! Work duration: ${data.data.session.duration} minutes`)
        setWorkCompleted("")
        setCheckOutNotes("")
        fetchData()
        
        // Dispatch custom event to refresh clock button (header session was also checked out)
        window.dispatchEvent(new CustomEvent('clockStatusRefresh'))
      } else {
        if (data.data?.verification?.isWithinRadius === false) {
          setLocationError(data.data.verification.message)
        } else {
          toast.error(data.error || "Failed to check out")
        }
      }
    } catch (error: any) {
      console.error("Check-out error:", error)
      if (error.message.includes("location")) {
        setLocationError(error.message)
      } else if (error.response?.data?.data?.verification?.isWithinRadius === false) {
        setLocationError(error.response.data.data.verification.message)
      } else {
        toast.error(error.response?.data?.error || "Failed to check out")
      }
    } finally {
      setCheckingOut(false)
    }
  }

  const handleVerifyLocation = async () => {
    if (!selectedProject) {
      toast.error("Please select a project first")
      return
    }

    setVerifyingLocation(true)
    setLocationError("")
    setLocationVerification(null)

    try {
      // Get current GPS location
      const location = await getCurrentLocation()

      // Call location verification API
      const response = await api.post("/api/workers/location/verify", {
        projectId: selectedProject,
        latitude: location.latitude,
        longitude: location.longitude,
        accuracy: location.accuracy,
        timestamp: new Date().toISOString()
      })

      const data = response.data

      if (data.success) {
        // Store verification results
        setLocationVerification(data.data)

        // Display verification results
        if (data.data.verification.isWithinRadius) {
          toast.success("Location verified! You are within the project radius.")
        } else {
          toast.error(`Location verification failed: ${data.data.verification.message}`)
        }
      } else {
        // Handle API errors
        if (data.data?.address) {
          setLocationError(`Project coordinates not set. Address: ${data.data.address}`)
          toast.error("Project location coordinates are not configured. Please contact administrator.")
        } else {
          toast.error(data.error || "Failed to verify location")
        }
      }
    } catch (error: any) {
      console.error("Location verification error:", error)

      // Handle different types of errors
      if (error.message.includes("location")) {
        setLocationError(error.message)
        toast.error(error.message)
      } else if (error.response?.data?.data?.address) {
        setLocationError(`Project coordinates not set. Address: ${error.response.data.data.address}`)
        toast.error("Project location coordinates are not configured. Please contact administrator.")
      } else if (error.response?.status === 401) {
        localStorage.removeItem("workerToken")
        router.push("/workers/login")
      } else {
        toast.error(error.response?.data?.error || "Failed to verify location. Please try again.")
      }
    } finally {
      setVerifyingLocation(false)
    }
  }

  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`
  }

  const formatDurationWithSeconds = (totalSeconds: number) => {
    const hours = Math.floor(totalSeconds / 3600)
    const mins = Math.floor((totalSeconds % 3600) / 60)
    const secs = totalSeconds % 60

    if (hours > 0) {
      return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
    } else {
      return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
    }
  }

  const getSelectedProjectDetails = () => {
    return projects.find(project => project.id === selectedProject)
  }

  // Filter change handlers
  const handleProjectFilterChange = (value: string) => {
    setSelectedProjectFilter(value)
  }

  const handleWorkTypeFilterChange = (value: string) => {
    setSelectedWorkTypeFilter(value)
  }

  const handleStatusFilterChange = (value: string) => {
    setSelectedStatusFilter(value)
  }

  // Apply filters
  const applyFilters = () => {
    fetchSessionHistory()
  }

  const clearFilters = () => {
    setSelectedProjectFilter("all")
    setSelectedWorkTypeFilter("all")
    setSelectedStatusFilter("all")
  }

  // Effect to fetch history when filters change
  useEffect(() => {
    if (user) {
      fetchSessionHistory()
    }
  }, [selectedProjectFilter, selectedWorkTypeFilter, selectedStatusFilter])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Loading sessions...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <WorkerNav user={user} onLogout={handleLogout} />

      {/* Main Content */}
      <div className="lg:ml-64 pt-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900">Work Sessions</h1>
            <p className="text-gray-600">Manage your work sessions and view session history</p>
          </div>

          {locationError && (
            <Alert variant="destructive" className="mb-6">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{locationError}</AlertDescription>
            </Alert>
          )}

          <Tabs defaultValue="current" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="current" className="flex items-center">
                <Timer className="h-4 w-4 mr-2" />
                Current Session
              </TabsTrigger>
              <TabsTrigger value="history" className="flex items-center">
                <History className="h-4 w-4 mr-2" />
                Session History
              </TabsTrigger>
              <TabsTrigger value="location" className="flex items-center">
                <MapPin className="h-4 w-4 mr-2" />
                Location Map
              </TabsTrigger>
            </TabsList>

            <TabsContent value="current" className="mt-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Left Column - Main Session Card */}
                <div className="space-y-6">
                  {/* Active Session or Check In Form */}
                  {activeSession ? (
                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center">
                          <Timer className="h-5 w-5 mr-2 text-green-500" />
                          Active Session
                        </CardTitle>
                        <CardDescription>
                          You are currently checked in to a project
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        {/* Real-time Timer Display */}
                        <div className="text-center p-4 bg-green-50 rounded-lg border border-green-200">
                          <div className="flex items-center justify-center mb-2">
                            <Timer className="h-6 w-6 text-green-600 mr-2 animate-pulse" />
                            <span className="text-sm font-medium text-green-800">Session Timer</span>
                            <div className="ml-2 w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                          </div>
                          <div className="text-3xl font-bold text-green-700 font-mono">
                            {formatDurationWithSeconds(currentSessionDuration)}
                          </div>
                          <div className="text-xs text-green-600 mt-1">
                            Running since {new Date(activeSession.checkInTime).toLocaleTimeString()}
                          </div>
                          <div className="text-xs text-gray-500 mt-1">
                            Last updated: {lastUpdated ? lastUpdated.toLocaleTimeString() : 'Starting...'}
                          </div>
                        </div>

                        <div>
                          <h3 className="font-semibold text-lg">{activeSession.projectName}</h3>
                          <p className="text-sm text-gray-600 flex items-center">
                            <MapPin className="h-4 w-4 mr-1" />
                            {activeSession.projectAddress}
                          </p>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <Label className="text-xs text-gray-500">Check-in Time</Label>
                            <p className="text-sm font-medium">
                              {formatDateTime(activeSession.checkInTime)}
                            </p>
                          </div>
                          <div>
                            <Label className="text-xs text-gray-500">Duration</Label>
                            <p className="text-sm font-medium text-green-600 font-mono">
                              {formatDurationWithSeconds(currentSessionDuration)}
                            </p>
                          </div>
                        </div>

                        <div>
                          <Label className="text-xs text-gray-500">Work Type</Label>
                          <Badge variant="outline" className="mt-1">
                            {activeSession.workType}
                          </Badge>
                        </div>

                        {/* Location Tracking Status */}
                        <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center">
                              <MapPin className="h-4 w-4 text-blue-600 mr-2" />
                              <span className="text-sm font-medium text-blue-800">Location Tracking</span>
                            </div>
                            <div className={`w-2 h-2 rounded-full ${isLocationTracking ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`}></div>
                          </div>
                          <div className="text-xs text-blue-700">
                            {isLocationTracking ? (
                              <span>✓ Tracking location every 30 seconds</span>
                            ) : (
                              <span>Location tracking inactive</span>
                            )}
                          </div>
                          {locationTrackingError && (
                            <div className="text-xs text-red-600 mt-1">
                              Error: {locationTrackingError}
                            </div>
                          )}
                        </div>

                        {activeSession.notes && (
                          <div>
                            <Label className="text-xs text-gray-500">Notes</Label>
                            <p className="text-sm text-gray-700 mt-1">{activeSession.notes}</p>
                          </div>
                        )}

                        <div className="space-y-3">
                          <div>
                            <Label htmlFor="workCompleted">Work Completed</Label>
                            <Textarea
                              id="workCompleted"
                              value={workCompleted}
                              onChange={(e) => setWorkCompleted(e.target.value)}
                              placeholder="Describe what work you completed..."
                              rows={3}
                            />
                          </div>

                          <div>
                            <Label htmlFor="checkOutNotes">Additional Notes</Label>
                            <Textarea
                              id="checkOutNotes"
                              value={checkOutNotes}
                              onChange={(e) => setCheckOutNotes(e.target.value)}
                              placeholder="Any additional notes..."
                              rows={2}
                            />
                          </div>

                          <div className="space-y-2">
                            {/* Manual Location Tracking Controls */}
                            <div className="flex gap-2">
                              <Button
                                onClick={startLocationTracking}
                                disabled={isLocationTracking}
                                variant="outline"
                                size="sm"
                                className="flex-1"
                              >
                                <MapPin className="mr-2 h-4 w-4" />
                                Start Tracking
                              </Button>
                              <Button
                                onClick={stopLocationTracking}
                                disabled={!isLocationTracking}
                                variant="outline"
                                size="sm"
                                className="flex-1"
                              >
                                <XCircle className="mr-2 h-4 w-4" />
                                Stop Tracking
                              </Button>
                            </div>

                            <Button
                              onClick={handleCheckOut}
                              disabled={checkingOut}
                              className="w-full"
                              variant="destructive"
                            >
                              {checkingOut ? (
                                <>
                                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                  Checking out...
                                </>
                              ) : (
                                <>
                                  <XCircle className="mr-2 h-4 w-4" />
                                  Check Out
                                </>
                              )}
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ) : (
                    /* Check In Form */
                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center">
                          <CheckCircle className="h-5 w-5 mr-2 text-blue-500" />
                          Check In
                        </CardTitle>
                        <CardDescription>
                          Start a new work session at a project location
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div>
                          <Label htmlFor="project">Select Project</Label>
                          <select 
                            value={selectedProject} 
                            onChange={(e) => {
                              setSelectedProject(e.target.value)
                              setLocationVerification(null)
                              setLocationError("")
                            }}
                            className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <option value="" disabled>Choose a project</option>
                            {projects.map((project) => (
                              <option key={project.id} value={project.id}>
                                {project.name} - {project.locationAddress}, {project.locationCity}
                                {project.hasCoordinates ? " ✓" : " (No coordinates)"}
                              </option>
                            ))}
                          </select>
                      </div>

                      <div>
                        <Label htmlFor="workType">Work Type</Label>
                        <select value={workType} onChange={(e) => setWorkType(e.target.value)} className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50">
                          <option value="" disabled>Select work type</option>
                          <option value="installation">Installation</option>
                          <option value="maintenance">Maintenance</option>
                          <option value="repair">Repair</option>
                          <option value="inspection">Inspection</option>
                          <option value="other">Other</option>
                        </select>
                      </div>

                      <div>
                        <Label htmlFor="notes">Notes (Optional)</Label>
                        <Textarea
                          id="notes"
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder="Add any notes about your work..."
                          rows={3}
                        />
                      </div>

                      {/* Selected Project Info */}
                      {selectedProject && (
                        <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                          <div className="flex items-center mb-2">
                            <MapPin className="h-4 w-4 text-blue-600 mr-2" />
                            <span className="text-sm font-medium text-blue-800">Selected Project</span>
                          </div>
                          <div className="text-sm text-blue-700">
                            <p className="font-medium">{getSelectedProjectDetails()?.name}</p>
                            <p className="text-xs">
                              {getSelectedProjectDetails()?.locationAddress}, {getSelectedProjectDetails()?.locationCity}
                              {getSelectedProjectDetails()?.hasCoordinates ? " ✓ GPS" : " (No GPS)"}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Verify Location Button */}
                      <Button
                        onClick={handleVerifyLocation}
                        disabled={verifyingLocation || !selectedProject}
                        variant="outline"
                        className="w-full"
                      >
                        {verifyingLocation ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Verifying Location...
                          </>
                        ) : (
                          <>
                            <MapPin className="mr-2 h-4 w-4" />
                            Verify Location
                          </>
                        )}
                      </Button>

                      {/* Location Verification Results */}
                      {locationVerification && (
                        <div className={`p-4 rounded-lg border ${locationVerification.verification.isWithinRadius
                            ? 'bg-green-50 border-green-200'
                            : 'bg-red-50 border-red-200'
                          }`}>
                          <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center">
                              {locationVerification.verification.isWithinRadius ? (
                                <CheckCircle className="h-5 w-5 text-green-600 mr-2" />
                              ) : (
                                <XCircle className="h-5 w-5 text-red-600 mr-2" />
                              )}
                              <h4 className={`font-semibold ${locationVerification.verification.isWithinRadius
                                  ? 'text-green-800'
                                  : 'text-red-800'
                                }`}>
                                Location Verification {locationVerification.verification.isWithinRadius ? 'Successful' : 'Failed'}
                              </h4>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setLocationVerification(null)}
                              className="text-gray-500 hover:text-gray-700"
                            >
                              <XCircle className="h-4 w-4" />
                            </Button>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                            <div className="space-y-2">
                              <div className="flex justify-between">
                                <span className="text-gray-600">Distance:</span>
                                <span className="font-medium">
                                  {locationVerification.verification.distance.toFixed(2)} meters
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-gray-600">Project Radius:</span>
                                <span className="font-medium">
                                  {locationVerification.verification.radius} meters
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-gray-600">Accuracy:</span>
                                <span className="font-medium">
                                  {locationVerification.accuracy ? `±${locationVerification.accuracy.toFixed(0)}m` : 'Unknown'}
                                </span>
                              </div>
                            </div>

                            <div className="space-y-2">
                              <div>
                                <span className="text-gray-600 block">Project:</span>
                                <span className="font-medium">{locationVerification.project.name}</span>
                              </div>
                              <div>
                                <span className="text-gray-600 block">Address:</span>
                                <span className="font-medium text-xs">
                                  {locationVerification.project.location.address}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className={`mt-3 p-3 rounded ${locationVerification.verification.isWithinRadius
                              ? 'bg-green-100'
                              : 'bg-red-100'
                            }`}>
                            <p className={`text-sm font-medium ${locationVerification.verification.isWithinRadius
                                ? 'text-green-800'
                                : 'text-red-800'
                              }`}>
                              {locationVerification.verification.message}
                            </p>
                          </div>
                        </div>
                      )}

                      <Button
                        onClick={handleCheckIn}
                        disabled={checkingIn || !selectedProject || !workType}
                        className="w-full"
                      >
                        {checkingIn ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Checking in...
                          </>
                        ) : (
                          <>
                            <Navigation className="mr-2 h-4 w-4" />
                            Check In
                          </>
                        )}
                      </Button>
                    </CardContent>
                  </Card>
                )}
              </div>

              {/* Right Column - Location Services and Project Location */}
              <div className="space-y-6">
                {/* Location Services */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <MapPin className="h-5 w-5 mr-2 text-orange-500" />
                      Location Services
                    </CardTitle>
                    <CardDescription>
                      Location verification is required for check-in/out
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <h4 className="font-medium">How it works:</h4>
                      <ul className="text-sm text-gray-600 space-y-1">
                        <li>• Select a project and click "Verify Location" to check your position</li>
                        <li>• You must be within the project radius to check in</li>
                        <li>• Location accuracy improves with GPS signal strength</li>
                        <li>• Use the verify button to test your location before checking in</li>
                      </ul>
                    </div>

                    <div className="p-4 bg-blue-50 rounded-lg">
                      <h4 className="font-medium text-blue-900 mb-2">Location Requirements</h4>
                      <ul className="text-sm text-blue-800 space-y-1">
                        <li>• Enable location services in your browser</li>
                        <li>• Allow location access when prompted</li>
                        <li>• Ensure you're at the project site</li>
                        <li>• Wait for GPS signal to stabilize</li>
                      </ul>
                    </div>

                    <div className="p-4 bg-yellow-50 rounded-lg">
                      <h4 className="font-medium text-yellow-900 mb-2">Troubleshooting</h4>
                      <ul className="text-sm text-yellow-800 space-y-1">
                        <li>• Refresh the page if location fails</li>
                        <li>• Move to an area with better GPS signal</li>
                        <li>• Check browser location permissions</li>
                        <li>• Contact support if issues persist</li>
                      </ul>
                    </div>
                  </CardContent>
                </Card>

              </div>
            </div>

            {/* Project Location Map - Only show when there's an active session, in a new row */}
            {activeSession && (() => {
              const project = projects.find(p => p.id === activeSession.projectId)
              return project?.coordinates ? (
                <div className="mt-8">
                  <ProjectLocationMap
                    projectLocation={{
                      latitude: project.coordinates.latitude,
                      longitude: project.coordinates.longitude,
                      radius: project.coordinates.radius,
                      address: project.locationAddress,
                      city: project.locationCity,
                      state: project.locationState,
                      zip: project.locationZip
                    }}
                    projectName={activeSession.projectName}
                  />
                </div>
              ) : null
            })()}
          </TabsContent>

          <TabsContent value="history" className="mt-6">
            <div className="space-y-6">
              {/* Statistics Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center">
                      <Clock className="h-8 w-8 text-blue-500 mr-3" />
                      <div>
                        <p className="text-sm text-gray-600">Total Sessions</p>
                        <p className="text-2xl font-bold">{historyStats?.totalSessions || 0}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center">
                      <Timer className="h-8 w-8 text-green-500 mr-3" />
                      <div>
                        <p className="text-sm text-gray-600">Total Hours</p>
                        <p className="text-2xl font-bold">{formatDuration(historyStats?.totalDuration || 0)}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center">
                      <Calendar className="h-8 w-8 text-purple-500 mr-3" />
                      <div>
                        <p className="text-sm text-gray-600">Avg Duration</p>
                        <p className="text-2xl font-bold">{formatDuration(historyStats?.averageDuration || 0)}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Filters */}
              <Card>
                <CardHeader>
                  <CardTitle>Filter Sessions</CardTitle>
                  <CardDescription>Filter your session history by project, work type, or status</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div>
                      <Label htmlFor="projectFilter">Project</Label>
                      <select 
                        value={selectedProjectFilter} 
                        onChange={(e) => handleProjectFilterChange(e.target.value)} 
                        className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <option value="" disabled>All projects</option>
                        <option value="all">All projects</option>
                        {projects.map((project) => (
                          <option key={project.id} value={project.id}>
                            {project.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label htmlFor="workTypeFilter">Work Type</Label>
                      <select value={selectedWorkTypeFilter} onChange={(e) => handleWorkTypeFilterChange(e.target.value)} className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50">
                        <option value="" disabled>All types</option>
                        <option value="all">All types</option>
                        <option value="installation">Installation</option>
                        <option value="maintenance">Maintenance</option>
                        <option value="repair">Repair</option>
                        <option value="inspection">Inspection</option>
                        <option value="other">Other</option>
                      </select>
                    </div>
                    <div>
                      <Label htmlFor="statusFilter">Status</Label>
                      <select value={selectedStatusFilter} onChange={(e) => handleStatusFilterChange(e.target.value)} className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50">
                        <option value="" disabled>All statuses</option>
                        <option value="all">All statuses</option>
                        <option value="active">Active</option>
                        <option value="completed">Completed</option>
                      </select>
                    </div>
                    <div className="flex items-end">
                      <Button onClick={clearFilters} variant="outline" className="w-full">
                        Clear Filters
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Session History Table */}
              <Card>
                <CardHeader>
                  <CardTitle>Session History</CardTitle>
                  <CardDescription>
                    {sessionHistory?.length || 0} sessions found
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {historyLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="h-8 w-8 animate-spin mr-2" />
                      <span>Loading session history...</span>
                    </div>
                  ) : !sessionHistory || sessionHistory.length === 0 ? (
                    <div className="text-center py-8">
                      <History className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-500">No sessions found</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Project</TableHead>
                              <TableHead>Work Type</TableHead>
                              <TableHead>Check In</TableHead>
                              <TableHead>Check Out</TableHead>
                              <TableHead>Duration</TableHead>
                              <TableHead>Status</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {sessionHistory?.map((session) => (
                              <TableRow key={session.id}>
                                <TableCell>
                                  <div>
                                    <p className="font-medium">{session.projectName}</p>
                                    <p className="text-sm text-gray-500">{session.projectAddress}</p>
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <Badge variant="outline">{session.workType}</Badge>
                                </TableCell>
                                <TableCell>
                                  <div>
                                    {(() => {
                                      const dateStr = session.checkInTime
                                      const date = dateStr.includes('T') && !dateStr.includes('Z') && !dateStr.includes('+') && !dateStr.includes('-', 10)
                                        ? new Date(dateStr + 'Z')
                                        : new Date(dateStr)
                                      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
                                      return (
                                        <>
                                          <p className="text-sm">{formatDate(date.toISOString())}</p>
                                          <p className="text-xs text-gray-500">{date.toLocaleTimeString('en-US', {
                                            hour: '2-digit',
                                            minute: '2-digit',
                                            hour12: true,
                                            timeZone
                                          })}</p>
                                        </>
                                      )
                                    })()}
                                  </div>
                                </TableCell>
                                <TableCell>
                                  {session.checkOutTime ? (
                                    <div>
                                      {(() => {
                                        const dateStr = session.checkOutTime
                                        const date = dateStr.includes('T') && !dateStr.includes('Z') && !dateStr.includes('+') && !dateStr.includes('-', 10)
                                          ? new Date(dateStr + 'Z')
                                          : new Date(dateStr)
                                        const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
                                        return (
                                          <>
                                            <p className="text-sm">{formatDate(date.toISOString())}</p>
                                            <p className="text-xs text-gray-500">{date.toLocaleTimeString('en-US', {
                                              hour: '2-digit',
                                              minute: '2-digit',
                                              hour12: true,
                                              timeZone
                                            })}</p>
                                          </>
                                        )
                                      })()}
                                    </div>
                                  ) : (
                                    <span className="text-gray-400">-</span>
                                  )}
                                </TableCell>
                                <TableCell>
                                  {session.duration ? (
                                    <span className="font-mono">{formatDuration(session.duration)}</span>
                                  ) : (
                                    <span className="text-gray-400">-</span>
                                  )}
                                </TableCell>
                                <TableCell>
                                  <Badge
                                    variant={session.status === "completed" ? "default" : "secondary"}
                                    className={session.status === "completed" ? "bg-green-100 text-green-800" : ""}
                                  >
                                    {session.status}
                                  </Badge>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>

                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>


          <TabsContent value="location" className="mt-6">
            <div className="space-y-6">
              {activeSession ? (
                <WorkerLocationMap
                  workSessionId={activeSession.id}
                  userId={user?.id || ""}
                  companyId={user?.company?.id || ""}
                  workerName={`${user?.firstName || ""} ${user?.lastName || ""}`.trim() || "Associate"}
                  projectName={activeSession.projectName}
                  className="w-full"
                />
              ) : (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center py-12">
                    <MapPin className="h-12 w-12 text-gray-400 mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No Active Session</h3>
                    <p className="text-gray-500 text-center max-w-md">
                      You need to be checked into an active work session to view location tracking data.
                    </p>
                  </CardContent>
                </Card>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
    </div >
  )
}
