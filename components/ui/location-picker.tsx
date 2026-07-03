"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { MapPin, Navigation, Search, RotateCcw } from "lucide-react"
import { toast } from "sonner"

interface LocationPickerProps {
  latitude?: number
  longitude?: number
  radius?: number
  onLocationChange: (lat: number, lng: number, radius: number) => void
  onAddressChange?: (address: string) => void
  className?: string
}

export function LocationPicker({
  latitude = 0,
  longitude = 0,
  radius = 100,
  onLocationChange,
  onAddressChange,
  className = ""
}: LocationPickerProps) {
  const [currentLat, setCurrentLat] = useState(latitude)
  const [currentLng, setCurrentLng] = useState(longitude)
  const [currentRadius, setCurrentRadius] = useState(radius)
  const [address, setAddress] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [mapCenter, setMapCenter] = useState({ lat: latitude || 28.6139, lng: longitude || 77.2090 }) // Default to Delhi
  const mapRef = useRef<HTMLDivElement>(null)

  // Update local state when props change
  useEffect(() => {
    setCurrentLat(latitude)
    setCurrentLng(longitude)
    setCurrentRadius(radius)
    if (latitude && longitude) {
      setMapCenter({ lat: latitude, lng: longitude })
    }
  }, [latitude, longitude, radius])

  const getCurrentLocation = async () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported by this browser")
      return
    }

    setIsLoading(true)

    // Check permission state first (if supported)
    try {
      if ('permissions' in navigator) {
        const permissionStatus = await navigator.permissions.query({ name: 'geolocation' as PermissionName })

        if (permissionStatus.state === 'denied') {
          setIsLoading(false)
          toast.error("Location access is blocked. Please click the location icon in your browser's address bar and allow location access, then try again.", {
            duration: 8000,
          })
          return
        }
      }
    } catch (permError) {
      // Permissions API not supported or failed, continue anyway
      console.log("Permission check not supported:", permError)
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude
        const lng = position.coords.longitude
        setCurrentLat(lat)
        setCurrentLng(lng)
        setMapCenter({ lat, lng })
        onLocationChange(lat, lng, currentRadius)
        reverseGeocode(lat, lng)
        setIsLoading(false)
        toast.success("Location updated successfully")
      },
      (error) => {
        console.error("Error getting location:", error)
        setIsLoading(false)

        // Handle different geolocation error types
        switch (error.code) {
          case error.PERMISSION_DENIED:
            toast.error("Location access denied. To enable: Click the location/lock icon in your browser's address bar → Allow location access → Try again.", {
              duration: 8000,
            })
            break
          case error.POSITION_UNAVAILABLE:
            toast.error("Location information is unavailable. Please check your internet connection and GPS/location services, then try again.", {
              duration: 6000,
            })
            break
          case error.TIMEOUT:
            toast.error("Location request timed out. Please ensure your device's location services are enabled and try again.", {
              duration: 6000,
            })
            break
          default:
            toast.error("Failed to get current location. Please try again or enter coordinates manually.", {
              duration: 5000,
            })
            break
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }
    )
  }

  const reverseGeocode = async (lat: number, lng: number) => {
    try {
      // Using a free reverse geocoding service
      const response = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`
      )
      const data = await response.json()

      if (data.locality && data.principalSubdivision && data.countryName) {
        const fullAddress = `${data.locality}, ${data.principalSubdivision}, ${data.countryName}`
        setAddress(fullAddress)
        onAddressChange?.(fullAddress)
      }
    } catch (error) {
      console.error("Error reverse geocoding:", error)
    }
  }

  const handleLatChange = (value: string) => {
    const lat = parseFloat(value)
    if (!isNaN(lat) && lat >= -90 && lat <= 90) {
      setCurrentLat(lat)
      setMapCenter({ lat, lng: currentLng })
      onLocationChange(lat, currentLng, currentRadius)
    }
  }

  const handleLngChange = (value: string) => {
    const lng = parseFloat(value)
    if (!isNaN(lng) && lng >= -180 && lng <= 180) {
      setCurrentLng(lng)
      setMapCenter({ lat: currentLat, lng })
      onLocationChange(currentLat, lng, currentRadius)
    }
  }

  const handleRadiusChange = (value: string) => {
    const newRadius = parseInt(value)
    if (!isNaN(newRadius) && newRadius >= 1 && newRadius <= 10000) {
      setCurrentRadius(newRadius)
      onLocationChange(currentLat, currentLng, newRadius)
    }
  }

  const searchLocation = async () => {
    if (!address.trim()) {
      toast.error("Please enter an address to search")
      return
    }

    setIsLoading(true)
    try {
      // Using a free geocoding service
      const response = await fetch(
        `https://api.bigdatacloud.net/data/forward-geocode-client?query=${encodeURIComponent(address)}&localityLanguage=en`
      )
      const data = await response.json()

      if (data.results && data.results.length > 0) {
        const result = data.results[0]
        const lat = result.latitude
        const lng = result.longitude
        setCurrentLat(lat)
        setCurrentLng(lng)
        setMapCenter({ lat, lng })
        onLocationChange(lat, lng, currentRadius)
        toast.success("Location found successfully")
      } else {
        toast.error("Location not found. Please try a different address.")
      }
    } catch (error) {
      console.error("Error searching location:", error)
      toast.error("Failed to search location")
    } finally {
      setIsLoading(false)
    }
  }

  const resetLocation = () => {
    setCurrentLat(0)
    setCurrentLng(0)
    setCurrentRadius(100)
    setAddress("")
    setMapCenter({ lat: 28.6139, lng: 77.2090 })
    onLocationChange(0, 0, 100)
    onAddressChange?.("")
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MapPin className="h-5 w-5" />
          Project Location
        </CardTitle>
        <CardDescription>
          Set the exact location and radius for your project
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Address Search */}
        <div className="space-y-2">
          <Label htmlFor="address-search">Search Address</Label>
          <div className="flex gap-2">
            <Input
              id="address-search"
              placeholder="Enter address to search..."
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && searchLocation()}
            />
            <Button
              onClick={searchLocation}
              disabled={isLoading}
              variant="outline"
            >
              <Search className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Coordinates Input */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="latitude">Latitude</Label>
            <Input
              id="latitude"
              type="number"
              step="any"
              placeholder="28.6139"
              value={currentLat || ""}
              onChange={(e) => handleLatChange(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="longitude">Longitude</Label>
            <Input
              id="longitude"
              type="number"
              step="any"
              placeholder="77.2090"
              value={currentLng || ""}
              onChange={(e) => handleLngChange(e.target.value)}
            />
          </div>
        </div>

        {/* Radius Input */}
        <div className="space-y-2">
          <Label htmlFor="radius">Project Radius (meters)</Label>
          <Input
            id="radius"
            type="number"
            min="1"
            max="10000"
            placeholder="100"
            value={currentRadius || ""}
            onChange={(e) => handleRadiusChange(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            Set the radius around the location for project scope (1-10,000 meters)
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2">
          <Button
            onClick={getCurrentLocation}
            disabled={isLoading}
            variant="outline"
            className="flex-1"
          >
            <Navigation className="mr-2 h-4 w-4" />
            {isLoading ? "Getting Location..." : "Use Current Location"}
          </Button>
          <Button
            onClick={resetLocation}
            variant="outline"
            size="icon"
          >
            <RotateCcw className="h-4 w-4" />
          </Button>
        </div>

        {/* Map Preview */}
        <div className="space-y-2">
          <Label>Location Preview</Label>
          <div
            ref={mapRef}
            className="w-full h-48 bg-muted rounded-lg border flex items-center justify-center"
          >
            {currentLat && currentLng ? (
              <div className="text-center">
                <MapPin className="h-8 w-8 mx-auto mb-2 text-primary" />
                <p className="text-sm font-medium">
                  {currentLat.toFixed(6)}, {currentLng.toFixed(6)}
                </p>
                <p className="text-xs text-muted-foreground">
                  Radius: {currentRadius}m
                </p>
              </div>
            ) : (
              <div className="text-center text-muted-foreground">
                <MapPin className="h-8 w-8 mx-auto mb-2" />
                <p className="text-sm">No location selected</p>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
