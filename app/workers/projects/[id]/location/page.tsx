'use client'

import { useState, useEffect, useRef } from 'react'
import { useFormatting } from '@/lib/hooks/use-formatting'
import { useParams, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { MapPin, Phone, Clock, Navigation, CheckCircle, ArrowLeft, Plus, Minus, Maximize2, Minimize2 } from 'lucide-react'
import { toast } from 'sonner'
import WorkerNav from '../../../components/worker-nav'

interface ProjectLocationData {
  project: {
    id: string
    name: string
    description: string
    status: string
    priority: string
    locationAddress: string
    locationCity: string
    locationState: string
    locationZip: string
    latitude: number | null
    longitude: number | null
    clientName: string
    clientEmail: string
    clientPhone: string
    startDate: string
    endDate: string
    projectManager: {
      id: string
      firstName: string
      lastName: string
      email: string
    } | null
    distance: {
      text: string
      value: number
    } | null
    travelTime: {
      text: string
      value: number
    } | null
    hasLocation: boolean
    distanceError: string | null
  }
}

export default function ProjectLocationPage() {
  const params = useParams()
  const router = useRouter()
  const projectId = params.id as string
  const { formatDate } = useFormatting()
  
  const [user, setUser] = useState<any>(null)
  const [projectData, setProjectData] = useState<ProjectLocationData | null>(null)
  const [loading, setLoading] = useState(true)
  const [userLocation, setUserLocation] = useState<{lat: number, lng: number} | null>(null)
  const [checkingIn, setCheckingIn] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [mapLoaded, setMapLoaded] = useState(false)
  const mapRef = useRef<HTMLDivElement>(null)
  const mapInstanceRef = useRef<any>(null)

  // Get user's current location
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude
          })
        },
        (error) => {
          console.error('Error getting location:', error)
          toast.error('Unable to get your location. Distance calculation may not be available.')
        }
      )
    }
  }, [])

  // Fetch project data
  useEffect(() => {
    const fetchProjectData = async () => {
      if (!userLocation) return

      try {
        setLoading(true)
        const token = localStorage.getItem('workerToken')
        
        if (!token) {
          router.push('/workers/login')
          return
        }

        const response = await fetch(
          `/api/workers/projects/${projectId}/location?lat=${userLocation.lat}&lng=${userLocation.lng}`,
          {
            headers: {
              'Authorization': `Bearer ${token}`
            }
          }
        )

        if (!response.ok) {
          throw new Error('Failed to fetch project data')
        }

        const data = await response.json()
        if (data.success) {
          setProjectData({ project: data.data.project })
        } else {
          throw new Error(data.error || 'Failed to fetch project data')
        }
      } catch (error) {
        console.error('Error fetching project data:', error)
        toast.error('Failed to load project data')
      } finally {
        setLoading(false)
      }
    }

    fetchProjectData()
  }, [projectId, userLocation, router])

  // Get user data
  useEffect(() => {
    const fetchUserData = async () => {
      try {
        const token = localStorage.getItem('workerToken')
        
        const response = await fetch('/api/workers/auth/me', {
          headers: { Authorization: `Bearer ${token}` },
        })
        
        if (response.ok) {
          const userData = await response.json()
          setUser(userData.data.user)
        }
      } catch (error) {
        console.error('Error fetching user data:', error)
      }
    }

    fetchUserData()
  }, [])

  const handleCheckIn = async () => {
    if (!userLocation) {
      toast.error('Location is required for check-in')
      return
    }

    try {
      setCheckingIn(true)
      const token = localStorage.getItem('workerToken')

      const response = await fetch('/api/workers/sessions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          projectId: projectId,
          latitude: userLocation.lat,
          longitude: userLocation.lng,
          accuracy: 10,
          workType: 'maintenance',
          notes: `Checked in to project: ${projectData?.project.name}`
        })
      })

      const data = await response.json()
      if (data.success) {
        toast.success('Successfully checked in!')
        
        // Dispatch custom event to refresh clock button if header session was created
        if (data.data?.headerSession) {
          window.dispatchEvent(new CustomEvent('clockStatusRefresh'))
        }
        
        router.push('/workers/sessions')
      } else {
        if (data.data?.verification?.isWithinRadius === false) {
          toast.error(data.data.verification.message)
        } else {
          toast.error(data.error || 'Failed to check in')
        }
      }
    } catch (error) {
      console.error('Check-in error:', error)
      toast.error('Failed to check in')
    } finally {
      setCheckingIn(false)
    }
  }

  const handleGetDirections = () => {
    if (projectData?.project.latitude && projectData?.project.longitude) {
      const lat = Number(projectData.project.latitude)
      const lng = Number(projectData.project.longitude)
      const url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`
      window.open(url, '_blank')
    }
  }

  const handleCallClient = () => {
    if (projectData?.project.clientPhone) {
      window.open(`tel:${projectData.project.clientPhone}`)
    }
  }

  const handleLogout = () => {
    localStorage.removeItem("workerToken")
    router.push("/workers/login")
  }

  const formatCoordinates = (lat: number | null, lng: number | null) => {
    if (lat === null || lng === null) return 'N/A'
    return `${Number(lat).toFixed(4)}, ${Number(lng).toFixed(4)}`
  }

  // Load Google Maps (singleton pattern to prevent multiple loads)
  useEffect(() => {
    const loadGoogleMaps = () => {
      // Check if Google Maps is already loaded
      if ((window as any).google && (window as any).google.maps) {
        setMapLoaded(true)
        return
      }

      // Check if script is already being loaded
      const existingScript = document.querySelector('script[src*="maps.googleapis.com"]')
      if (existingScript) {
        // Script is already loading, wait for it
        existingScript.addEventListener('load', () => setMapLoaded(true))
        existingScript.addEventListener('error', () => {
          console.error('Failed to load Google Maps')
          toast.error('Failed to load map. Please check your internet connection.')
        })
        return
      }

      // Load Google Maps script
      const script = document.createElement('script')
      script.src = `https://maps.googleapis.com/maps/api/js?key=${process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}&libraries=places`
      script.async = true
      script.defer = true
      script.onload = () => setMapLoaded(true)
      script.onerror = () => {
        console.error('Failed to load Google Maps')
        toast.error('Failed to load map. Please check your internet connection.')
      }
      document.head.appendChild(script)
    }

    loadGoogleMaps()
  }, [])

  // Initialize map when data is loaded
  useEffect(() => {
    if (mapLoaded && projectData?.project.latitude && projectData?.project.longitude && mapRef.current) {
      const projectLat = Number(projectData.project.latitude)
      const projectLng = Number(projectData.project.longitude)
      const google = (window as any).google
      
      // Clear existing map instance
      if (mapInstanceRef.current) {
        mapInstanceRef.current = null
      }
      
      const map = new google.maps.Map(mapRef.current, {
        zoom: 15,
        center: { lat: projectLat, lng: projectLng },
        mapTypeId: 'roadmap',
        styles: [
          {
            featureType: 'poi',
            elementType: 'labels',
            stylers: [{ visibility: 'off' }]
          }
        ]
      })

      // Store map instance for cleanup
      mapInstanceRef.current = map

      // Add project marker
      new google.maps.Marker({
        position: { lat: projectLat, lng: projectLng },
        map: map,
        title: projectData.project.name,
        icon: {
          url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(`
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" fill="#ef4444"/>
            </svg>
          `),
          scaledSize: new google.maps.Size(32, 32),
          anchor: new google.maps.Point(16, 32)
        }
      })

      // Add user location marker if available
      if (userLocation) {
        new google.maps.Marker({
          position: { lat: userLocation.lat, lng: userLocation.lng },
          map: map,
          title: 'Your Location',
          icon: {
            url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(`
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" fill="#3b82f6"/>
              </svg>
            `),
            scaledSize: new google.maps.Size(24, 24),
            anchor: new google.maps.Point(12, 24)
          }
        })

        // Draw route if both locations are available
        const directionsService = new google.maps.DirectionsService()
        const directionsRenderer = new google.maps.DirectionsRenderer({
          suppressMarkers: true,
          polylineOptions: {
            strokeColor: '#3b82f6',
            strokeWeight: 4
          }
        })
        directionsRenderer.setMap(map)

        directionsService.route({
          origin: { lat: userLocation.lat, lng: userLocation.lng },
          destination: { lat: projectLat, lng: projectLng },
          travelMode: google.maps.TravelMode.DRIVING
        }, (result: any, status: any) => {
          if (status === 'OK') {
            directionsRenderer.setDirections(result)
          }
        })
      }
    }
  }, [mapLoaded, projectData, userLocation])

  // Cleanup map instance on unmount
  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current = null
      }
    }
  }, [])

  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading project details...</p>
        </div>
      </div>
    )
  }

  if (!projectData) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Project Not Found</h1>
          <p className="text-gray-600 mb-4">The requested project could not be found or you don't have access to it.</p>
          <Button onClick={() => router.back()}>Go Back</Button>
        </div>
      </div>
    )
  }

  return (
    <div className={`min-h-screen bg-gray-50 ${isFullscreen ? 'fixed inset-0 z-50' : ''}`}>
      {!isFullscreen && <WorkerNav user={user} onLogout={handleLogout} />}
      
      {/* Main Content */}
      <div className={isFullscreen ? '' : 'lg:ml-64 pt-16'}>
        {/* Header */}
        <div className="bg-white shadow-sm border-b">
          <div className="px-4 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <Button variant="outline" size="sm" onClick={() => router.back()}>
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back
                </Button>
                <div>
                  <h1 className="text-lg font-semibold text-gray-900">Preview</h1>
                  <p className="text-sm text-gray-600">Location</p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <Button variant="outline" size="sm" onClick={toggleFullscreen}>
                  {isFullscreen ? <Minimize2 className="h-4 w-4 mr-2" /> : <Maximize2 className="h-4 w-4 mr-2" />}
                  {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Desktop Layout */}
        <div className="flex flex-col lg:flex-row h-[calc(100vh-80px)]">
          {/* Map Section - Takes up more space on desktop */}
          <div className={`${isFullscreen ? 'h-full' : 'h-96 lg:h-full'} bg-gray-200 relative flex-1`}>
            {projectData.project.latitude !== null && projectData.project.longitude !== null ? (
              <div className="w-full h-full relative">
                {!mapLoaded ? (
                  <div className="w-full h-full flex items-center justify-center">
                    <div className="text-center">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
                      <p className="text-gray-600">Loading map...</p>
                    </div>
                  </div>
                ) : (
                  <div ref={mapRef} className="w-full h-full" />
                )}
              </div>
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <div className="text-center">
                  <MapPin className="h-12 w-12 text-gray-400 mx-auto mb-2" />
                  <p className="text-gray-600">No location data available</p>
                </div>
              </div>
            )}
            
            {/* Map Controls */}
            <div className="absolute top-4 right-4 flex flex-col space-y-2">
              <Button size="sm" variant="outline" className="w-10 h-10 p-0 bg-white shadow-md">
                <Plus className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="outline" className="w-10 h-10 p-0 bg-white shadow-md">
                <Minus className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Project Details Sidebar */}
          <div className="w-full lg:w-96 bg-white shadow-lg overflow-y-auto">
            <div className="p-4 space-y-4">
              <Card>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-xl">{projectData.project.name}</CardTitle>
                      <p className="text-gray-600 mt-1">Central School District</p>
                    </div>
                    <div className="flex space-x-2">
                      <Badge className="bg-blue-100 text-blue-800">
                        {projectData.project.status}
                      </Badge>
                      <Badge className="bg-yellow-100 text-yellow-800">
                        {projectData.project.priority}
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Address */}
                  <div className="flex items-start space-x-3">
                    <MapPin className="h-5 w-5 text-gray-400 mt-0.5" />
                    <div>
                      <p className="text-sm text-gray-600">Address</p>
                      <p className="font-medium text-sm">
                        {projectData.project.locationAddress}, {projectData.project.locationCity}, {projectData.project.locationState} {projectData.project.locationZip}
                      </p>
                    </div>
                  </div>

                  {/* Phone */}
                  {projectData.project.clientPhone && (
                    <div className="flex items-start space-x-3">
                      <Phone className="h-5 w-5 text-gray-400 mt-0.5" />
                      <div>
                        <p className="text-sm text-gray-600">Phone</p>
                        <p className="font-medium">{projectData.project.clientPhone}</p>
                      </div>
                    </div>
                  )}

                  {/* Assignment Date */}
                  <div className="flex items-start space-x-3">
                    <Clock className="h-5 w-5 text-gray-400 mt-0.5" />
                    <div>
                      <p className="text-sm text-gray-600">Assignment Date</p>
                      <p className="font-medium">
                        Assigned {formatDate(projectData.project.startDate || new Date().toISOString())}
                      </p>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-col space-y-3 pt-4">
                    <Button 
                      onClick={handleGetDirections}
                      disabled={!projectData.project.hasLocation}
                      className="w-full"
                    >
                      <Navigation className="h-4 w-4 mr-2" />
                      Get Directions
                    </Button>
                    
                    {projectData.project.clientPhone && (
                      <Button 
                        variant="outline" 
                        onClick={handleCallClient}
                        className="w-full"
                      >
                        <Phone className="h-4 w-4 mr-2" />
                        Call Client
                      </Button>
                    )}
                    
                    <Button 
                      onClick={handleCheckIn}
                      disabled={checkingIn}
                      className="w-full bg-green-600 hover:bg-green-700"
                    >
                      <CheckCircle className="h-4 w-4 mr-2" />
                      {checkingIn ? 'Checking In...' : 'Check-in at Location'}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Travel Information */}
              {projectData.project.hasLocation && (
                <Card>
                  <CardContent className="pt-6">
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="text-sm text-gray-600">Distance</p>
                        <p className="text-2xl font-bold">
                          {projectData.project.distance?.text || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Drive time</p>
                        <p className="text-2xl font-bold">
                          {projectData.project.travelTime?.text || 'N/A'}
                        </p>
                      </div>
                    </div>
                    {projectData.project.distanceError && (
                      <p className="text-xs text-yellow-600 mt-2">
                        {projectData.project.distanceError}
                      </p>
                    )}
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
