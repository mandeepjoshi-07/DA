"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

import { MapPin, Clock, Phone, Search, Filter, Users, Navigation, Route } from 'lucide-react'
import { useState } from 'react'
import { useFormatting } from "@/lib/hooks/use-formatting"
import { toast } from 'sonner'

interface Worker {
  id: string
  name: string
  email: string
  phone: string
  avatar: string | null
  status: 'on_site' | 'en_route' | 'offline' | 'on_break'
  currentProject: string | null
  location: string
  lastUpdate: string | null
  coordinates: { lat: number; lng: number } | null
  checkInTime: string | null
  lastLoginAt: string | null
}

interface ProjectWithWorkers {
  id: string
  name: string
  address: string
  coordinates: { lat: number; lng: number } | null
  activeWorkerCount: number
  activeWorkSessions: Array<{
    workerId: string
    workerName: string
    workerEmail: string
    status: string
    checkInTime: string
    checkOutTime: string | null
    workType: string
    lastLocation: {
      latitude: number
      longitude: number
      timestamp: string
    } | null
  }>
  geofence: {
    radius: number
  }
  status: string
}

interface LocationLog {
  workerId: string
  latitude: number
  longitude: number
  timestamp: string
}

interface WorkerListProps {
  workers: Worker[]
  selectedWorker: string | null
  onWorkerSelect: (workerId: string | null) => void
  onLiveLocationClick?: (workerId: string) => void
  loading?: boolean
  selectedProject?: ProjectWithWorkers | null
  locationLogs?: LocationLog[]
}

export function WorkerList({ workers, selectedWorker, onWorkerSelect, onLiveLocationClick, loading = false, selectedProject, locationLogs = [] }: WorkerListProps) {
  const { formatDateTime } = useFormatting()
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'on_site':
        return 'default'
      case 'en_route':
        return 'secondary'
      case 'on_break':
        return 'secondary'
      case 'offline':
        return 'outline'
      default:
        return 'outline'
    }
  }

  const getStatusText = (status: string) => {
    switch (status) {
      case 'on_site':
        return 'On Site'
      case 'en_route':
        return 'En Route'
      case 'on_break':
        return 'On Break'
      case 'offline':
        return 'Offline'
      default:
        return 'Unknown'
    }
  }

  const filteredWorkers = workers.filter(worker => {
    const matchesSearch = worker.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         worker.email.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesStatus = statusFilter === 'all' || worker.status === statusFilter
    return matchesSearch && matchesStatus
  })

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Active Associates</CardTitle>
          <CardDescription>Real-time status of all field associates</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="p-4 border rounded-lg animate-pulse">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 bg-gray-200 rounded-full"></div>
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-1/3"></div>
                  <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                  <div className="h-3 bg-gray-200 rounded w-2/3"></div>
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>
              {selectedProject ? `Associates in ${selectedProject?.name}` : 'Active Associates'}
            </CardTitle>
            <CardDescription>
              {selectedProject 
                ? `Real-time status of associates in selected project` 
                : 'Real-time status of all field associates'
              }
            </CardDescription>
          </div>
          <div className="text-sm text-muted-foreground">
            {filteredWorkers.length} of {workers.length}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Search and Filter */}
        <div className="flex gap-2 flex-wrap">
          <div className="relative md:flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
          <select 
            value={statusFilter} 
            onChange={(e) => setStatusFilter(e.target.value)}
            className="md:w-32 flex h-10 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="all">All Status</option>
            <option value="on_site">On Site</option>
            <option value="en_route">En Route</option>
            <option value="on_break">On Break</option>
            <option value="offline">Offline</option>
          </select>
        </div>

        {/* Worker List */}
        <div className="space-y-3 max-h-96 overflow-y-auto">
          {filteredWorkers.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>
                {selectedProject 
                  ? `No associates found in ${selectedProject.name}` 
                  : 'No associates found'
                }
              </p>
              {selectedProject && (
                <p className="text-xs mt-1">
                  Try selecting a different project or check back later
                </p>
              )}
            </div>
          ) : (
            filteredWorkers.map((worker) => (
              <div
                key={worker.id}
                className={`p-4 border rounded-lg cursor-pointer transition-colors ${
                  selectedWorker === worker.id ? "bg-blue-50 border-blue-200" : "hover:bg-gray-50"
                }`}
                onClick={() => onWorkerSelect(worker.id)}
              >
                <div className="flex items-start gap-3 flex-wrap">
                  {/* <Avatar className="h-10 w-10">
                    <AvatarImage src={worker.avatar || "/placeholder.svg"} />
                    <AvatarFallback>
                      {worker.name
                        .split(" ")
                        .map((n) => n[0])
                        .join("")}
                    </AvatarFallback>
                  </Avatar> */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium truncate">{worker.name}</h4>
                      <Badge variant={getStatusColor(worker.status)} className="text-xs">
                        {getStatusText(worker.status)}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{worker.email}</p>
                    
                    <div className="flex items-center gap-1 mt-1">
                      <Clock className="h-3 w-3 text-muted-foreground" />
                      <span className="text-xs text-muted-foreground">
                        Last Login: {worker.lastLoginAt ? formatDateTime(worker.lastLoginAt) : 'Never'}
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    {worker.phone && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation()
                          const cleanPhone = worker.phone.replace(/[\s\-\(\)]/g, '')
                          window.open(`tel:${cleanPhone}`, '_self')
                        }}
                        title={`Call ${worker.phone}`}
                      >
                        <Phone className="h-4 w-4" />
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={(e) => {
                        e.stopPropagation()
                        
                        // Get coordinates from worker, location logs, or project
                        let navLat: number | null = null
                        let navLng: number | null = null
                        let navTitle = `Navigate to ${worker.name}`
                        
                        // Priority 1: Worker's direct coordinates
                        if (worker.coordinates && worker.coordinates.lat && worker.coordinates.lng) {
                          navLat = worker.coordinates.lat
                          navLng = worker.coordinates.lng
                        }
                        // Priority 2: Latest location log for this worker
                        else if (locationLogs && locationLogs.length > 0) {
                          const workerLogs = locationLogs
                            .filter(log => log.workerId === worker.id)
                            .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
                          
                          if (workerLogs.length > 0 && workerLogs[0].latitude && workerLogs[0].longitude) {
                            navLat = workerLogs[0].latitude
                            navLng = workerLogs[0].longitude
                            navTitle = `Navigate to ${worker.name} (last known location)`
                          }
                        }
                        // Priority 3: Project coordinates as fallback
                        else if (selectedProject && selectedProject.coordinates) {
                          navLat = selectedProject.coordinates.lat
                          navLng = selectedProject.coordinates.lng
                          navTitle = `Navigate to ${selectedProject.name} (worker location not available)`
                        }
                        
                        // Open navigation if we have coordinates
                        if (navLat !== null && navLng !== null) {
                          const url = `https://www.google.com/maps/dir/?api=1&destination=${navLat},${navLng}`
                          window.open(url, '_blank')
                        } else if (onLiveLocationClick) {
                          // Fallback to viewing on map if coordinates not available
                          onLiveLocationClick(worker.id)
                        } else {
                          // Show error message
                          toast.error(`Location not available for ${worker.name}. Please check back later.`)
                        }
                      }}
                      title={
                        worker.coordinates 
                          ? `Navigate to ${worker.name}` 
                          : locationLogs?.some(log => log.workerId === worker.id)
                          ? `Navigate to ${worker.name} (last known location)`
                          : selectedProject?.coordinates
                          ? `Navigate to ${selectedProject.name} (worker location not available)`
                          : 'View live location on map'
                      }
                      disabled={false}
                    >
                      <Navigation className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  )
}
