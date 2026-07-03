"use client"

import { useState, useEffect, useRef } from "react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Search, MapPin, Navigation } from "lucide-react"
import { toast } from "sonner"

interface PlaceResult {
  place_id: string
  formatted_address: string
  name?: string
  geometry: {
    location: {
      lat: number
      lng: number
    }
  }
  address_components: Array<{
    long_name: string
    short_name: string
    types: string[]
  }>
}

interface PlacesAutocompleteProps {
  value: string
  onChange: (value: string) => void
  onPlaceSelect: (place: PlaceResult) => void
  onLocationSelect: (lat: number, lng: number) => void
  placeholder?: string
  disabled?: boolean
  className?: string
}


export function PlacesAutocomplete({
  value,
  onChange,
  onPlaceSelect,
  onLocationSelect,
  placeholder = "Enter address...",
  disabled = false,
  className = ""
}: PlacesAutocompleteProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [suggestions, setSuggestions] = useState<PlaceResult[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [isGoogleMapsLoaded, setIsGoogleMapsLoaded] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const autocompleteService = useRef<any>(null)
  const placesService = useRef<any>(null)

  // Load Google Maps API
  useEffect(() => {
    const loadGoogleMaps = () => {
      if (window.google && window.google.maps && window.google.maps.places) {
        setIsGoogleMapsLoaded(true)
        initializeServices()
        return
      }

      // Check if script is already being loaded
      const existingScript = document.querySelector('script[src*="maps.googleapis.com"]')
      if (existingScript) {
        existingScript.addEventListener('load', () => {
          setIsGoogleMapsLoaded(true)
          initializeServices()
        })
        return
      }

      // Load Google Maps script
      const script = document.createElement('script')
      script.src = `https://maps.googleapis.com/maps/api/js?key=${process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}&libraries=places`
      script.async = true
      script.defer = true
      script.onload = () => {
        setIsGoogleMapsLoaded(true)
        initializeServices()
      }
      script.onerror = () => {
        console.error('Failed to load Google Maps')
        toast.error('Failed to load Google Maps. Please check your internet connection.')
      }
      document.head.appendChild(script)
    }

    loadGoogleMaps()
  }, [])

  const initializeServices = () => {
    if (window.google && window.google.maps) {
      autocompleteService.current = new window.google.maps.places.AutocompleteService()
      placesService.current = new window.google.maps.places.PlacesService(
        document.createElement('div')
      )
    }
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputValue = e.target.value
    onChange(inputValue)

    if (inputValue.length > 2 && isGoogleMapsLoaded) {
      getPlacePredictions(inputValue)
    } else {
      setSuggestions([])
      setShowSuggestions(false)
    }
  }

  const getPlacePredictions = (input: string) => {
    if (!autocompleteService.current) return

    const request = {
      input,
      types: ['address'],
      componentRestrictions: { country: 'us' } // Restrict to US addresses
    }

    autocompleteService.current.getPlacePredictions(request, (predictions: any[], status: any) => {
      if (status === window.google.maps.places.PlacesServiceStatus.OK && predictions) {
        setSuggestions(predictions.map(prediction => ({
          place_id: prediction.place_id,
          formatted_address: prediction.description,
          name: prediction.structured_formatting?.main_text || prediction.description
        })) as PlaceResult[])
        setShowSuggestions(true)
      } else {
        setSuggestions([])
        setShowSuggestions(false)
        // Log error for debugging but don't show toast for autocomplete errors
        if (status !== window.google.maps.places.PlacesServiceStatus.ZERO_RESULTS) {
          console.warn('Places API autocomplete error:', status)
        }
      }
    })
  }

  const handlePlaceSelect = (place: PlaceResult) => {
    if (!placesService.current) {
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    setShowSuggestions(false)
    onChange(place.formatted_address)

    const request = {
      placeId: place.place_id,
      fields: ['place_id', 'formatted_address', 'name', 'geometry', 'address_components']
    }

    // Set a timeout to prevent infinite loading
    const timeoutId = setTimeout(() => {
      setIsLoading(false)
      toast.error("Request timed out. Please try again.")
    }, 10000) // 10 second timeout

    placesService.current.getDetails(request, (placeDetails: any, status: any) => {
      // Clear timeout since we got a response
      clearTimeout(timeoutId)

      // Always reset loading state, regardless of success or failure
      setIsLoading(false)

      if (status === window.google.maps.places.PlacesServiceStatus.OK && placeDetails) {
        const result: PlaceResult = {
          place_id: placeDetails.place_id,
          formatted_address: placeDetails.formatted_address,
          name: placeDetails.name,
          geometry: placeDetails.geometry,
          address_components: placeDetails.address_components
        }

        onPlaceSelect(result)
        onLocationSelect(
          placeDetails.geometry.location.lat(),
          placeDetails.geometry.location.lng()
        )
        toast.success("Location selected successfully")
      } else {
        console.error('Places API getDetails error:', status)
        toast.error("Failed to get place details. Please try again.")
      }
    })
  }

  const getCurrentLocation = async () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported by this browser")
      setIsLoading(false)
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
        onLocationSelect(lat, lng)

        // Reverse geocode to get address
        if (isGoogleMapsLoaded && window.google) {
          const geocoder = new window.google.maps.Geocoder()

          // Set a timeout for geocoding
          const geocodeTimeoutId = setTimeout(() => {
            setIsLoading(false)
            toast.error("Geocoding timed out. Please try again.")
          }, 8000) // 8 second timeout for geocoding

          geocoder.geocode({ location: { lat, lng } }, (results: any[], status: any) => {
            // Clear timeout since we got a response
            clearTimeout(geocodeTimeoutId)

            // Always reset loading state
            setIsLoading(false)
            if (status === 'OK' && results[0]) {
              onChange(results[0].formatted_address)
              toast.success("Current location found")
            } else {
              console.error('Geocoding error:', status)
              toast.error("Failed to get address for current location")
            }
          })
        } else {
          setIsLoading(false)
          toast.success("Current location found")
        }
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

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setShowSuggestions(false)
    }
  }

  const handleBlur = () => {
    // Delay hiding suggestions to allow clicking on them
    setTimeout(() => setShowSuggestions(false), 200)
  }

  return (
    <div className={`relative ${className}`}>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Input
            ref={inputRef}
            value={value}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            onBlur={handleBlur}
            onFocus={() => value.length > 2 && setShowSuggestions(true)}
            placeholder={placeholder}
            disabled={disabled || isLoading}
            className="pr-10"
          />
          {isLoading && (
            <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
            </div>
          )}
        </div>

        <Button
          onClick={getCurrentLocation}
          disabled={disabled || isLoading}
          variant="outline"
          size="sm"
          type="button"
          className="shrink-0"
        >
          <Navigation className="h-4 w-4" />
        </Button>
      </div>

      {/* Suggestions Dropdown */}
      {showSuggestions && suggestions.length > 0 && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-md shadow-lg max-h-60 overflow-y-auto">
          {suggestions.map((suggestion, index) => (
            <div
              key={suggestion.place_id}
              className="px-4 py-3 hover:bg-gray-50 cursor-pointer border-b border-gray-100 last:border-b-0"
              onClick={() => handlePlaceSelect(suggestion)}
            >
              <div className="flex items-start gap-3">
                <MapPin className="h-4 w-4 text-gray-400 mt-0.5 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {suggestion.name}
                  </p>
                  <p className="text-xs text-gray-500 truncate">
                    {suggestion.formatted_address}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
