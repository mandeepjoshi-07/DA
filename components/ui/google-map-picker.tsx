"use client"

import { useState, useEffect, useRef } from "react"
import { MapPin } from "lucide-react"
import { toast } from "sonner"

export interface AddressComponents {
  street: string
  city: string
  state: string
  zip: string
}

interface GoogleMapPickerProps {
  latitude?: number
  longitude?: number
  radius?: number
  onLocationChange: (lat: number, lng: number) => void
  onAddressChange?: (address: string) => void
  onAddressComponentsChange?: (components: AddressComponents) => void
  onRadiusChange?: (radius: number) => void
  className?: string
  height?: string
}

export function GoogleMapPicker({
  latitude = 0,
  longitude = 0,
  radius = 100,
  onLocationChange,
  onAddressChange,
  onAddressComponentsChange,
  onRadiusChange,
  className = "",
  height = "h-64"
}: GoogleMapPickerProps) {
  const [isMapLoaded, setIsMapLoaded] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const mapRef = useRef<HTMLDivElement>(null)
  const mapInstance = useRef<any>(null)
  const marker = useRef<any>(null)
  const circle = useRef<any>(null)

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
      script.src = `https://maps.googleapis.com/maps/api/js?key=${process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}&libraries=places`
      script.async = true
      script.defer = true
      script.onload = () => setIsMapLoaded(true)
      script.onerror = () => {
        console.error('Failed to load Google Maps')
        toast.error('Failed to load Google Maps. Please check your internet connection.')
      }
      document.head.appendChild(script)
    }

    loadGoogleMaps()
  }, [])

  // Initialize map when loaded
  useEffect(() => {
    if (!isMapLoaded || !mapRef.current) return

    const initializeMap = () => {
      const hasCoords = Number.isFinite(latitude) && Number.isFinite(longitude)
      const center = hasCoords
        ? { lat: latitude as number, lng: longitude as number }
        : { lat: 28.6139, lng: 77.2090 }
      
      mapInstance.current = new window.google.maps.Map(mapRef.current, {
        zoom: Number.isFinite(latitude) && Number.isFinite(longitude) ? 15 : 10,
        center: center,
        mapTypeId: window.google.maps.MapTypeId.ROADMAP,
        streetViewControl: false,
        mapTypeControl: true,
        fullscreenControl: true,
        zoomControl: true,
        clickableIcons: false
      })

      // Add click listener
      mapInstance.current.addListener('click', (event: any) => {
        const lat = event.latLng.lat()
        const lng = event.latLng.lng()
        onLocationChange(lat, lng)
        updateMarker(lat, lng)
        reverseGeocode(lat, lng)
        toast.success("Location selected on map")
      })

      // Initialize marker and circle if coordinates exist
      if (hasCoords) {
        updateMarker(latitude as number, longitude as number)
      }
    }

    initializeMap()
  }, [isMapLoaded, latitude, longitude, onLocationChange])

  // Update marker and circle when coordinates change
  useEffect(() => {
    if (!mapInstance.current) return
    if (!(Number.isFinite(latitude) && Number.isFinite(longitude))) return

    updateMarker(latitude as number, longitude as number)
  }, [latitude, longitude])

  // Update radius circle when radius changes
  useEffect(() => {
    if (!mapInstance.current) return
    if (!(Number.isFinite(latitude) && Number.isFinite(longitude))) return

    updateCircle(latitude as number, longitude as number, radius)
  }, [latitude, longitude, radius])

  const updateMarker = (lat: number, lng: number) => {
    if (!mapInstance.current) return

    // Remove existing marker
    if (marker.current) {
      marker.current.setMap(null)
    }

    // Create new marker (draggable — drag to fine-tune the location)
    marker.current = new window.google.maps.Marker({
      position: { lat, lng },
      map: mapInstance.current,
      title: 'Drag to move',
      draggable: true,
      cursor: 'grab',
      icon: {
        url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(`
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" fill="#ef4444"/>
          </svg>
        `),
        scaledSize: new window.google.maps.Size(24, 24),
        anchor: new window.google.maps.Point(12, 24)
      }
    })

    // While dragging, keep the radius circle anchored to the marker so users
    // can see the coverage area follow the pin.
    marker.current.addListener('drag', (event: any) => {
      const newLat = event.latLng.lat()
      const newLng = event.latLng.lng()
      if (circle.current) circle.current.setCenter({ lat: newLat, lng: newLng })
    })

    // Commit the new position on drag end.
    marker.current.addListener('dragend', (event: any) => {
      const newLat = event.latLng.lat()
      const newLng = event.latLng.lng()
      onLocationChange(newLat, newLng)
      reverseGeocode(newLat, newLng)
    })

    // Center map on marker
    mapInstance.current.setCenter({ lat, lng })
    mapInstance.current.setZoom(15)

    // Update circle
    updateCircle(lat, lng, radius)
  }

  const useMyLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser')
      return
    }
    setIsLoading(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude
        const lng = pos.coords.longitude
        onLocationChange(lat, lng)
        if (mapInstance.current) {
          mapInstance.current.setCenter({ lat, lng })
          mapInstance.current.setZoom(16)
        }
        updateMarker(lat, lng)
        reverseGeocode(lat, lng)
        toast.success('Location captured from your device')
        setIsLoading(false)
      },
      (err) => {
        setIsLoading(false)
        toast.error(err.message || 'Could not get your location')
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    )
  }

  const updateCircle = (lat: number, lng: number, radius: number) => {
    if (!mapInstance.current) return

    // Remove existing circle
    if (circle.current) {
      circle.current.setMap(null)
    }

    // Create new circle
    circle.current = new window.google.maps.Circle({
      strokeColor: '#3b82f6',
      strokeOpacity: 0.8,
      strokeWeight: 2,
      fillColor: '#3b82f6',
      fillOpacity: 0.1,
      map: mapInstance.current,
      center: { lat, lng },
      radius: radius
    })
  }

  const reverseGeocode = (lat: number, lng: number) => {
    if (!window.google || !window.google.maps) return

    const geocoder = new window.google.maps.Geocoder()
    geocoder.geocode({ location: { lat, lng } }, (results: any[], status: any) => {
      if (status !== 'OK' || !results[0]) return

      if (onAddressComponentsChange) {
        const comps: any[] = results[0].address_components || []
        const get = (type: string) =>
          comps.find((c: any) => c.types.includes(type))?.long_name || ''
        const getShort = (type: string) =>
          comps.find((c: any) => c.types.includes(type))?.short_name || ''

        const streetNumber = get('street_number')
        const route = get('route')
        const street = [streetNumber, route].filter(Boolean).join(' ')

        const city =
          get('locality') ||
          get('sublocality_level_1') ||
          get('administrative_area_level_3') ||
          get('administrative_area_level_2')

        const state = get('administrative_area_level_1') || getShort('administrative_area_level_1')
        const zip = get('postal_code')

        onAddressComponentsChange({ street, city, state, zip })

        // Fall back to full formatted address for the street field when components are empty
        if (onAddressChange && !street) {
          onAddressChange(results[0].formatted_address)
        }
      } else if (onAddressChange) {
        // Legacy behaviour: no component callback, give full formatted address
        onAddressChange(results[0].formatted_address)
      }
    })
  }

  if (!isMapLoaded) {
    return (
      <div className={`w-full ${height} bg-muted rounded-lg border flex items-center justify-center ${className}`}>
        <div className="text-center text-muted-foreground">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
          <p className="text-sm">Loading Google Maps...</p>
        </div>
      </div>
    )
  }

  return (
    <div className={`w-full ${height} bg-muted rounded-lg border overflow-hidden relative ${className}`}>
      <div ref={mapRef} className="w-full h-full" />

      {/* Use my location button */}
      <button
        type="button"
        onClick={useMyLocation}
        disabled={isLoading}
        className="absolute top-2 right-2 z-10 inline-flex items-center gap-1 rounded-md bg-white/95 dark:bg-card/95 backdrop-blur-sm border border-gray-200 dark:border-border px-2.5 py-1.5 text-xs font-medium text-gray-800 dark:text-foreground shadow-sm hover:bg-white dark:hover:bg-card disabled:opacity-50"
        title="Use my current location"
      >
        <MapPin className="h-3.5 w-3.5" />
        {isLoading ? "Locating…" : "Use my location"}
      </button>

      {/* Coordinates Display */}
      {(Number.isFinite(latitude) && Number.isFinite(longitude)) && (
        <div className="absolute bottom-2 left-2 bg-white/90 dark:bg-card/90 backdrop-blur-sm rounded px-2 py-1 text-xs shadow-sm border border-transparent dark:border-border">
          <p className="font-medium text-gray-900 dark:text-foreground">
            {(latitude as number).toFixed(6)}, {(longitude as number).toFixed(6)}
          </p>
          <p className="text-muted-foreground">
            Radius: {radius}m · Drag pin to fine-tune
          </p>
        </div>
      )}

      {/* Instructions */}
      {!(Number.isFinite(latitude) && Number.isFinite(longitude)) && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="text-center text-muted-foreground bg-white/80 dark:bg-card/80 backdrop-blur-sm rounded-lg px-4 py-2 border border-transparent dark:border-border">
            <MapPin className="h-6 w-6 mx-auto mb-1" />
            <p className="text-sm font-medium">Click on map to drop a pin</p>
            <p className="text-xs">Then drag it to adjust, or type lat/lng below</p>
          </div>
        </div>
      )}
    </div>
  )
}
