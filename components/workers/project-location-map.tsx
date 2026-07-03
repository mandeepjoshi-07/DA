"use client"

import { useEffect, useRef, useState, useMemo } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { 
  MapPin, 
  Loader2, 
  AlertCircle,
  Navigation,
  Target,
  Ruler
} from 'lucide-react'
import { toast } from 'sonner'

interface ProjectLocation {
  latitude: number
  longitude: number
  radius: number
  address: string
  city: string
  state: string
  zip: string
}

interface ProjectLocationMapProps {
  projectLocation: ProjectLocation
  projectName: string
  className?: string
}

export function ProjectLocationMap({ 
  projectLocation, 
  projectName,
  className = ""
}: ProjectLocationMapProps) {
  const mapRef = useRef<HTMLDivElement>(null)
  const mapInstance = useRef<any>(null)
  const marker = useRef<any>(null)
  const circle = useRef<any>(null)
  const [isMapLoaded, setIsMapLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Validate and normalize project location data using useMemo to prevent re-renders
  const normalizedLocation = useMemo(() => ({
    latitude: Number(projectLocation.latitude) || 0,
    longitude: Number(projectLocation.longitude) || 0,
    radius: Number(projectLocation.radius) || 100,
    address: projectLocation.address || '',
    city: projectLocation.city || '',
    state: projectLocation.state || '',
    zip: projectLocation.zip || ''
  }), [projectLocation])

  // Check if coordinates are valid
  const isValidLocation = useMemo(() => 
    normalizedLocation.latitude !== 0 && normalizedLocation.longitude !== 0,
    [normalizedLocation.latitude, normalizedLocation.longitude]
  )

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
        setError('Failed to load Google Maps. Please check your internet connection.')
        toast.error('Failed to load Google Maps')
      }
      document.head.appendChild(script)
    }

    loadGoogleMaps()
  }, [])

  // Initialize map when loaded - only run once when conditions are met
  useEffect(() => {
    if (!isMapLoaded || !mapRef.current || !isValidLocation || mapInstance.current) return

    const initializeMap = () => {
      try {
        const center = {
          lat: normalizedLocation.latitude,
          lng: normalizedLocation.longitude
        }
        
        mapInstance.current = new window.google.maps.Map(mapRef.current, {
          zoom: 15,
          center: center,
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

        // Add project marker
        marker.current = new window.google.maps.Marker({
          position: center,
          map: mapInstance.current,
          title: projectName,
          icon: {
            url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(`
              <svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="16" cy="16" r="14" fill="#3B82F6" stroke="white" stroke-width="3"/>
                <path d="M16 8C12.6863 8 10 10.6863 10 14C10 17.3137 12.6863 20 16 20C19.3137 20 22 17.3137 22 14C22 10.6863 19.3137 8 16 8ZM16 18C13.7909 18 12 16.2091 12 14C12 11.7909 13.7909 10 16 10C18.2091 10 20 11.7909 20 14C20 16.2091 18.2091 18 16 18Z" fill="white"/>
                <circle cx="16" cy="14" r="3" fill="#3B82F6"/>
              </svg>
            `),
            scaledSize: new window.google.maps.Size(32, 32),
            anchor: new window.google.maps.Point(16, 32)
          }
        })

        // Add radius circle
        circle.current = new (window.google.maps as any).Circle({
          strokeColor: '#3B82F6',
          strokeOpacity: 0.8,
          strokeWeight: 2,
          fillColor: '#3B82F6',
          fillOpacity: 0.15,
          map: mapInstance.current,
          center: center,
          radius: normalizedLocation.radius
        })

        // Create info window
        const infoWindow = new (window.google.maps as any).InfoWindow({
          content: `
            <div class="p-3 min-w-[200px]">
              <h3 class="font-semibold text-sm text-gray-900 mb-1">${projectName}</h3>
              <p class="text-xs text-gray-600 mb-2">${normalizedLocation.address}</p>
              <p class="text-xs text-gray-500 mb-2">
                ${normalizedLocation.city}, ${normalizedLocation.state} ${normalizedLocation.zip}
              </p>
              <div class="text-xs text-gray-500 space-y-1">
                <div class="flex items-center gap-1">
                  <Target className="w-3 h-3" />
                  <span>Radius: ${normalizedLocation.radius}m</span>
                </div>
                <div class="flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  <span>${normalizedLocation.latitude.toFixed(6)}, ${normalizedLocation.longitude.toFixed(6)}</span>
                </div>
              </div>
            </div>
          `
        })

        marker.current.addListener('click', () => {
          infoWindow.open(mapInstance.current, marker.current)
        })

        // Fit map to show the circle with some padding
        const bounds = new (window.google.maps as any).LatLngBounds()
        const circleBounds = circle.current.getBounds()
        bounds.union(circleBounds)
        
        // Add padding
        const padding = 0.1
        const ne = bounds.getNorthEast()
        const sw = bounds.getSouthWest()
        const latDiff = ne.lat() - sw.lat()
        const lngDiff = ne.lng() - sw.lng()
        
        bounds.extend({ lat: ne.lat() + latDiff * padding, lng: ne.lng() + lngDiff * padding })
        bounds.extend({ lat: sw.lat() - latDiff * padding, lng: sw.lng() - lngDiff * padding })
        
        mapInstance.current.fitBounds(bounds)
      } catch (error) {
        console.error('Error initializing Google Maps:', error)
        setError('Failed to initialize map. Please check your Google Maps API key and billing settings.')
      }
    }

    initializeMap()
  }, [isMapLoaded, isValidLocation]) // Removed normalizedLocation and projectName from dependencies

  // Cleanup effect
  useEffect(() => {
    return () => {
      if (marker.current) {
        marker.current.setMap(null)
        marker.current = null
      }
      if (circle.current) {
        circle.current.setMap(null)
        circle.current = null
      }
      if (mapInstance.current) {
        mapInstance.current = null
      }
    }
  }, [])

  const formatAddress = () => {
    return `${normalizedLocation.address}, ${normalizedLocation.city}, ${normalizedLocation.state} ${normalizedLocation.zip}`
  }

  const getRadiusInFeet = () => {
    return Math.round(normalizedLocation.radius * 3.28084) // Convert meters to feet
  }

  return (
    <Card className={`${className} shadow-lg border-0 bg-gradient-to-br from-white to-blue-50/30`}>
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-3 text-xl">
          <div className="p-2 bg-blue-100 rounded-lg">
            <MapPin className="h-6 w-6 text-blue-600" />
          </div>
          <div>
            <span className="text-gray-900">Project Location</span>
            <div className="text-sm font-normal text-gray-600 mt-1">
              {projectName}
            </div>
          </div>
        </CardTitle>
        <CardDescription className="text-gray-600 mt-2">
          📍 {formatAddress()}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {error && (
          <Alert className="mb-4">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Project Details */}
        {isValidLocation && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="text-center p-4 bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl border border-blue-200 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-center justify-center mb-2">
                <div className="p-2 bg-blue-500 rounded-full">
                  <Ruler className="h-4 w-4 text-white" />
                </div>
              </div>
              <div className="text-3xl font-bold text-blue-700 mb-1">{normalizedLocation.radius}m</div>
              <div className="text-sm font-medium text-blue-600">Geofence Radius</div>
            </div>
            <div className="text-center p-4 bg-gradient-to-br from-green-50 to-green-100 rounded-xl border border-green-200 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-center justify-center mb-2">
                <div className="p-2 bg-green-500 rounded-full">
                  <Target className="h-4 w-4 text-white" />
                </div>
              </div>
              <div className="text-3xl font-bold text-green-700 mb-1">{getRadiusInFeet()}ft</div>
              <div className="text-sm font-medium text-green-600">Radius (Feet)</div>
            </div>
            <div className="text-center p-4 bg-gradient-to-br from-purple-50 to-purple-100 rounded-xl border border-purple-200 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-center justify-center mb-2">
                <div className="p-2 bg-purple-500 rounded-full">
                  <MapPin className="h-4 w-4 text-white" />
                </div>
              </div>
              <div className="text-3xl font-bold text-purple-700 mb-1">
                {Math.round(Math.PI * normalizedLocation.radius * normalizedLocation.radius / 1000)}k
              </div>
              <div className="text-sm font-medium text-purple-600">Area (m²)</div>
            </div>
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
                  <Loader2 className="h-10 w-10 animate-spin text-blue-500 mx-auto mb-3" />
                  <p className="text-sm font-medium text-gray-700">Loading map...</p>
                  <p className="text-xs text-gray-500 mt-1">Please wait while we initialize the map</p>
                </div>
              </div>
            )}
          </div>
          
          {/* Map Overlay Info */}
          {isMapLoaded && isValidLocation && (
            <div className="absolute top-4 right-4 bg-white/90 backdrop-blur-sm rounded-lg p-3 shadow-lg border">
              <div className="flex items-center gap-2 text-xs text-gray-600">
                <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                <span>Project Location</span>
              </div>
            </div>
          )}
        </div>

        {/* Project Information */}
        <div className="mt-6 space-y-4">
          <div className="flex items-start gap-4 p-4 bg-gradient-to-r from-gray-50 to-blue-50 rounded-xl border border-gray-200">
            <div className="p-2 bg-blue-100 rounded-lg">
              <MapPin className="h-5 w-5 text-blue-600" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-gray-900 mb-1">Project Address</p>
              <p className="text-sm text-gray-700 leading-relaxed">{formatAddress()}</p>
            </div>
          </div>
          
          <div className="flex items-start gap-4 p-4 bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl border border-green-200">
            <div className="p-2 bg-green-100 rounded-lg">
              <Target className="h-5 w-5 text-green-600" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-gray-900 mb-2">Geofence Details</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Radius:</span>
                  <span className="font-medium text-gray-900">{normalizedLocation.radius}m ({getRadiusInFeet()}ft)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Area:</span>
                  <span className="font-medium text-gray-900">
                    {Math.round(Math.PI * normalizedLocation.radius * normalizedLocation.radius)}m²
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-start gap-4 p-4 bg-gradient-to-r from-purple-50 to-violet-50 rounded-xl border border-purple-200">
            <div className="p-2 bg-purple-100 rounded-lg">
              <Navigation className="h-5 w-5 text-purple-600" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-gray-900 mb-1">GPS Coordinates</p>
              <p className="text-sm text-gray-700 font-mono bg-gray-100 px-3 py-2 rounded-lg">
                {Number(projectLocation.latitude).toFixed(6)}, {Number(projectLocation.longitude).toFixed(6)}
              </p>
            </div>
          </div>
        </div>

        {/* Legend */}
        <div className="mt-4 flex flex-wrap gap-4 text-sm">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-blue-500 rounded-full"></div>
            <span>Project Location</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-blue-500 rounded-full opacity-15"></div>
            <span>Geofence Area</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-1 h-4 bg-blue-500"></div>
            <span>Geofence Boundary</span>
          </div>
        </div>

        {!isValidLocation && !error && (
          <div className="text-center py-8 text-gray-500">
            <MapPin className="h-12 w-12 mx-auto mb-4 text-gray-300" />
            <p className="text-lg font-medium">Invalid Project Location</p>
            <p className="text-sm">This project does not have valid GPS coordinates configured</p>
          </div>
        )}

        {error && error.includes('billing') && (
          <div className="text-center py-8 text-gray-500">
            <MapPin className="h-12 w-12 mx-auto mb-4 text-gray-300" />
            <p className="text-lg font-medium">Google Maps Not Available</p>
            <p className="text-sm mb-4">Google Maps billing is not enabled for this API key</p>
            <div className="text-xs text-gray-400 space-y-1">
              <p>Project: {projectName}</p>
              <p>Address: {formatAddress()}</p>
              <p>Coordinates: {normalizedLocation.latitude.toFixed(6)}, {normalizedLocation.longitude.toFixed(6)}</p>
              <p>Radius: {normalizedLocation.radius}m</p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
