"use client"

import { useEffect, useRef, useState, useMemo } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { 
  MapPin, 
  Navigation, 
  Activity, 
  Loader2, 
  AlertCircle,
  Play,
  Pause,
  RotateCcw,
  ZoomIn,
  ZoomOut
} from 'lucide-react'
import { toast } from 'sonner'
import api from '@/lib/axios'
import { useFormatting } from "@/lib/hooks/use-formatting"

interface LocationLog {
  id: string
  latitude: number
  longitude: number
  accuracy?: number
  altitude?: number
  speed?: number
  heading?: number
  timestamp: string
  createdAt: string
}

interface WorkerLocationMapProps {
  workSessionId: string
  userId: string
  companyId: string
  workerName?: string
  projectName?: string
  className?: string
}

export function WorkerLocationMap({
  workSessionId,
  userId,
  companyId,
  workerName = "Worker",
  projectName = "Project",
  className = ""
}: WorkerLocationMapProps) {
  const { formatDateTime, formatDate } = useFormatting()
  const mapRef = useRef<HTMLDivElement>(null)
  const mapInstance = useRef<any>(null)
  const markers = useRef<any[]>([])
  const polyline = useRef<any>(null)
  const [isMapLoaded, setIsMapLoaded] = useState(false)
  const [locationLogs, setLocationLogs] = useState<LocationLog[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentLogIndex, setCurrentLogIndex] = useState(0)
  const [playbackSpeed, setPlaybackSpeed] = useState(1000) // milliseconds

  // Load Google Maps API
  useEffect(() => {
    const loadGoogleMaps = () => {
      if (window.google && window.google.maps) {
        setIsMapLoaded(true)
        return
      }

      // Check if script is already being loaded
      const existingScript = document.querySelector('script[src*="maps.googleapis.com"]')
      if (existingScript) {
        existingScript.addEventListener('load', () => setIsMapLoaded(true))
        return
      }

      // Load Google Maps script
      const script = document.createElement('script')
      script.src = `https://maps.googleapis.com/maps/api/js?key=${process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}&libraries=geometry`
      script.async = true
      script.defer = true
      script.onload = () => setIsMapLoaded(true)
      script.onerror = () => {
        console.error('Failed to load Google Maps')
        setError('Failed to load Google Maps. Please check your internet connection and Google Maps API key billing settings.')
        toast.error('Failed to load Google Maps')
      }
      document.head.appendChild(script)
    }

    loadGoogleMaps()
  }, [])

  // Fetch location logs
  const fetchLocationLogs = async () => {
    if (!workSessionId || !userId || !companyId) {
      console.log('Missing required parameters:', { workSessionId, userId, companyId })
      return
    }

    console.log('Fetching location logs for:', { workSessionId, userId, companyId })
    setIsLoading(true)
    setError(null)

    try {
      const response = await api.get('/api/workers/location/socket-track', {
        params: {
          workSessionId,
          userId,
          companyId
        }
      })
      
      console.log('API Response:', response.data)
      
      if (response.data.success) {
        console.log('Location logs received:', response.data.data.locationLogs?.length || 0)
        setLocationLogs(response.data.data.locationLogs || [])
      } else {
        throw new Error(response.data.error || 'Failed to fetch location logs')
      }
    } catch (err: any) {
      console.error('Error fetching location logs:', err)
      const errorMessage = err.response?.data?.error || err.message || 'Failed to fetch location logs'
      setError(errorMessage)
      toast.error(errorMessage)
    } finally {
      setIsLoading(false)
    }
  }

  // Initialize map when loaded
  useEffect(() => {
    if (!isMapLoaded || !mapRef.current) return

    const initializeMap = () => {
      // Default center (can be updated when location logs are loaded)
      const defaultCenter = { lat: 28.6139, lng: 77.2090 } // Delhi, India
      
      mapInstance.current = new window.google.maps.Map(mapRef.current, {
        zoom: 12,
        center: defaultCenter,
        mapTypeId: (window.google.maps as any).MapTypeId.ROADMAP,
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
  }, [isMapLoaded])

  // Load location logs when component mounts
  useEffect(() => {
    fetchLocationLogs()
  }, [workSessionId, userId, companyId])

  // Update map when location logs change
  useEffect(() => {
    if (!mapInstance.current || locationLogs.length === 0) return

    // Clear existing markers and polyline
    markers.current.forEach(marker => marker.setMap(null))
    markers.current = []
    if (polyline.current) {
      polyline.current.setMap(null)
    }

    // Sort logs by timestamp
    const sortedLogs = [...locationLogs].sort((a, b) => 
      new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    )

    if (sortedLogs.length === 0) return

    // Create path for polyline
    const path = sortedLogs.map(log => ({
      lat: Number(log.latitude),
      lng: Number(log.longitude)
    }))

    // Create polyline
    polyline.current = new (window.google.maps as any).Polyline({
      path: path,
      geodesic: true,
      strokeColor: '#3B82F6',
      strokeOpacity: 0.8,
      strokeWeight: 3
    })
    polyline.current.setMap(mapInstance.current)

    // Create markers for each location
    sortedLogs.forEach((log, index) => {
      const isFirst = index === 0
      const isLast = index === sortedLogs.length - 1
      
      const marker = new window.google.maps.Marker({
        position: {
          lat: Number(log.latitude),
          lng: Number(log.longitude)
        },
        map: mapInstance.current,
        title: `${workerName} - ${formatDateTime(log.timestamp)}`,
        icon: {
          url: isFirst 
            ? 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(`
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <circle cx="12" cy="12" r="10" fill="#10B981" stroke="white" stroke-width="2"/>
                  <path d="M8 12l2 2 4-4" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
              `)
            : isLast
            ? 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(`
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <circle cx="12" cy="12" r="10" fill="#EF4444" stroke="white" stroke-width="2"/>
                  <path d="M8 12l2 2 4-4" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
              `)
            : 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(`
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <circle cx="10" cy="10" r="8" fill="#3B82F6" stroke="white" stroke-width="2"/>
                </svg>
              `),
          scaledSize: new window.google.maps.Size(isFirst || isLast ? 24 : 20, isFirst || isLast ? 24 : 20),
          anchor: new window.google.maps.Point(isFirst || isLast ? 12 : 10, isFirst || isLast ? 12 : 10)
        }
      })

      // Create info window
      const infoWindow = new (window.google.maps as any).InfoWindow({
        content: `
          <div class="p-2">
            <h3 class="font-semibold text-sm">${workerName}</h3>
            <p class="text-xs text-gray-600">${projectName}</p>
            <p class="text-xs text-gray-500 mt-1">
              ${formatDateTime(log.timestamp)}
            </p>
            <div class="text-xs text-gray-500 mt-1">
              <div>Lat: ${Number(log.latitude).toFixed(6)}</div>
              <div>Lng: ${Number(log.longitude).toFixed(6)}</div>
              ${log.accuracy ? `<div>Accuracy: ${log.accuracy.toFixed(0)}m</div>` : ''}
              ${log.speed ? `<div>Speed: ${log.speed.toFixed(1)} km/h</div>` : ''}
            </div>
          </div>
        `
      })

      marker.addListener('click', () => {
        infoWindow.open(mapInstance.current, marker)
      })

      markers.current.push(marker)
    })

    // Fit map to show all markers
    if (path.length > 0) {
      const bounds = new (window.google.maps as any).LatLngBounds()
      path.forEach(point => bounds.extend(point))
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
    }

  }, [locationLogs, workerName, projectName])

  // Playback functionality
  const startPlayback = () => {
    if (locationLogs.length === 0) return
    
    setIsPlaying(true)
    setCurrentLogIndex(0)
    
    const interval = setInterval(() => {
      setCurrentLogIndex(prev => {
        if (prev >= locationLogs.length - 1) {
          setIsPlaying(false)
          clearInterval(interval)
          return prev
        }
        return prev + 1
      })
    }, playbackSpeed)
  }

  const stopPlayback = () => {
    setIsPlaying(false)
  }

  const resetPlayback = () => {
    setIsPlaying(false)
    setCurrentLogIndex(0)
  }

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = seconds % 60
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  const getTotalDistance = () => {
    if (locationLogs.length < 2) return 0
    
    let totalDistance = 0
    for (let i = 1; i < locationLogs.length; i++) {
      const prev = locationLogs[i - 1]
      const curr = locationLogs[i]
      
      const distance = (window.google as any)?.maps?.geometry?.spherical?.computeDistanceBetween(
        new (window.google.maps as any).LatLng(Number(prev.latitude), Number(prev.longitude)),
        new (window.google.maps as any).LatLng(Number(curr.latitude), Number(curr.longitude))
      ) || 0
      
      totalDistance += distance
    }
    
    return totalDistance
  }


  return (
    <Card className={`${className} shadow-lg border-0 bg-gradient-to-br from-white to-green-50/30`}>
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-3 text-xl">
              <div className="p-2 bg-green-100 rounded-lg">
                <MapPin className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <span className="text-gray-900">Location History</span>
                <div className="text-sm font-normal text-gray-600 mt-1">
                  {workerName} • {projectName}
                </div>
              </div>
            </CardTitle>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchLocationLogs}
              disabled={isLoading}
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RotateCcw className="h-4 w-4" />
              )}
              Refresh
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {error && (
          <Alert className="mb-4">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Stats */}
        {locationLogs.length > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
            <div className="text-center p-4 bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl border border-blue-200 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-center justify-center mb-2">
                <div className="p-2 bg-blue-500 rounded-full">
                  <MapPin className="h-4 w-4 text-white" />
                </div>
              </div>
              <div className="text-3xl font-bold text-blue-700 mb-1">{locationLogs.length}</div>
              <div className="text-sm font-medium text-blue-600">Location Points</div>
            </div>
            <div className="text-center p-4 bg-gradient-to-br from-green-50 to-green-100 rounded-xl border border-green-200 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-center justify-center mb-2">
                <div className="p-2 bg-green-500 rounded-full">
                  <Navigation className="h-4 w-4 text-white" />
                </div>
              </div>
              <div className="text-3xl font-bold text-green-700 mb-1">
                {(getTotalDistance() / 1000).toFixed(2)} km
              </div>
              <div className="text-sm font-medium text-green-600">Total Distance</div>
            </div>
            <div className="text-center p-4 bg-gradient-to-br from-orange-50 to-orange-100 rounded-xl border border-orange-200 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-center justify-center mb-2">
                <div className="p-2 bg-orange-500 rounded-full">
                  <Activity className="h-4 w-4 text-white" />
                </div>
              </div>
              <div className="text-3xl font-bold text-orange-700 mb-1">
                {locationLogs.length > 0 ?
                  formatDate(locationLogs[0].timestamp) :
                  'N/A'
                }
              </div>
              <div className="text-sm font-medium text-orange-600">Session Date</div>
            </div>
          </div>
        )}

        {/* Playback Controls */}
        {locationLogs.length > 0 && (
          <div className="flex items-center gap-3 mb-6 p-4 bg-gradient-to-r from-gray-50 to-blue-50 rounded-xl border border-gray-200">
            <Button
              variant="outline"
              size="sm"
              onClick={isPlaying ? stopPlayback : startPlayback}
              className="flex items-center gap-2"
            >
              {isPlaying ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              {isPlaying ? 'Pause' : 'Play'} Playback
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={resetPlayback}
              className="flex items-center gap-2"
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </Button>
            <div className="flex items-center gap-2 ml-auto">
              <span className="text-sm font-medium text-gray-700">Speed:</span>
              <select
                value={playbackSpeed}
                onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
                className="text-sm border border-gray-300 rounded-lg px-3 py-1.5 bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value={500}>2x</option>
                <option value={1000}>1x</option>
                <option value={2000}>0.5x</option>
                <option value={5000}>0.2x</option>
              </select>
            </div>
            {isPlaying && (
              <div className="text-sm font-medium text-gray-700 bg-white px-3 py-1.5 rounded-lg border">
                {currentLogIndex + 1} / {locationLogs.length}
              </div>
            )}
          </div>
        )}

        {/* Map Container */}
        <div className="relative">
          <div 
            ref={mapRef}
            className="h-96 w-full rounded-xl border-2 border-gray-200 relative overflow-hidden shadow-lg"
          >
            {!isMapLoaded && (
              <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100">
                <div className="text-center p-6 bg-white rounded-xl shadow-lg">
                  <Loader2 className="h-10 w-10 animate-spin text-green-500 mx-auto mb-3" />
                  <p className="text-sm font-medium text-gray-700">Loading map...</p>
                  <p className="text-xs text-gray-500 mt-1">Please wait while we initialize the map</p>
                </div>
              </div>
            )}
          </div>
          
          {/* Map Overlay Info */}
          {isMapLoaded && locationLogs.length > 0 && (
            <div className="absolute top-4 right-4 bg-white/90 backdrop-blur-sm rounded-lg p-3 shadow-lg border">
              <div className="flex items-center gap-2 text-xs text-gray-600">
                <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                <span>Associate Route</span>
              </div>
            </div>
          )}
        </div>

        {/* Legend */}
        {locationLogs.length > 0 && (
          <div className="mt-6 p-4 bg-gradient-to-r from-gray-50 to-blue-50 rounded-xl border border-gray-200">
            <h4 className="text-sm font-semibold text-gray-900 mb-3">Map Legend</h4>
            <div className="flex flex-wrap gap-6 text-sm">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-green-500 rounded-full shadow-sm"></div>
                <span className="font-medium text-gray-700">Start Location</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-red-500 rounded-full shadow-sm"></div>
                <span className="font-medium text-gray-700">End Location</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-blue-500 rounded-full shadow-sm"></div>
                <span className="font-medium text-gray-700">Route Points</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-1 h-4 bg-blue-500 rounded"></div>
                <span className="font-medium text-gray-700">Route Path</span>
              </div>
            </div>
          </div>
        )}

        {locationLogs.length === 0 && !isLoading && !error && (
          <div className="text-center py-8 text-gray-500">
            <MapPin className="h-12 w-12 mx-auto mb-4 text-gray-300" />
            <p className="text-lg font-medium">No location data available</p>
            <p className="text-sm mb-4">Location tracking data will appear here when available</p>
            <div className="text-xs text-gray-400 space-y-1">
              <p>Debug Info:</p>
              <p>Work Session ID: {workSessionId || 'Not provided'}</p>
              <p>User ID: {userId || 'Not provided'}</p>
              <p>Company ID: {companyId || 'Not provided'}</p>
            </div>
          </div>
        )}

        {error && error.includes('billing') && (
          <div className="text-center py-8 text-gray-500">
            <MapPin className="h-12 w-12 mx-auto mb-4 text-gray-300" />
            <p className="text-lg font-medium">Google Maps Not Available</p>
            <p className="text-sm mb-4">Google Maps billing is not enabled for this API key</p>
            <div className="text-xs text-gray-400 space-y-1">
              <p>Location tracking data is still being collected and stored in the database.</p>
              <p>Contact your administrator to enable Google Maps billing.</p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
