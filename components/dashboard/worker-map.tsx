"use client"

import { useEffect, useRef, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { MapPin, Navigation, Phone, Clock, Users, AlertCircle, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useFormatting } from "@/lib/hooks/use-formatting"

interface Worker {
  id: string
  name: string
  status: 'on_site' | 'en_route' | 'offline' | 'on_break'
  currentProject: string | null
  location: string
  lastUpdate: string | null
  coordinates: { lat: number; lng: number } | null
  checkInTime: string | null
}

interface Project {
  id: string
  name: string
  address: string
  coordinates: { lat: number; lng: number } | null
  activeWorkers: number
  geofence: {
    radius: number
  }
}

interface LocationLog {
  id: string
  workerId: string
  workerName: string
  workerEmail: string
  workSessionId: string
  projectId: string
  projectName: string
  latitude: number
  longitude: number
  accuracy: number | null
  altitude: number | null
  speed: number | null
  heading: number | null
  timestamp: string
  createdAt: string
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

interface WorkerMapProps {
  workers: Worker[]
  projects: Project[]
  projectsWithWorkers?: ProjectWithWorkers[]
  locationLogs?: LocationLog[]
  selectedWorker: string | null
  onWorkerSelect: (workerId: string | null) => void
  selectedProject?: ProjectWithWorkers | null
  showTrails?: boolean
}

export function WorkerMap({
  workers,
  projects,
  projectsWithWorkers = [],
  locationLogs = [],
  selectedWorker,
  onWorkerSelect,
  selectedProject,
  showTrails = false
}: WorkerMapProps) {
  const { formatDateTime } = useFormatting()
  const mapRef = useRef<HTMLDivElement>(null)
  const mapInstance = useRef<any>(null)
  const markers = useRef<any[]>([])
  const circles = useRef<any[]>([])
  const polylines = useRef<any[]>([])
  const infoWindows = useRef<any[]>([])
  const [mapLoaded, setMapLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null)

  // Load Google Maps API
  useEffect(() => {
    const loadGoogleMaps = () => {
      if (window.google && window.google.maps) {
        setMapLoaded(true)
        return
      }

      // Check if script is already being loaded
      const existingScript = document.querySelector('script[src*="maps.googleapis.com"]')
      if (existingScript) {
        existingScript.addEventListener('load', () => setMapLoaded(true))
        return
      }

      // Load Google Maps script
      const script = document.createElement('script')
      script.src = `https://maps.googleapis.com/maps/api/js?key=${process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}&libraries=geometry`
      script.async = true
      script.defer = true
      script.onload = () => setMapLoaded(true)
      script.onerror = () => {
        console.error('Failed to load Google Maps')
        setError('Failed to load Google Maps. Please check your internet connection and Google Maps API key billing settings.')
        toast.error('Failed to load Google Maps')
      }
      document.head.appendChild(script)
    }

    loadGoogleMaps()
  }, [])

  // Get user's current location
  useEffect(() => {
    if (!navigator.geolocation) {
      console.warn('Geolocation is not supported by this browser')
      return
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude
        })
      },
      (error) => {
        console.warn('Error getting user location:', error)
        // Fallback to default location
        setUserLocation({ lat: 28.6139, lng: 77.2090 }) // Delhi, India
      },
      {
        enableHighAccuracy: true,
        timeout: 5000,
        maximumAge: 0
      }
    )
  }, [])

  // Initialize map when loaded
  useEffect(() => {
    if (!mapLoaded || !mapRef.current) return

    const initializeMap = () => {
      // Default center (can be updated when data is loaded)
      const defaultCenter = { lat: 28.6139, lng: 77.2090 } // Delhi, India

      mapInstance.current = new window.google.maps.Map(mapRef.current, {
        zoom: 12,
        center: defaultCenter,
        mapTypeId: window.google.maps.MapTypeId.ROADMAP,
        streetViewControl: false,
        mapTypeControl: true,
        fullscreenControl: true,
        zoomControl: true,
        clickableIcons: false,
        styles: [
          {
            featureType: 'poi',
            elementType: 'labels',
            stylers: [{ visibility: 'off' }]
          }
        ]
      })
    }

    initializeMap()
  }, [mapLoaded])

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'on_site':
        return '#10B981' // green
      case 'en_route':
        return '#3B82F6' // blue
      case 'on_break':
        return '#F59E0B' // yellow
      case 'offline':
        return '#6B7280' // gray
      default:
        return '#6B7280' // gray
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

  // Helper function to handle phone call
  const handleCall = (phone?: string) => {
    if (!phone) {
      toast.error('Phone number not available for this worker')
      return
    }
    // Clean phone number (remove spaces, dashes, etc.)
    const cleanPhone = phone.replace(/[\s\-\(\)]/g, '')
    window.open(`tel:${cleanPhone}`, '_self')
  }

  // Helper function to handle navigation
  const handleNavigate = (coordinates: { lat: number; lng: number } | null, workerName: string) => {
    if (!coordinates || !coordinates.lat || !coordinates.lng) {
      toast.error('Location not available for navigation')
      return
    }
    // Open Google Maps navigation
    const url = `https://www.google.com/maps/dir/?api=1&destination=${coordinates.lat},${coordinates.lng}`
    window.open(url, '_blank')
  }

  const selectedWorkerData = selectedWorker ? workers.find(w => w.id === selectedWorker) : null as any;

  // Get location logs grouped by worker
  const getLocationLogsByWorker = (workerId: string) => {
    return locationLogs
      .filter(log => log.workerId === workerId)
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
  }

  // Get latest location for each worker
  const getLatestLocationByWorker = (workerId: string) => {
    const workerLogs = getLocationLogsByWorker(workerId)
    return workerLogs.length > 0 ? workerLogs[workerLogs.length - 1] : null
  }

  // Update map with workers, projects, and location data
  useEffect(() => {
    if (!mapInstance.current || !mapLoaded) return

    // Clear existing markers, circles, polylines, and info windows
    markers.current.forEach(marker => marker.setMap(null))
    markers.current = []
    circles.current.forEach(circle => circle.setMap(null))
    circles.current = []
    polylines.current.forEach(polyline => polyline.setMap(null))
    polylines.current = []
    infoWindows.current.forEach(infoWindow => infoWindow.close())
    infoWindows.current = []

    const bounds = new window.google.maps.LatLngBounds()
    let hasValidData = false

    // Filter location logs by selected worker when "All Projects" is selected (calculate early for use in project geofence logic)
    const locationLogsToDisplay = selectedWorker && !selectedProject
      ? locationLogs.filter(log => log.workerId === selectedWorker)
      : locationLogs

    // Add project geofences
    // Don't show project geofences when a worker is selected and "All Projects" is selected but there are no location logs
    const shouldShowProjects = !(selectedWorker && !selectedProject && locationLogsToDisplay.length === 0)

    if (selectedProject && selectedProject.coordinates) {
      const projectCenter = {
        lat: selectedProject.coordinates.lat,
        lng: selectedProject.coordinates.lng
      }

      // Add project center marker
      const projectMarker = new window.google.maps.Marker({
        position: projectCenter,
        map: mapInstance.current,
        title: selectedProject.name,
        icon: {
          url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(`
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="16" cy="16" r="12" fill="#8B5CF6" stroke="white" stroke-width="3"/>
              <path d="M12 16l3 3 5-5" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          `),
          scaledSize: new window.google.maps.Size(32, 32),
          anchor: new window.google.maps.Point(16, 16)
        }
      })

      // Add geofence circle
      const geofenceCircle = new window.google.maps.Circle({
        strokeColor: '#8B5CF6',
        strokeOpacity: 0.8,
        strokeWeight: 2,
        fillColor: '#8B5CF6',
        fillOpacity: 0.1,
        map: mapInstance.current,
        center: projectCenter,
        radius: selectedProject.geofence.radius
      })

      markers.current.push(projectMarker)
      circles.current.push(geofenceCircle)
      bounds.extend(projectCenter)
      hasValidData = true
    } else if (projectsWithWorkers.length > 0 && shouldShowProjects) {
      // Show all projects when no specific project is selected
      projectsWithWorkers.forEach(project => {
        if (project.coordinates) {
          const projectCenter = {
            lat: project.coordinates.lat,
            lng: project.coordinates.lng
          }

          const projectMarker = new window.google.maps.Marker({
            position: projectCenter,
            map: mapInstance.current,
            title: project.name,
            icon: {
              url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(`
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <circle cx="12" cy="12" r="10" fill="#8B5CF6" stroke="white" stroke-width="2"/>
                </svg>
              `),
              scaledSize: new window.google.maps.Size(24, 24),
              anchor: new window.google.maps.Point(12, 12)
            }
          })

          const geofenceCircle = new window.google.maps.Circle({
            strokeColor: '#8B5CF6',
            strokeOpacity: 0.6,
            strokeWeight: 1,
            fillColor: '#8B5CF6',
            fillOpacity: 0.05,
            map: mapInstance.current,
            center: projectCenter,
            radius: project.geofence.radius
          })

          markers.current.push(projectMarker)
          circles.current.push(geofenceCircle)
          bounds.extend(projectCenter)
          hasValidData = true
        }
      })
    }

    // Filter workers if a specific worker is selected (when "All Projects" is selected)
    // Only show workers that have location logs when a worker is selected and "All Projects" is selected
    const workersToDisplay = selectedWorker && !selectedProject
      ? (locationLogsToDisplay.length > 0 
          ? workers.filter(worker => worker.id === selectedWorker)
          : []) // Don't show any workers if no location logs
      : workers

    // Add worker markers
    workersToDisplay.forEach(worker => {
      let workerPosition = null

      if (showTrails) {
        const latestLocation = getLatestLocationByWorker(worker.id)
        if (latestLocation) {
          workerPosition = {
            lat: latestLocation.latitude,
            lng: latestLocation.longitude
          }
        }
      } else if (worker.coordinates) {
        // When a worker is selected and "All Projects" is selected, only show marker if there are location logs
        if (selectedWorker && !selectedProject && locationLogsToDisplay.length === 0) {
          return // Don't show worker marker if no location logs
        }
        workerPosition = {
          lat: worker.coordinates.lat,
          lng: worker.coordinates.lng
        }
      }

      if (workerPosition) {
        const marker = new window.google.maps.Marker({
          position: workerPosition,
          map: mapInstance.current,
          title: `${worker.name} - ${getStatusText(worker.status)}`,
          icon: {
            url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(`
              <svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="16" cy="16" r="12" fill="${getStatusColor(worker.status)}" stroke="white" stroke-width="3"/>
                <text x="16" y="20" text-anchor="middle" fill="white" font-size="10" font-weight="bold">
                  ${worker.name.split(' ').map(n => n[0]).join('')}
                </text>
              </svg>
            `),
            scaledSize: new window.google.maps.Size(32, 32),
            anchor: new window.google.maps.Point(16, 16)
          }
        })

        // Add click listener
        marker.addListener('click', () => {
          onWorkerSelect(worker.id)
        })

        // Add info window
        const infoWindow = new window.google.maps.InfoWindow({
          content: `
            <div class="p-3">
              <h3 class="font-semibold text-sm">${worker.name}</h3>
              <p class="text-xs text-gray-600">${getStatusText(worker.status)}</p>
              <p class="text-xs text-gray-500 mt-1">
                ${worker.lastUpdate ? formatDateTime(worker.lastUpdate) : 'No recent updates'}
              </p>
            </div>
          `
        })

        marker.addListener('click', () => {
          infoWindow.open(mapInstance.current, marker)
        })

        markers.current.push(marker)
        bounds.extend(workerPosition)
        hasValidData = true
      }
    })

    // Add route paths for location logs (always show when coordinates are available)
    if (locationLogsToDisplay.length > 0) {
      // Group location logs by worker
      const logsByWorker = new Map<string, LocationLog[]>()
      locationLogsToDisplay.forEach(log => {
        if (!logsByWorker.has(log.workerId)) {
          logsByWorker.set(log.workerId, [])
        }
        logsByWorker.get(log.workerId)!.push(log)
      })

      // Draw route path for each worker
      logsByWorker.forEach((logs, workerId) => {
        if (logs.length > 1) {
          // Sort logs by timestamp to ensure correct route order
          const sortedLogs = [...logs].sort((a, b) => 
            new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
          )

          const path = sortedLogs.map(log => ({
            lat: log.latitude,
            lng: log.longitude
          }))

          // Find worker status for color
          const worker = workers.find(w => w.id === workerId)
          const routeColor = worker ? getStatusColor(worker.status) : '#3B82F6' // Default blue

          const polyline = new window.google.maps.Polyline({
            path: path,
            geodesic: true,
            strokeColor: routeColor,
            strokeOpacity: 0.6,
            strokeWeight: 4,
            icons: [{
              icon: {
                path: window.google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
                scale: 4,
                strokeColor: routeColor,
                strokeWeight: 2,
                fillColor: routeColor,
                fillOpacity: 0.8
              },
              offset: '50%',
              repeat: '100px'
            }]
          })

          polyline.setMap(mapInstance.current)
          polylines.current.push(polyline)

          // Add path to bounds
          path.forEach(point => bounds.extend(point))
          hasValidData = true
        }
      })
    }

    // Add movement trails if enabled (legacy support)
    if (showTrails) {
      workersToDisplay.forEach(worker => {
        const workerLogs = getLocationLogsByWorker(worker.id)
        if (workerLogs.length > 1) {
          const path = workerLogs.map(log => ({
            lat: log.latitude,
            lng: log.longitude
          }))

          const polyline = new window.google.maps.Polyline({
            path: path,
            geodesic: true,
            strokeColor: getStatusColor(worker.status),
            strokeOpacity: 0.7,
            strokeWeight: 3
          })

          polyline.setMap(mapInstance.current)
          polylines.current.push(polyline)

          // Add path to bounds
          path.forEach(point => bounds.extend(point))
          hasValidData = true
        }
      })
    }

    // Add location log markers for each historical point
    // locationLogsToDisplay is already defined earlier in this useEffect
    if (locationLogsToDisplay.length > 0) {
      locationLogsToDisplay.forEach((log, index) => {
        // Only show markers for logs (not current positions which are shown above)
        const marker = new window.google.maps.Marker({
          position: {
            lat: log.latitude,
            lng: log.longitude
          },
          map: mapInstance.current,
          title: `${log.workerName} - ${formatDateTime(log.timestamp)}`,
          icon: {
            url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(`
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="10" cy="10" r="6" fill="#3B82F6" opacity="0.7" stroke="white" stroke-width="2"/>
              </svg>
            `),
            scaledSize: new window.google.maps.Size(20, 20),
            anchor: new window.google.maps.Point(10, 10)
          }
        })

        const formatTimestamp = (timestamp: string) => formatDateTime(timestamp)

        const formatTimeAgo = (timestamp: string) => {
          const now = new Date()
          const logTime = new Date(timestamp)
          const diffMs = now.getTime() - logTime.getTime()
          const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
          const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60))

          if (diffHours > 0) {
            return `${diffHours}h ${diffMinutes}m ago`
          } else {
            return `${diffMinutes}m ago`
          }
        }

        // Create info window content
        const infoContent = `
          <div style="padding: 8px; min-width: 200px;">
            <h3 style="font-weight: 600; margin: 0 0 8px 0; font-size: 14px;">${log.workerName}</h3>
            <p style="margin: 0 0 6px 0; color: #666; font-size: 12px;">${formatTimeAgo(log.timestamp)}</p>
            <p style="margin: 0 0 6px 0; color: #666; font-size: 11px;">${formatTimestamp(log.timestamp)}</p>
            <p style="margin: 0 0 6px 0; color: #666; font-size: 11px;">${log.latitude.toFixed(6)}, ${log.longitude.toFixed(6)}</p>
            ${log.accuracy ? `<p style="margin: 0 0 4px 0; color: #666; font-size: 11px;">Accuracy: ${log.accuracy.toFixed(0)}m</p>` : ''}
            ${log.speed ? `<p style="margin: 0 0 4px 0; color: #666; font-size: 11px;">Speed: ${log.speed.toFixed(1)} km/h</p>` : ''}
            ${log.heading ? `<p style="margin: 0; color: #666; font-size: 11px;">Heading: ${log.heading.toFixed(0)}°</p>` : ''}
          </div>
        `

        const infoWindow = new window.google.maps.InfoWindow({
          content: infoContent
        })

        infoWindows.current.push(infoWindow)

        // Add click listener to show info window
        marker.addListener('click', () => {
          // Close all info windows
          infoWindows.current.forEach(iw => iw.close())
          // Open this info window
          infoWindow.open(mapInstance.current, marker)
        })

        markers.current.push(marker)
        bounds.extend({ lat: log.latitude, lng: log.longitude })
        hasValidData = true
      })
    }

    // Fit map to show all markers or center on user location
    if (hasValidData && bounds.isEmpty() === false) {
      mapInstance.current.fitBounds(bounds)

      // Add some padding
      const padding = 0.1
      const ne = bounds.getNorthEast()
      const sw = bounds.getSouthWest()
      const latDiff = ne.lat() - sw.lat()
      const lngDiff = ne.lng() - sw.lng()

      bounds.extend({ lat: ne.lat() + latDiff * padding, lng: ne.lng() + lngDiff * padding })
      bounds.extend({ lat: sw.lat() - latDiff * padding, lng: sw.lng() - lngDiff * padding })

      mapInstance.current.fitBounds(bounds)
    } else if (!selectedProject && !selectedWorker && userLocation) {
      // Center map on user's current location when no project/worker is selected
      mapInstance.current.setCenter(userLocation)
      mapInstance.current.setZoom(14)

      // Add a marker for user's location
      const userMarker = new window.google.maps.Marker({
        position: userLocation,
        map: mapInstance.current,
        title: 'Your Location',
        icon: {
          url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(`
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="16" cy="16" r="12" fill="#10B981" stroke="white" stroke-width="3"/>
              <circle cx="16" cy="16" r="6" fill="white"/>
            </svg>
          `),
          scaledSize: new window.google.maps.Size(32, 32),
          anchor: new window.google.maps.Point(16, 16)
        }
      })
      markers.current.push(userMarker)
    }

  }, [mapLoaded, workers, selectedProject, projectsWithWorkers, locationLogs, showTrails, selectedWorker, userLocation])

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {selectedProject ? `${selectedProject.name} - Live Map` : 'Live Location Map'}
        </CardTitle>
        <CardDescription>
          {selectedProject
            ? `Real-time associate locations and movement trails for ${selectedProject.name}`
            : 'Real-time associates locations and project geofences'
          }
        </CardDescription>
      </CardHeader>
      <CardContent>
        {error && (
          <Alert className="mb-4">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Map Container */}
        <div className="relative">
          <div
            ref={mapRef}
            className="h-96 w-full rounded-lg border-2 border-gray-200 dark:border-border relative overflow-hidden shadow-lg"
          >
            {!mapLoaded && (
              <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 dark:from-card dark:to-card">
                <div className="text-center p-6 bg-white dark:bg-card rounded-xl shadow-lg border dark:border-border">
                  <Loader2 className="h-10 w-10 animate-spin text-blue-500 mx-auto mb-3" />
                  <p className="text-sm font-medium text-gray-700 dark:text-foreground">Loading Google Maps...</p>
                  <p className="text-xs text-gray-500 dark:text-muted-foreground mt-1">Please wait while we initialize the map</p>
                </div>
              </div>
            )}
          </div>

          {/* Map Overlay Info */}
          {mapLoaded && (
            <div className="absolute top-4 right-4 bg-white/90 dark:bg-card/90 backdrop-blur-sm rounded-lg p-3 shadow-lg border dark:border-border">
              <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-muted-foreground">
                <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                <span>Live Tracking</span>
              </div>
            </div>
          )}
        </div>

        {/* Map Legend */}
        {mapLoaded && (
          <div className="mt-4 p-4 bg-gradient-to-r from-gray-50 to-blue-50 dark:from-card dark:to-card rounded-lg border border-gray-200 dark:border-border">
            <h4 className="text-sm font-semibold text-gray-900 dark:text-foreground mb-3">Map Legend</h4>
            <div className="flex flex-wrap gap-6 text-sm">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-green-500 rounded-full shadow-sm"></div>
                <span className="font-medium text-gray-700 dark:text-muted-foreground">On Site</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-blue-500 rounded-full shadow-sm"></div>
                <span className="font-medium text-gray-700 dark:text-muted-foreground">En Route</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-yellow-500 rounded-full shadow-sm"></div>
                <span className="font-medium text-gray-700 dark:text-muted-foreground">On Break</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-gray-400 rounded-full shadow-sm"></div>
                <span className="font-medium text-gray-700 dark:text-muted-foreground">Offline</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-purple-500 rounded-full shadow-sm"></div>
                <span className="font-medium text-gray-700 dark:text-muted-foreground">{selectedProject ? 'Project Center' : 'Projects'}</span>
              </div>
              {locationLogs.length > 0 && (
                <div className="flex items-center gap-2">
                  <div className="w-1 h-4 bg-blue-500 rounded"></div>
                  <span className="font-medium text-gray-700 dark:text-muted-foreground">Route Path</span>
                </div>
              )}
              {showTrails && (
                <div className="flex items-center gap-2">
                  <div className="w-1 h-4 bg-blue-500 rounded"></div>
                  <span className="font-medium text-gray-700 dark:text-muted-foreground">Movement Trails</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Selected Worker Details */}
        {selectedWorkerData && (
          <div className="mt-6 p-4 bg-gray-50 dark:bg-muted/30 rounded-lg border dark:border-border">
            <div className="flex items-center flex-wrap justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-blue-100 dark:bg-blue-500/20 rounded-full flex items-center justify-center">
                  <span className="text-blue-600 dark:text-blue-400 font-medium text-lg">
                    {selectedWorkerData.name.split(' ').map((n: any) => n[0]).join('')}
                  </span>
                </div>
                <div>
                  <h4 className="font-medium">{selectedWorkerData.name}</h4>
                  <Badge className={selectedWorkerData.status === 'on_site' ? 'bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-400' : 'bg-gray-100 text-gray-800 dark:bg-muted dark:text-muted-foreground'}>
                    {getStatusText(selectedWorkerData.status)}
                  </Badge>
                </div>
              </div>
              <div className="flex gap-2 mt-2">
                <Button
                  className="h-9 px-3 border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground"
                  onClick={() => handleCall(selectedWorkerData.phone)}
                  disabled={!selectedWorkerData.phone}
                  title={selectedWorkerData.phone ? `Call ${selectedWorkerData.phone}` : 'Phone number not available'}
                >
                  <Phone className="mr-2 h-4 w-4" />
                  Call
                </Button>
                <Button
                  className="h-9 px-3 border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground"
                  onClick={() => handleNavigate(selectedWorkerData.coordinates, selectedWorkerData.name)}
                  disabled={!selectedWorkerData.coordinates || !selectedWorkerData.coordinates.lat || !selectedWorkerData.coordinates.lng}
                  title={selectedWorkerData.coordinates ? `Navigate to ${selectedWorkerData.name}` : 'Location not available'}
                >
                  <Navigation className="mr-2 h-4 w-4" />
                  Navigate
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              {/* Get project session data for check-in/out times */}
              {(() => {
                // Find the session for the selected worker in the project
                const projectSession = selectedProject?.activeWorkSessions?.find(
                  session => session.workerId === selectedWorker
                )
                
                // Debug: Log to see what we're getting
                if (selectedWorker && selectedProject) {
                  console.log('Selected Worker:', selectedWorker)
                  console.log('Selected Project:', selectedProject.name)
                  console.log('Active Work Sessions:', selectedProject.activeWorkSessions)
                  console.log('Found Project Session:', projectSession)
                }
                
                return (
                  <>
                    <div>
                      <span className="font-medium flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        Check-in Time:
                      </span>
                      <p className="text-muted-foreground">
                        {projectSession?.checkInTime 
                          ? formatDateTime(projectSession.checkInTime)
                          : selectedWorkerData?.checkInTime
                            ? (typeof selectedWorkerData.checkInTime === 'string' && (selectedWorkerData.checkInTime.includes('T') || selectedWorkerData.checkInTime.match(/^\d{4}-\d{2}-\d{2}/))
                              ? formatDateTime(selectedWorkerData.checkInTime)
                              : selectedWorkerData.checkInTime)
                            : 'Not available'}
                      </p>
                    </div>

                    <div>
                      <span className="font-medium flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        Check-out Time:
                      </span>
                      <p className="text-muted-foreground">
                        {projectSession?.checkOutTime 
                          ? formatDateTime(projectSession.checkOutTime)
                          : 'Not checked out'}
                      </p>
                    </div>

                    <div>
                      <span className="font-medium flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        Last Update:
                      </span>
                      <p className="text-muted-foreground">
                        {projectSession?.lastLocation?.timestamp
                          ? formatDateTime(projectSession.lastLocation.timestamp)
                          : selectedWorkerData?.lastUpdate
                            ? formatDateTime(selectedWorkerData.lastUpdate)
                            : 'Not available'}
                      </p>
                    </div>
                  </>
                )
              })()}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
