"use client"

import { useState, useEffect } from "react"
import { useSearchParams } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { MapPin, Clock, Users, Navigation, Phone, RefreshCw, AlertCircle, Filter, Calendar } from "lucide-react"
import { DatePicker } from "@/components/ui/date-picker"
import { useWorkerTracking } from "@/hooks/use-worker-tracking"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { WorkerList } from "@/components/dashboard/worker-list"
import { WorkerMap } from "@/components/dashboard/worker-map"
import { LocationLogsList } from "@/components/dashboard/location-logs-list"
import { WorkerActivityLogs } from "@/components/dashboard/worker-activity-logs"
import { Alert, AlertDescription } from "@/components/ui/alert"

export default function WorkerTrackingPage() {
  const { getDatePlaceholder } = usePreferences()
  const searchParams = useSearchParams()
  
  // Get date from query params if present, otherwise default to last 30 days
  const dateFromParams = searchParams.get("date")
  const today = new Date()
  const thirtyDaysAgo = new Date(today)
  thirtyDaysAgo.setDate(today.getDate() - 30)
  
  // If date is provided in params, use that date for both from and to
  // Otherwise use default 30 days range
  const defaultDateFrom = dateFromParams ? new Date(dateFromParams + "T12:00:00") : thirtyDaysAgo
  const defaultDateTo = dateFromParams ? new Date(dateFromParams + "T12:00:00") : today

  // Get workerId from query params if present
  const workerIdFromParams = searchParams.get("workerId")
  const [selectedWorker, setSelectedWorker] = useState<string | null>(workerIdFromParams)
  const [dateFrom, setDateFrom] = useState<Date | undefined>(defaultDateFrom)
  const [dateTo, setDateTo] = useState<Date | undefined>(defaultDateTo)
  const [dateRangeError, setDateRangeError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<string>("activity")

  const {
    workers,
    projects,
    projectsWithWorkers,
    locationLogs,
    activityLogs,
    stats,
    loading,
    error,
    selectedProjectId,
    setSelectedProjectId,
    showTrails,
    setShowTrails,
    refreshData,
    fetchLocationLogs,
    fetchActivityLogs,
    getFilteredWorkers
  } = useWorkerTracking()

  const filteredWorkers = getFilteredWorkers()
  const selectedProject = projectsWithWorkers.find(p => p.id === selectedProjectId)

  const toDateStr = (d: Date | undefined, endOfDay = false): string | undefined => {
    if (!d) return undefined
    const yyyy = d.getFullYear()
    const mm = String(d.getMonth() + 1).padStart(2, "0")
    const dd = String(d.getDate()).padStart(2, "0")
    return endOfDay ? `${yyyy}-${mm}-${dd}T23:59:59.999Z` : `${yyyy}-${mm}-${dd}T00:00:00.000Z`
  }

  // Set worker and date from query params when workers are loaded
  useEffect(() => {
    const workerIdFromParams = searchParams.get("workerId")
    const dateFromParams = searchParams.get("date")
    
    const hasParams = !!(workerIdFromParams && dateFromParams)
    
    // Update date if provided in params
    if (dateFromParams) {
      setDateFrom(new Date(dateFromParams + "T12:00:00"))
      setDateTo(new Date(dateFromParams + "T12:00:00"))
    }
    
    // Set worker if provided in params
    if (workerIdFromParams && workers.length > 0) {
      const workerExists = workers.some(w => w.id === workerIdFromParams)
      if (workerExists) {
        setSelectedWorker(workerIdFromParams)
        
        // If both workerId and date are present, fetch filtered data immediately
        if (hasParams) {
          const fromDate = `${dateFromParams}T00:00:00.000Z`
          const toDate = `${dateFromParams}T23:59:59.999Z`
          
          // Fetch filtered data for worker and date across all projects
          Promise.all([
            fetchLocationLogs(undefined, workerIdFromParams, fromDate, toDate),
            fetchActivityLogs(undefined, workerIdFromParams, fromDate, toDate)
          ])
        } else if (workerIdFromParams) {
          // Only workerId provided, fetch data for worker
          const fromDate = toDateStr(dateFrom)
          const toDate = toDateStr(dateTo, true)
          
          if (selectedProjectId) {
            Promise.all([
              fetchLocationLogs(selectedProjectId, workerIdFromParams, fromDate, toDate),
              fetchActivityLogs(selectedProjectId, workerIdFromParams, fromDate, toDate)
            ])
          } else {
            Promise.all([
              fetchLocationLogs(undefined, workerIdFromParams, fromDate, toDate),
              fetchActivityLogs(undefined, workerIdFromParams, fromDate, toDate)
            ])
          }
        }
      }
    } else if (!workerIdFromParams && !dateFromParams) {
      // No params - reset to default behavior
      // Don't fetch here, let the normal flow handle it
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, workers.length])
  
  // Filter projects by selected worker when "All Projects" is selected
  const filteredProjectsForGeofences = !selectedProjectId && selectedWorker
    ? projectsWithWorkers.filter(project => 
        project.activeWorkSessions.some(session => session.workerId === selectedWorker)
      )
    : projectsWithWorkers

  const handleWorkerSelect = (workerId: string | null) => {
    setSelectedWorker(workerId)
    // Fetch location logs and activity logs for the specific worker when selected
    if (selectedProjectId && workerId) {
      const fromDate = toDateStr(dateFrom)
      const toDate = toDateStr(dateTo, true)
      Promise.all([
        fetchLocationLogs(selectedProjectId, workerId, fromDate, toDate),
        fetchActivityLogs(selectedProjectId, workerId, fromDate, toDate)
      ])
    } else if (selectedProjectId) {
      // If no worker selected, fetch all logs for the project
      const fromDate = toDateStr(dateFrom)
      const toDate = toDateStr(dateTo, true)
      Promise.all([
        fetchLocationLogs(selectedProjectId, undefined, fromDate, toDate),
        fetchActivityLogs(selectedProjectId, undefined, fromDate, toDate)
      ])
    } else if (!selectedProjectId && workerId) {
      // When "All Projects" is selected and a worker is selected, fetch all location logs for that worker
      const fromDate = toDateStr(dateFrom)
      const toDate = toDateStr(dateTo, true)
      Promise.all([
        fetchLocationLogs(undefined, workerId, fromDate, toDate),
        fetchActivityLogs(undefined, workerId, fromDate, toDate)
      ])
    }
  }

  const handleLiveLocationClick = (workerId: string) => {
    setSelectedWorker(workerId)
    // Fetch location logs and activity logs for the specific worker
    if (selectedProjectId) {
      const fromDate = toDateStr(dateFrom)
      const toDate = toDateStr(dateTo, true)
      Promise.all([
        fetchLocationLogs(selectedProjectId, workerId, fromDate, toDate),
        fetchActivityLogs(selectedProjectId, workerId, fromDate, toDate)
      ])
    } else {
      // When "All Projects" is selected, fetch all location logs for that worker
      const fromDate = toDateStr(dateFrom)
      const toDate = toDateStr(dateTo, true)
      Promise.all([
        fetchLocationLogs(undefined, workerId, fromDate, toDate),
        fetchActivityLogs(undefined, workerId, fromDate, toDate)
      ])
    }
  }

  const handleDateRangeChange = () => {
    // Validate date range
    if (dateFrom && dateTo) {
      if (dateFrom > dateTo) {
        setDateRangeError("From date must be less than or equal to To date")
        return
      }
    }

    setDateRangeError(null)

    if (selectedProjectId) {
      // Ensure dates include full day range (start of day to end of day)
      const fromDate = toDateStr(dateFrom)
      const toDate = toDateStr(dateTo, true)

      Promise.all([
        fetchLocationLogs(selectedProjectId, selectedWorker || undefined, fromDate, toDate),
        fetchActivityLogs(selectedProjectId, selectedWorker || undefined, fromDate, toDate)
      ])
    }
  }

  const handleDateFromChange = (d: Date | undefined) => {
    setDateFrom(d)
    setDateRangeError(null)

    // If from date is greater than to date, adjust to date
    if (d && dateTo && d > dateTo) {
      setDateTo(d)
    }
  }

  const handleDateToChange = (d: Date | undefined) => {
    setDateTo(d)
    setDateRangeError(null)

    // If to date is less than from date, adjust from date
    if (d && dateFrom && d < dateFrom) {
      setDateFrom(d)
    }
  }

  const isValidDateRange = (): boolean => {
    if (!dateFrom || !dateTo) return false
    return dateFrom <= dateTo
  }

  const handleClearDateRange = () => {
    setDateFrom(undefined)
    setDateTo(undefined)
    setDateRangeError(null)

    // Fetch all data without date restrictions
    if (selectedProjectId) {
      Promise.all([
        fetchLocationLogs(selectedProjectId, selectedWorker || undefined, undefined, undefined),
        fetchActivityLogs(selectedProjectId, selectedWorker || undefined, undefined, undefined)
      ])
    }
  }

  const hasDateRange = (): boolean => {
    return !!(dateFrom && dateTo)
  }

  // Clear filters when "All Projects" is selected (but not if params are present)
  useEffect(() => {
    const workerIdFromParams = searchParams.get("workerId")
    const dateFromParams = searchParams.get("date")
    const hasParams = !!(workerIdFromParams && dateFromParams)
    
    // Don't clear if params are present
    if (hasParams) {
      return
    }
    
    if (!selectedProjectId) {
      // Clear date range filter
      setDateFrom(undefined)
      setDateTo(undefined)
      setDateRangeError(null)
      // Clear worker selection only if not set from params
      if (!workerIdFromParams) {
        setSelectedWorker(null)
      }
    }
  }, [selectedProjectId, searchParams])

  // Auto-apply date range when date inputs change or project/worker changes
  useEffect(() => {
    if (selectedProjectId) {
      if (dateFrom && dateTo && isValidDateRange()) {
        setDateRangeError(null)
        const fromDate = toDateStr(dateFrom)
        const toDate = toDateStr(dateTo, true)
        Promise.all([
          fetchLocationLogs(selectedProjectId, selectedWorker || undefined, fromDate, toDate),
          fetchActivityLogs(selectedProjectId, selectedWorker || undefined, fromDate, toDate)
        ])
      } else if (dateFrom && dateTo && !isValidDateRange()) {
        setDateRangeError("From date must be less than or equal to To date")
      } else if (!dateFrom && !dateTo) {
        // No date filter - fetch all data
        setDateRangeError(null)
        Promise.all([
          fetchLocationLogs(selectedProjectId, selectedWorker || undefined, undefined, undefined),
          fetchActivityLogs(selectedProjectId, selectedWorker || undefined, undefined, undefined)
        ])
      }
    }
  }, [selectedProjectId, dateFrom, dateTo, selectedWorker]) // eslint-disable-line react-hooks/exhaustive-deps


  if (error) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Associates Tracking</h1>
            <p className="text-muted-foreground">
              {selectedProject
                ? `${selectedProject.name} (${selectedProject.activeWorkerCount} associates)`
                : 'Real-time location tracking and monitoring of field associates'
              }
            </p>
          </div>
          <Button onClick={refreshData} className="h-9 px-3 border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground">
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            {error}. Please try refreshing the page or contact support if the problem persists.
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="md:flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Associate Tracking</h1>
          <p className="text-muted-foreground">
            {selectedProject
              ? `${selectedProject.name} (${selectedProject.activeWorkerCount} associates)`
              : 'Real-time location tracking and monitoring of field associates'
            }
          </p>
        </div>
        <Button onClick={refreshData} className="h-9 px-3 border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground" disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Project Filter */}
      <Card className="hidden">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Project Filter
          </CardTitle>
          <CardDescription>Select a project to view workers and their location data</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <Select value={selectedProjectId || "all"} onValueChange={(value) => setSelectedProjectId(value === "all" ? null : value)}>
                  {/* @ts-ignore */}
                  <SelectTrigger>
                    <SelectValue placeholder="Select a project" />
                  </SelectTrigger>
                  {/* @ts-ignore */}
                  <SelectContent>
                    {/* @ts-ignore */}
                    <SelectItem value="all">All Projects</SelectItem>
                    {projectsWithWorkers.map((project) => (
                      /* @ts-ignore */
                      <SelectItem key={project.id} value={project.id}>
                        {project.name} ({project.activeWorkerCount} workers)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Date Range Filter */}
            {selectedProjectId && (
              <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-gray-500" />
                  <span className="text-sm font-medium">Date Range:</span>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    className="h-9 px-3 border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground"
                    onClick={() => {
                      const today = new Date()
                      const sevenDaysAgo = new Date(today)
                      sevenDaysAgo.setDate(today.getDate() - 7)
                      setDateFrom(sevenDaysAgo)
                      setDateTo(today)
                      // Trigger fetch after state update
                      setTimeout(() => {
                        if (selectedProjectId) {
                          const fromDate = toDateStr(sevenDaysAgo)
                          const toDate = toDateStr(today, true)
                          Promise.all([
                            fetchLocationLogs(selectedProjectId, selectedWorker || undefined, fromDate, toDate),
                            fetchActivityLogs(selectedProjectId, selectedWorker || undefined, fromDate, toDate)
                          ])
                        }
                      }, 0)
                    }}
                  >
                    Last 7 Days
                  </Button>
                  <Button
                    className="h-9 px-3 border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground"
                    onClick={() => {
                      const today = new Date()
                      const thirtyDaysAgo = new Date(today)
                      thirtyDaysAgo.setDate(today.getDate() - 30)
                      setDateFrom(thirtyDaysAgo)
                      setDateTo(today)
                      // Trigger fetch after state update
                      setTimeout(() => {
                        if (selectedProjectId) {
                          const fromDate = toDateStr(thirtyDaysAgo)
                          const toDate = toDateStr(today, true)
                          Promise.all([
                            fetchLocationLogs(selectedProjectId, selectedWorker || undefined, fromDate, toDate),
                            fetchActivityLogs(selectedProjectId, selectedWorker || undefined, fromDate, toDate)
                          ])
                        }
                      }, 0)
                    }}
                  >
                    Last 30 Days
                  </Button>
                  <Button
                    className="h-9 px-3 border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground"
                    onClick={() => {
                      const today = new Date()
                      const threeMonthsAgo = new Date(today)
                      threeMonthsAgo.setMonth(today.getMonth() - 3)
                      setDateFrom(threeMonthsAgo)
                      setDateTo(today)
                      // Trigger fetch after state update
                      setTimeout(() => {
                        if (selectedProjectId) {
                          const fromDate = toDateStr(threeMonthsAgo)
                          const toDate = toDateStr(today, true)
                          Promise.all([
                            fetchLocationLogs(selectedProjectId, selectedWorker || undefined, fromDate, toDate),
                            fetchActivityLogs(selectedProjectId, selectedWorker || undefined, fromDate, toDate)
                          ])
                        }
                      }, 0)
                    }}
                  >
                    Last 3 Months
                  </Button>
                </div>
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <DatePicker
                      value={dateFrom}
                      onChange={handleDateFromChange}
                      className="w-40"
                    />
                    <span className="text-gray-500">to</span>
                    <DatePicker
                      value={dateTo}
                      onChange={handleDateToChange}
                      className="w-40"
                      disabled={dateFrom ? (date) => date < dateFrom : undefined}
                    />
                    <Button
                      className="h-9 px-3 bg-primary text-primary-foreground hover:bg-primary/90"
                      onClick={handleDateRangeChange}
                      disabled={loading || (hasDateRange() && !isValidDateRange())}
                    >
                      Apply
                    </Button>
                    {hasDateRange() && (
                      <Button
                        className="h-9 px-3 border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground"
                        onClick={handleClearDateRange}
                        disabled={loading}
                      >
                        Clear
                      </Button>
                    )}
                  </div>
                  {dateRangeError && (
                    <div className="text-sm text-red-500 flex items-center gap-1">
                      <AlertCircle className="h-4 w-4" />
                      {dateRangeError}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Tracking Stats */}
      <div className="grid gap-4 md:grid-cols-3 hidden">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Users className="h-4 w-4" />
              Active Workers
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {selectedProject
                ? `${selectedProject.activeWorkerCount}`
                : (stats ? `${stats.onSiteWorkers}/${stats.totalWorkers}` : '0/0')
              }
            </div>
            <p className="text-xs text-muted-foreground">
              {selectedProject ? `${selectedProject.name} (${selectedProject.activeWorkerCount} workers)` : 'Currently on site'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Active Projects</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {selectedProject ? '1' : (stats?.activeProjects || 0)}
            </div>
            <p className="text-xs text-muted-foreground">
              {selectedProject ? `${selectedProject.name} (${selectedProject.activeWorkerCount} workers)` : 'With workers on site'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Location Logs</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{locationLogs.length}</div>
            <p className="text-xs text-muted-foreground">
              {selectedProject ? `${selectedProject.name} (${selectedProject.activeWorkerCount} workers)` : 'Total logs'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs for different views */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList
  className="
    flex 
    w-full 
    overflow-x-auto 
    gap-3 
    no-scrollbar 
    py-1
    justify-between
  "
>
  <TabsTrigger
    value="activity"
    className="flex  whitespace-nowrap items-center gap-2 px-4 py-2 w-full "
  >
    <Clock className="h-4 w-4" />
    Associate Activity Logs
  </TabsTrigger>

  <TabsTrigger
    value="map"
    className="flex whitespace-nowrap items-center gap-2 px-4 py-2 w-full "
  >
    <MapPin className="h-4 w-4" />
    Live Location Map
  </TabsTrigger>

  <TabsTrigger
    value="location"
    className="flex whitespace-nowrap items-center gap-2 px-4 py-2 w-full "
  >
    <Navigation className="h-4 w-4" />
    Location Logs
  </TabsTrigger>
</TabsList>


        {/* Worker Activity Logs Tab */}
        <TabsContent value="activity" className="space-y-6">
          <WorkerActivityLogs
            projectId={selectedProjectId || undefined}
            workerId={selectedWorker || undefined}
            dateFrom={toDateStr(dateFrom)}
            dateTo={toDateStr(dateTo, true)}
          />
        </TabsContent>

        {/* Live Location Map Tab */}
        <TabsContent value="map" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-1">
            {/* Map - Takes 3/5 of the width */}
            <div className="lg:col-span-12">
              <WorkerMap
                workers={selectedWorker ? filteredWorkers.filter(w => w.id === selectedWorker) : filteredWorkers}
                projects={projects}
                projectsWithWorkers={projectsWithWorkers}
                locationLogs={locationLogs}
                selectedWorker={selectedWorker}
                onWorkerSelect={handleWorkerSelect}
                selectedProject={selectedProject}
                showTrails={showTrails}
              />
            </div>

            {/* Worker List - Takes 2/5 of the width */}
            {/* <div className="lg:col-span-2">
              <WorkerList
                workers={filteredWorkers}
                selectedWorker={selectedWorker}
                onWorkerSelect={handleWorkerSelect}
                onLiveLocationClick={handleLiveLocationClick}
                loading={loading}
                selectedProject={selectedProject}
                locationLogs={locationLogs}
              />
            </div> */}
          </div>
        </TabsContent>

        {/* Location Logs Tab */}
        <TabsContent value="location" className="space-y-6">
          <LocationLogsList
            projectId={selectedProjectId || undefined}
            workerId={selectedWorker || undefined}
            dateFrom={toDateStr(dateFrom)}
            dateTo={toDateStr(dateTo, true)}
          />
        </TabsContent>
      </Tabs>

      {/* Project Geofences */}
      <Card className="hidden">
        <CardHeader>
          <CardTitle>Project Geofences</CardTitle>
          <CardDescription>
            {selectedProject
              ? `Geofence details for ${selectedProject.name}`
              : !selectedProjectId && selectedWorker
              ? `Projects where the selected associate is assigned`
              : 'Defined work areas and associate presence monitoring'
            }
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="grid gap-4 md:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="p-4 border rounded-lg animate-pulse">
                  <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                  <div className="h-3 bg-gray-200 rounded w-1/2 mb-3"></div>
                  <div className="h-3 bg-gray-200 rounded w-2/3"></div>
                </div>
              ))}
            </div>
          ) : selectedProject ? (
            <div className="grid gap-4 md:grid-cols-1">
              <div className="p-4 border rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-medium">{selectedProject.name}</h4>
                  <Badge className={selectedProject.activeWorkerCount > 0 ? "bg-primary text-primary-foreground" : "text-primary-foreground"}>
                    {selectedProject.activeWorkerCount} workers
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground mb-3">{selectedProject.address}</p>
                <div className="flex items-center gap-2 text-sm">
                  <Navigation className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">{selectedProject.geofence.radius}m radius geofence</span>
                </div>
              </div>
            </div>
          ) : filteredProjectsForGeofences.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <MapPin className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>
                {!selectedProjectId && selectedWorker
                  ? "No projects found for the selected associate"
                  : "No active projects with geofences"}
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              {filteredProjectsForGeofences.map((project) => (
                <div key={project.id} className="p-4 border rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-medium">{project.name}</h4>
                    <Badge className={project.activeWorkerCount > 0 ? "bg-primary text-primary-foreground" : "text-primary-foreground"}>
                      {project.activeWorkerCount} workers
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">{project.address}</p>
                  <div className="flex items-center gap-2 text-sm">
                    <Navigation className="h-4 w-4 text-muted-foreground" />
                    <span className="text-muted-foreground">{project.geofence.radius}m radius geofence</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
