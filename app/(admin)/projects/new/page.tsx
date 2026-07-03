"use client"
import React, { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

import { Checkbox } from "@/components/ui/checkbox"
import { Separator } from "@/components/ui/separator"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Plus, ArrowLeft, Loader2, User, MapPin, Search, Navigation, RotateCcw } from "lucide-react"
import { PlacesAutocomplete } from "@/components/ui/places-autocomplete"
import { GoogleMapPicker } from "@/components/ui/google-map-picker"
import { toast } from "sonner"
import { createProjectSchema, type CreateProjectInput } from "@/lib/validations/project.validation"
import { projectService, type TeamMember } from "@/lib/services/project.service"
import { useFeatureLimits } from "@/hooks/use-feature-limits"
import { FeatureModule } from "@/lib/enums/feature-module"
import { UpgradeModal } from "@/components/upgrade-modal"
import { clientService } from "@/lib/services/client.service"
import { AddClientDialog } from "@/components/clients/AddClientDialog"
import { AddUserModal } from "@/components/common/AddUserModal"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import PhoneInput from "@/components/common/PhoneInput"
import { useAuth } from "@/contexts/AuthContext"
import { detectCountryFromPhone } from "@/lib/utils/phone-validation"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { CURRENCIES } from "@/lib/constants/preferences"
import api from "@/lib/axios"
import { DatePicker } from "@/components/ui/date-picker"

export default function NewProjectPage() {
  const router = useRouter()
  const { user } = useAuth()
  const defaultPhoneCountry = user?.phone ? detectCountryFromPhone(user.phone) ?? undefined : undefined
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [availableManagers, setAvailableManagers] = useState<TeamMember[]>([])
  const [loadingManagers, setLoadingManagers] = useState(true)
  const [clients, setClients] = useState<Array<{ id: string; name: string; email?: string; phone?: string }>>([])
  const [loadingClients, setLoadingClients] = useState(true)
  const [isAddClientOpen, setIsAddClientOpen] = useState(false)
  const [isAddManagerOpen, setIsAddManagerOpen] = useState(false)
  const [selectKey, setSelectKey] = useState(0)
  // Flag to control whether only active clients should be loaded for the dropdown
  const onlyActiveClients = true

  // Calendar popover states


  // Duration calculation state
  const [calculatedDuration, setCalculatedDuration] = useState<number | null>(null)

  // Location picker states
  const [isLoading, setIsLoading] = useState(false)

  // Feature limits
  const { canCreate, getRemainingCount, getLimit, getCurrentCount, showUpgradeModal, loading: limitsLoading } = useFeatureLimits()
  const [showUpgradeModalState, setShowUpgradeModalState] = useState(false)

  // Get company default unit system
  const { preferences } = usePreferences()
  const rawUnitSystem = preferences?.unitSystem || 'Imperial'
  const defaultUnitSystem = ["Imperial", "SI"].includes(rawUnitSystem) ? rawUnitSystem : 'Imperial'
  const defaultCurrency = (preferences as any)?.currency || 'USD'

  // Track which discount field is being actively edited to prevent circular updates
  const [activeDiscountField, setActiveDiscountField] = useState<'percentage' | 'value' | null>(null)
  const [taxConfig, setTaxConfig] = useState<any>(null)

  // Helper function to limit decimal places to 3 digits
  const limitDecimalPlaces = (value: string, maxDecimals: number = 3): string => {
    if (!value || value === '') return value
    const parts = value.split('.')
    if (parts.length === 2 && parts[1].length > maxDecimals) {
      return parts[0] + '.' + parts[1].substring(0, maxDecimals)
    }
    return value
  }

  const form = useForm<any>({
    resolver: zodResolver(createProjectSchema as any),
    defaultValues: {
      name: "",
      description: "",
      projectType: "",
      hvacType: "Duct",
      priority: "medium",
      clientName: "",
      clientId: null,
      clientEmail: "",
      clientPhone: "",
      locationAddress: "",
      locationCity: "",
      locationState: "",
      locationZip: "",
      landmark: "",
      latitude: undefined,
      longitude: undefined,
      locationRadius: 100,
      budget: 0,
      startDate: "",
      endDate: "",
      estimatedDuration: 0,
      projectManagerId: "none",
      requiresPermit: false,
      hasExistingSystem: false,
      notes: "",
      unitSystem: "Imperial",
      currency: "",
      discountType: null,
      discountValue: null,
      subtotal: null,
      total: null,
    },
  })

  // Update unitSystem and currency defaults when preferences load from settings
  useEffect(() => {
    if (defaultUnitSystem && ["Imperial", "SI"].includes(defaultUnitSystem)) {
      form.setValue('unitSystem', defaultUnitSystem as "Imperial" | "SI", { shouldValidate: false })
    }
    if (defaultCurrency) {
      form.setValue('currency', defaultCurrency)
    }
  }, [defaultUnitSystem, defaultCurrency, form])

  // Get current form values for validation
  const startDate = form.watch("startDate")
  const endDate = form.watch("endDate")

  // Calculate duration function
  const calculateDuration = (startDate: string, endDate: string): number | null => {
    if (!startDate || !endDate) return null

    const start = new Date(startDate)
    const end = new Date(endDate)

    // Check if dates are valid
    if (isNaN(start.getTime()) || isNaN(end.getTime())) return null

    // Calculate difference in days and add 1 to include both start and end days
    const timeDiff = end.getTime() - start.getTime()
    const daysDiff = Math.ceil(timeDiff / (1000 * 3600 * 24)) + 1

    return daysDiff >= 1 ? daysDiff : null
  }

  // Load tax config
  useEffect(() => {
    api.get("/api/company/tax-config", { suppressErrorToast: true } as any)
      .then((r: any) => { if (r.data.success) setTaxConfig(r.data.data) })
      .catch(() => {})
  }, [])

  // Load available managers
  const loadManagers = async () => {
    try {
      setLoadingManagers(true)
      const response: any = await projectService.getAvailableManagers()
      if (response.success) {
        setAvailableManagers(response.data.data || []);
      } else {
        toast.error("Failed to load available managers")
      }
    } catch (error) {
      console.error("Error loading managers:", error)
      toast.error("Failed to load available managers")
    } finally {
      setLoadingManagers(false)
    }
  }

  useEffect(() => {
    loadManagers()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Load available clients
  useEffect(() => {
    const loadClients = async () => {
      try {
        setLoadingClients(true)
        // Fetch all active clients with no limit via dedicated endpoint
        const res = await clientService.getAllActive()
        if (res.success && res.data) {
          const payload: any = res.data
          const list = Array.isArray(payload?.data) ? payload.data : []
          setClients(list)
        }
      } catch (error) {
        console.error("Error loading clients:", error)
      } finally {
        setLoadingClients(false)
      }
    }

    loadClients()
  }, [])

  // Auto-fetch current location on first render
  useEffect(() => {
    const autoFetchLocation = () => {
      // Check if geolocation is supported
      if (!navigator.geolocation) {
        console.log("Geolocation is not supported by this browser")
        return
      }

      // Check if location is already set
      const currentLat = form.getValues("latitude")
      const currentLng = form.getValues("longitude")

      if (currentLat && currentLng) {
        console.log("Location already set, skipping auto-fetch")
        return
      }

      console.log("Auto-fetching current location...")
      setIsLoading(true)

      navigator.geolocation.getCurrentPosition(
        (position) => {
          const lat = position.coords.latitude
          const lng = position.coords.longitude
          form.setValue("latitude", lat)
          form.setValue("longitude", lng)
          reverseGeocode(lat, lng)
          setIsLoading(false)
          toast.success("Current location detected automatically")
        },
        (error) => {
          // Silent failure for auto-fetch - don't show any error messages
          // Users can still manually use the "Use Current Location" button if needed
          console.log("Auto-location fetch silently failed:", error.message, "- User can manually enable location if desired")
          setIsLoading(false)
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 300000 // 5 minutes
        }
      )
    }

    // Small delay to ensure form is fully initialized
    const timer = setTimeout(autoFetchLocation, 500)
    return () => clearTimeout(timer)
  }, [])

  // Validate dates and calculate duration when start or end date changes
  useEffect(() => {
    const startDate = form.watch("startDate")
    const endDate = form.watch("endDate")

    // Validate start date
    if (startDate) {
      const start = new Date(startDate)
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      start.setHours(0, 0, 0, 0)

      // Calculate date 1 month ago
      const oneMonthAgo = new Date(today)
      oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1)

      if (start < oneMonthAgo) {
        form.setError("startDate", {
          type: "manual",
          message: "Start date cannot be more than 1 month in the past"
        })
      } else {
        form.clearErrors("startDate")
      }
    }

    // Validate end date
    if (endDate) {
      const end = new Date(endDate)
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      end.setHours(0, 0, 0, 0)

      if (end < today) {
        form.setError("endDate", {
          type: "manual",
          message: "End date cannot be in the past"
        })
      } else if (startDate) {
        const start = new Date(startDate)
        start.setHours(0, 0, 0, 0)

        if (end < start) {
          form.setError("endDate", {
            type: "manual",
            message: "End date cannot be earlier than start date"
          })
        } else {
          form.clearErrors("endDate")
        }
      } else {
        form.clearErrors("endDate")
      }
    }

    // Trigger validation for start date when end date changes
    // This ensures start date validation persists
    if (endDate && !startDate) {
      form.trigger("startDate")
    }

    // Calculate duration
    if (startDate && endDate) {
      const duration = calculateDuration(startDate, endDate)
      setCalculatedDuration(duration)

      // Update the form's estimatedDuration field
      if (duration !== null) {
        form.setValue("estimatedDuration", duration)
      } else {
        form.setValue("estimatedDuration", 0)
      }
    } else {
      setCalculatedDuration(null)
      form.setValue("estimatedDuration", 0)
    }
  }, [form.watch("startDate"), form.watch("endDate")])

  // Location picker functions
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
        form.setValue("latitude", lat)
        form.setValue("longitude", lng)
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
            toast.error("Location access denied. To enable: Click the location/lock icon in your browser's address bar â†’ Allow location access â†’ Try again.", {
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
      const response = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`
      )
      const data = await response.json()

      if (data.locality && data.principalSubdivision && data.countryName) {
        const fullAddress = `${data.locality}, ${data.principalSubdivision}, ${data.countryName}`
        // Auto-populate address fields if they're empty
        if (!form.getValues("locationAddress")) {
          form.setValue("locationAddress", fullAddress)
        }
      }
    } catch (error) {
      console.error("Error reverse geocoding:", error)
    }
  }

  const searchLocation = async () => {
    const addressValue = form.getValues("locationAddress")
    if (!addressValue?.trim()) {
      toast.error("Please enter an address to search")
      return
    }

    setIsLoading(true)
    try {
      const response = await fetch(
        `https://api.bigdatacloud.net/data/forward-geocode-client?query=${encodeURIComponent(addressValue)}&localityLanguage=en`
      )
      const data = await response.json()

      if (data.results && data.results.length > 0) {
        const result = data.results[0]
        const lat = result.latitude
        const lng = result.longitude
        form.setValue("latitude", lat)
        form.setValue("longitude", lng)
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
    form.setValue("latitude", "")
    form.setValue("longitude", "")
    form.setValue("locationRadius", 100)
  }

  const handlePlaceSelect = (place: any) => {
    // Extract address components
    const addressComponents = place.address_components || []

    // Find specific components
    const streetNumber = addressComponents.find((comp: any) =>
      comp.types.includes('street_number')
    )?.long_name || ''

    const route = addressComponents.find((comp: any) =>
      comp.types.includes('route')
    )?.long_name || ''

    const city = addressComponents.find((comp: any) =>
      comp.types.includes('locality')
    )?.long_name || ''

    const state = addressComponents.find((comp: any) =>
      comp.types.includes('administrative_area_level_1')
    )?.short_name || ''

    const zipCode = addressComponents.find((comp: any) =>
      comp.types.includes('postal_code')
    )?.long_name || ''

    // Update form fields
    form.setValue("locationAddress", `${streetNumber} ${route}`.trim())
    form.setValue("locationCity", city)
    form.setValue("locationState", state)
    form.setValue("locationZip", zipCode)
  }

  const handleLocationSelect = (lat: number, lng: number) => {
    form.setValue("latitude", lat)
    form.setValue("longitude", lng)
  }

  // Check feature limits on mount (fallback in case user navigates directly)
  useEffect(() => {
    const checkLimits = async () => {
      if (!limitsLoading && !(await canCreate(FeatureModule.PROJECTS))) {
        setShowUpgradeModalState(true)
      }
    }
    checkLimits()
  }, [limitsLoading, canCreate])


  const onSubmit = async (data: CreateProjectInput) => {
    // Check feature limits before submission
    if (!(await canCreate(FeatureModule.PROJECTS))) {
      setShowUpgradeModalState(true)
      return
    }

    try {
      setIsSubmitting(true)

      // Trim only leading and trailing whitespace from string fields
      const trimmedData = {
        ...data,
        name: data.name?.trim() || "",
        description: data.description?.trim() || "",
        projectType: data.projectType?.trim() || "",
        clientName: data.clientName?.trim() || "",
        clientEmail: data.clientEmail?.trim() || "",
        clientPhone: data.clientPhone?.trim() || "",
        locationAddress: data.locationAddress?.trim() || "",
        locationCity: data.locationCity?.trim() || "",
        locationState: data.locationState?.trim() || "",
        locationZip: data.locationZip?.trim() || "",
        landmark: data.landmark?.trim() || "",
        latitude: data.latitude,
        longitude: data.longitude,
        locationRadius: data.locationRadius || 100,
        startDate: data.startDate?.trim() || "",
        endDate: data.endDate?.trim() || "",
        notes: data.notes?.trim() || "",
      }


      // Calculate subtotal and total based on discount
      const formData = data as any
      const budget = formData.budget && formData.budget > 0 ? Number(formData.budget) : 0
      let subtotal = budget // Subtotal comes from budget
      let total = subtotal

      // Calculate discount and total if percentage is provided
      if (formData.discountType !== null && formData.discountType !== undefined && formData.discountType > 0 && subtotal > 0) {
        const discountPercentage = Number(formData.discountType)
        const discountAmount = (subtotal * discountPercentage) / 100
        total = subtotal - discountAmount
        if (total < 0) total = 0
      }

      // Convert budget to number if provided and not 0
      const projectData = {
        ...trimmedData,
        unitSystem: (data as any).unitSystem || defaultUnitSystem,
        latitude: (trimmedData.latitude === "" || trimmedData.latitude === undefined || trimmedData.latitude === null) ? null : Number(trimmedData.latitude),
        longitude: (trimmedData.longitude === "" || trimmedData.longitude === undefined || trimmedData.longitude === null) ? null : Number(trimmedData.longitude),
        budget: budget > 0 ? budget : undefined,
        estimatedDuration: trimmedData.estimatedDuration && trimmedData.estimatedDuration > 0 ? Number(trimmedData.estimatedDuration) : undefined,
        projectManagerId: trimmedData.projectManagerId === "none" ? undefined : trimmedData.projectManagerId,
        discountType: formData.discountType !== null && formData.discountType !== undefined && formData.discountType > 0 ? Number(formData.discountType) : null, // Send percentage as number
        discountValue: formData.discountValue !== null && formData.discountValue !== undefined ? Number(formData.discountValue) : null, // Store calculated discount amount
        subtotal: subtotal > 0 ? subtotal : null,
        total: total > 0 ? total : null,
      }

      const response = await projectService.createProject(projectData);

      if (response.success) {
        toast.success("Project created successfully!")
        router.push("/projects")
      } else {
        toast.error(response.message || "Failed to create project")
      }
    } catch (error) {
      console.error("Error creating project:", error)
      toast.error("An unexpected error occurred")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Button
          variant={"outline" as any}
          size="sm"
          onClick={() => router.push("/projects")}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Projects
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Add Project</h1>
          <p className="text-muted-foreground">Set up a new HVAC project with client details and specifications.</p>
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Project Information */}
            <Card>
              <CardHeader>
                <CardTitle>Project Information</CardTitle>
                <CardDescription>Basic project details and specifications</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }: { field: any }) => (
                    <FormItem>
                      <label className="text-sm font-medium">
                        Project Name
                        <span className="text-red-500">*</span>
                      </label>
                      <FormControl>
                        <Input
                          placeholder="Downtown Office HVAC Installation"
                          {...field}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) => field.onChange(e.target.value)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="projectType"
                  render={({ field }: { field: any }) => (
                    <FormItem>
                      <label className="text-sm font-medium">
                        Project Type <span className="text-red-500">*</span>
                      </label>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select project type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="installation">New Installation</SelectItem>
                          <SelectItem value="replacement">System Replacement</SelectItem>
                          <SelectItem value="repair">Repair &amp; Maintenance</SelectItem>
                          <SelectItem value="upgrade">System Upgrade</SelectItem>
                          <SelectItem value="inspection">Inspection &amp; Assessment</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="hvacType"
                  render={({ field }: { field: any }) => (
                    <FormItem>
                      <label className="text-sm font-medium">
                        HVAC System Type
                      </label>
                      <Select value={field.value || "Duct"} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select HVAC type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="Duct">Duct</SelectItem>
                          <SelectItem value="VRV">VRV</SelectItem>
                          <SelectItem value="VRF">VRF</SelectItem>
                          <SelectItem value="VRV + Duct">VRV + Duct</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="priority"
                  render={({ field }: { field: any }) => (
                    <FormItem>
                      <FormLabel>Priority Level</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select priority" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="low">Low</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="high">High</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="unitSystem"
                    render={({ field }: { field: any }) => (
                      <FormItem>
                        <label className="text-sm font-medium">
                          Unit System <span className="text-red-500">*</span>
                        </label>
                        <Select value={["Imperial", "SI"].includes(field.value) ? field.value : defaultUnitSystem} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="Imperial">Imperial (ft, sq ft)</SelectItem>
                            <SelectItem value="SI">SI / Metric (m, sqm)</SelectItem>
                          </SelectContent>
                        </Select>
                        {/* <p className="text-xs text-muted-foreground">Cannot be changed after project creation</p> */}
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="currency"
                    render={({ field }: { field: any }) => (
                      <FormItem>
                        <label className="text-sm font-medium">Currency</label>
                        <Select value={field.value || defaultCurrency} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {CURRENCIES.map((c) => (
                              <SelectItem key={c.value} value={c.value}>
                                {c.symbol} {c.label} ({c.code})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }: { field: any }) => (
                    <FormItem>
                      <FormLabel>Project Description</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Detailed description of the HVAC project requirements..."
                          rows={3}
                          {...field}
                          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => field.onChange(e.target.value)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid lg:grid-cols-2 sm:grid-cols-1 gap-4">
                  <FormField
                    control={form.control}
                    name="startDate"
                    render={({ field }: { field: any }) => (
                      <FormItem className="flex flex-col">
                        <label className="text-sm font-medium">
                          Start Date <span className="text-red-500">*</span>
                        </label>
                        <FormControl>
                          <DatePicker
                            value={field.value ? new Date(field.value) : undefined}
                            onChange={(d) => {
                              if (d) {
                                const iso = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0).toISOString()
                                field.onChange(iso)
                                if (endDate && new Date(endDate) < new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0)) {
                                  form.setValue("endDate", "")
                                }
                              } else {
                                field.onChange(undefined)
                              }
                            }}
                            disabled={(d) => { const p = new Date(); p.setMonth(p.getMonth() - 1); p.setHours(0, 0, 0, 0); return d < p }}
                          />
                        </FormControl>
                        <p className="text-xs text-muted-foreground">
                          You can select today's date or any date up to 1 month in the past
                        </p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="endDate"
                    render={({ field }: { field: any }) => (
                      <FormItem className="flex flex-col">
                        <FormLabel className="text-sm font-medium">
                          End Date <span className="text-gray-400">(Optional)</span>
                        </FormLabel>
                        <FormControl>
                          <DatePicker
                            value={field.value ? new Date(field.value) : undefined}
                            onChange={(d) => {
                              field.onChange(d ? new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0).toISOString() : undefined)
                            }}
                            disabled={(d) => {
                              const t = startDate ? new Date(startDate) : new Date()
                              t.setHours(0, 0, 0, 0)
                              return d < t
                            }}
                          />
                        </FormControl>
                        <p className="text-xs text-muted-foreground">
                          If provided, must be after start date and not in the past
                        </p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="budget"
                    render={({ field }: { field: any }) => (
                      <FormItem>
                        <FormLabel>Estimated Budget</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="0.00"
                            value={field.value !== null && field.value !== undefined ? String(field.value) : ""}
                            onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => { if (["e", "E", "+", "-"].includes(e.key)) e.preventDefault() }}
                            onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                              const value = e.target.value ? Number(e.target.value) : null
                              field.onChange(value)

                              // Update subtotal from budget
                              if (value !== null && value > 0) {
                                ; (form.setValue as any)("subtotal", value)

                                // Recalculate discount and total if percentage is set
                                const discountPercentage = (form.getValues() as any).discountType as number | null | undefined
                                if (discountPercentage !== null && discountPercentage !== undefined && discountPercentage > 0) {
                                  const discountAmount = (value * discountPercentage) / 100
                                  const newTotal = value - discountAmount
                                    ; (form.setValue as any)("discountValue", discountAmount)
                                    ; (form.setValue as any)("total", newTotal > 0 ? newTotal : 0)
                                } else {
                                  ; (form.setValue as any)("total", value)
                                }
                              } else {
                                ; (form.setValue as any)("subtotal", null)
                                  ; (form.setValue as any)("total", null)
                              }
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="estimatedDuration"
                    render={({ field }: { field: any }) => (
                      <FormItem>
                        <FormLabel>Duration (Days)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            placeholder="Auto-calculated"
                            value={field.value !== null && field.value !== undefined ? String(field.value) : ""}
                            readOnly
                            className="bg-muted cursor-not-allowed"
                          />
                        </FormControl>
                        <p className="text-xs text-muted-foreground">
                          {calculatedDuration !== null
                            ? `Calculated from start and end dates (${calculatedDuration} days)`
                            : "Duration will be calculated automatically when both start and end dates are selected"
                          }
                        </p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <Separator />

                <div className="space-y-4">
                  <h3 className="text-sm font-medium">Pricing & Discount</h3>

                  <FormField
                    control={form.control}
                    name={"subtotal" as any}
                    render={({ field }: { field: any }) => {
                      // Auto-populate subtotal from budget
                      const budget = (form.getValues() as any).budget as number | null | undefined
                      const currentSubtotal = field.value as number | null | undefined
                      const subtotalValue = budget && budget > 0 ? budget : (currentSubtotal || 0)

                      // Update field if budget changed
                      if (budget && budget > 0 && currentSubtotal !== budget) {
                        field.onChange(budget)
                        // Recalculate total if discount percentage exists
                        const discountPercentage = (form.getValues() as any).discountType as number | null | undefined
                        if (discountPercentage !== null && discountPercentage !== undefined && discountPercentage > 0) {
                          const discountAmount = (budget * discountPercentage) / 100
                          const newTotal = budget - discountAmount
                            ; (form.setValue as any)("discountValue", discountAmount)
                            ; (form.setValue as any)("total", newTotal > 0 ? newTotal : 0)
                        } else {
                          ; (form.setValue as any)("total", budget)
                        }
                      }

                      return (
                        <FormItem>
                          <FormLabel>Subtotal</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              step="0.01"
                              placeholder="0.00"
                              value={subtotalValue > 0 ? String(subtotalValue) : ""}
                              readOnly
                              className="bg-muted cursor-not-allowed"
                            />
                          </FormControl>
                          <FormMessage />
                          <p className="text-xs text-muted-foreground">
                            Auto-calculated from Estimated Budget
                          </p>
                        </FormItem>
                      )
                    }}
                  />

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name={"discountType" as any}
                      render={({ field }: { field: any }) => {
                        const discountPercentage = field.value as number | null | undefined
                        const discountValue = (form.getValues() as any).discountValue as number | null | undefined
                        const subtotal = (form.getValues() as any).subtotal as number | null | undefined

                        // If user is editing value field, calculate percentage from value and make percentage read-only
                        const isEditingValue = activeDiscountField === 'value'
                        const shouldCalculateFromValue = isEditingValue &&
                          discountValue !== null && discountValue !== undefined && discountValue > 0 &&
                          subtotal !== null && subtotal !== undefined && subtotal > 0

                        // Auto-calculate percentage from discount value when user is editing value field
                        let calculatedPercentage = discountPercentage
                        if (shouldCalculateFromValue) {
                          calculatedPercentage = (discountValue / subtotal) * 100
                          // Update the field value if it's different (use setValue to avoid triggering onChange)
                          if (Math.abs((field.value || 0) - calculatedPercentage) > 0.01) {
                            form.setValue("discountType" as any, calculatedPercentage, { shouldValidate: false })
                          }
                        }

                        return (
                          <FormItem>
                            <FormLabel>Discount Percentage (%)</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                max="100"
                                placeholder="0.00"
                                value={calculatedPercentage !== null && calculatedPercentage !== undefined ? String(calculatedPercentage) : ""}
                                readOnly={isEditingValue}
                                onFocus={() => setActiveDiscountField('percentage')}
                                onBlur={() => {
                                  // Clear active field after a delay to allow switching between fields
                                  setTimeout(() => {
                                    setActiveDiscountField(null)
                                  }, 200)
                                }}
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                                  setActiveDiscountField('percentage')

                                  // Limit decimal places to 3
                                  const limitedValue = limitDecimalPlaces(e.target.value)
                                  if (limitedValue !== e.target.value) {
                                    e.target.value = limitedValue
                                  }

                                  const numValue = limitedValue ? Number(limitedValue) : null

                                  // Validate: cannot exceed 100%
                                  if (numValue !== null && numValue > 100) {
                                    form.setError("discountType" as any, {
                                      type: "manual",
                                      message: "Discount percentage cannot exceed 100%"
                                    })
                                    return
                                  }

                                  // Validate: max 3 decimal places
                                  if (limitedValue && limitedValue.includes('.')) {
                                    const decimalPart = limitedValue.split('.')[1]
                                    if (decimalPart && decimalPart.length > 3) {
                                      form.setError("discountType" as any, {
                                        type: "manual",
                                        message: "Maximum 3 decimal places allowed"
                                      })
                                      return
                                    }
                                  }

                                  // Clear any previous errors
                                  form.clearErrors("discountType" as any)

                                  field.onChange(numValue)

                                  // Auto-calculate discount value and total when user is editing percentage
                                  const currentSubtotal = (form.getValues() as any).subtotal as number | null | undefined
                                  if (numValue !== null && numValue !== undefined && numValue > 0 && currentSubtotal !== null && currentSubtotal !== undefined && currentSubtotal > 0) {
                                    const discountAmount = (currentSubtotal * numValue) / 100
                                    const newTotal = currentSubtotal - discountAmount
                                      ; (form.setValue as any)("discountValue", discountAmount)
                                      ; (form.setValue as any)("total", newTotal > 0 ? newTotal : 0)
                                  } else {
                                    ; (form.setValue as any)("discountValue", null)
                                      ; (form.setValue as any)("total", currentSubtotal || 0)
                                  }
                                }}
                              />
                            </FormControl>
                            <FormMessage />

                          </FormItem>
                        )
                      }}
                    />

                    <FormField
                      control={form.control}
                      name={"discountValue" as any}
                      render={({ field }: { field: any }) => {
                        const discountPercentage = (form.getValues() as any).discountType as number | null | undefined
                        const subtotal = (form.getValues() as any).subtotal as number | null | undefined
                        const currentDiscountValue = field.value as number | null | undefined

                        // If user is editing percentage field, calculate value from percentage and make value read-only
                        const isEditingPercentage = activeDiscountField === 'percentage'
                        const shouldCalculateFromPercentage = isEditingPercentage &&
                          discountPercentage !== null && discountPercentage !== undefined && discountPercentage > 0 &&
                          subtotal !== null && subtotal !== undefined && subtotal > 0

                        // Auto-calculate discount value when user is editing percentage field
                        let discountValue = currentDiscountValue
                        if (shouldCalculateFromPercentage) {
                          discountValue = (subtotal * discountPercentage) / 100
                          // Update the field value if it's different (use setValue to avoid triggering onChange)
                          if (Math.abs((field.value || 0) - discountValue) > 0.01) {
                            form.setValue("discountValue" as any, discountValue, { shouldValidate: false })
                          }
                        }

                        return (
                          <FormItem>
                            <FormLabel>Discount Value</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                step="0.01"
                                placeholder="0.00"
                                value={discountValue !== null && discountValue !== undefined ? String(discountValue) : ""}
                                readOnly={isEditingPercentage}
                                onFocus={() => setActiveDiscountField('value')}
                                onBlur={() => {
                                  // Clear active field after a delay to allow switching between fields
                                  setTimeout(() => {
                                    setActiveDiscountField(null)
                                  }, 200)
                                }}
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                                  setActiveDiscountField('value')

                                  // Limit decimal places to 3
                                  const limitedValue = limitDecimalPlaces(e.target.value)
                                  if (limitedValue !== e.target.value) {
                                    e.target.value = limitedValue
                                  }

                                  const numValue = limitedValue ? Number(limitedValue) : null

                                  // Validate: max 3 decimal places
                                  if (limitedValue && limitedValue.includes('.')) {
                                    const decimalPart = limitedValue.split('.')[1]
                                    if (decimalPart && decimalPart.length > 3) {
                                      form.setError("discountValue" as any, {
                                        type: "manual",
                                        message: "Maximum 3 decimal places allowed"
                                      })
                                      return
                                    }
                                  }

                                  // Validate: check if calculated percentage exceeds 100%
                                  const currentSubtotal = (form.getValues() as any).subtotal as number | null | undefined
                                  if (numValue !== null && numValue !== undefined && numValue > 0 && currentSubtotal !== null && currentSubtotal !== undefined && currentSubtotal > 0) {
                                    const calculatedPercentage = (numValue / currentSubtotal) * 100

                                    if (calculatedPercentage > 100) {
                                      form.setError("discountValue" as any, {
                                        type: "manual",
                                        message: "Discount value results in a percentage greater than 100%"
                                      })
                                      return
                                    }
                                  }

                                  // Clear any previous errors
                                  form.clearErrors("discountValue" as any)

                                  field.onChange(numValue)

                                  // Auto-calculate percentage and total when user is editing value field
                                  if (numValue !== null && numValue !== undefined && numValue > 0 && currentSubtotal !== null && currentSubtotal !== undefined && currentSubtotal > 0) {
                                    const calculatedPercentage = (numValue / currentSubtotal) * 100
                                    const newTotal = currentSubtotal - numValue
                                      ; (form.setValue as any)("discountType", calculatedPercentage)
                                      ; (form.setValue as any)("total", newTotal > 0 ? newTotal : 0)
                                  } else {
                                    ; (form.setValue as any)("discountType", null)
                                      ; (form.setValue as any)("total", currentSubtotal || 0)
                                  }
                                }}
                              />
                            </FormControl>
                            <FormMessage />

                          </FormItem>
                        )
                      }}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name={"total" as any}
                    render={({ field }: { field: any }) => {
                      const totalVal = field.value !== null && field.value !== undefined ? Number(field.value) : 0;
                      const curr = (form.watch("currency") || defaultCurrency || "INR").toUpperCase();
                      const isIndia = ["india", "in"].includes((taxConfig?.taxCountry || "").trim().toLowerCase());
                      const taxRate = Number(taxConfig?.taxRateDefault || 0);
                      const hasTax = isIndia && curr === "INR" && taxRate > 0 && totalVal > 0;
                      const taxAmt = hasTax ? Math.round(totalVal * (taxRate / 100) * 100) / 100 : 0;
                      return (
                        <FormItem>
                          <FormLabel>Total (After Discount)</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              step="0.01"
                              placeholder="0.00"
                              value={field.value !== null && field.value !== undefined ? String(field.value) : ""}
                              readOnly
                              className="bg-muted cursor-not-allowed"
                            />
                          </FormControl>
                          {hasTax && (
                            <div className="mt-1 rounded-md border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-2 text-xs space-y-0.5">
                              <div className="flex justify-between text-muted-foreground">
                                <span>Pre-tax</span>
                                <span>{curr} {totalVal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                              </div>
                              <div className="flex justify-between text-amber-700 dark:text-amber-400">
                                <span>{taxConfig?.taxType || "GST"} ({taxRate}%)</span>
                                <span>+{curr} {taxAmt.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                              </div>
                              <div className="flex justify-between font-semibold text-foreground border-t border-amber-200 dark:border-amber-800 pt-0.5">
                                <span>Total incl. {taxConfig?.taxType || "GST"}</span>
                                <span>{curr} {(totalVal + taxAmt).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                              </div>
                            </div>
                          )}
                          <FormMessage />
                        </FormItem>
                      );
                    }}
                  />
                </div>
                {/* Site Address Section */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-5 w-5 text-blue-600" />
                    <h4 className="text-lg font-semibold">Site Address</h4>
                    {/* <span className="text-red-500 text-sm">*</span> */}
                  </div>

                  <FormField
                    control={form.control}
                    name="locationAddress"
                    render={({ field }: { field: any }) => (
                      <FormItem>
                        <label className="text-sm font-medium">
                          Street Address <span className="text-red-500">*</span>
                        </label>
                        <FormControl>
                          <PlacesAutocomplete
                            value={field.value}
                            onChange={field.onChange}
                            onPlaceSelect={handlePlaceSelect}
                            onLocationSelect={handleLocationSelect}
                            placeholder="123 Business Avenue, Suite 100"
                            disabled={isSubmitting}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <FormField
                      control={form.control}
                      name="locationCity"
                      render={({ field }: { field: any }) => (
                        <FormItem>
                          <label className="text-sm font-medium">
                            City <span className="text-red-500">*</span>
                          </label>
                          <FormControl>
                            <Input
                              placeholder="New York"
                              {...field}
                              onChange={(e: React.ChangeEvent<HTMLInputElement>) => field.onChange(e.target.value)}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="locationState"
                      render={({ field }: { field: any }) => (
                        <FormItem>
                          <FormLabel className="text-sm font-medium">
                            State
                          </FormLabel>
                          <FormControl>
                            <Input
                              placeholder="NY"
                              {...field}
                              onChange={(e: React.ChangeEvent<HTMLInputElement>) => field.onChange(e.target.value)}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="locationZip"
                      render={({ field }: { field: any }) => (
                        <FormItem>
                          <FormLabel className="text-sm font-medium">
                            ZIP Code
                          </FormLabel>
                          <FormControl>
                            <Input
                              placeholder="10001"
                              {...field}
                              onChange={(e: React.ChangeEvent<HTMLInputElement>) => field.onChange(e.target.value)}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="landmark"
                    render={({ field }: { field: any }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium">
                          Landmark
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Near Central Park, Next to ABC Mall, etc."
                            {...field}
                            onChange={(e: React.ChangeEvent<HTMLInputElement>) => field.onChange(e.target.value)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Location Picker Integration */}
                  <div className="space-y-4 pt-4 border-t">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-blue-600" />
                      <h5 className="text-md font-medium">Exact Location & Radius</h5>
                      {/* <span className="text-xs text-red-500">(Required)</span> */}
                    </div>


                    {/* Coordinates Input */}
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="latitude" className="text-sm">
                          Latitude <span className="text-gray-400">(Optional)</span>
                        </Label>
                        <Input
                          id="latitude"
                          type="number"
                          step="any"
                          value={form.watch("latitude") || ""}
                          readOnly
                          className="bg-gray-50 cursor-not-allowed"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="longitude" className="text-sm">
                          Longitude <span className="text-gray-400">(Optional)</span>
                        </Label>
                        <Input
                          id="longitude"
                          type="number"
                          step="any"
                          value={form.watch("longitude") || ""}
                          readOnly
                          className="bg-gray-50 cursor-not-allowed"
                        />
                      </div>
                    </div>

                    {/* Radius Input */}
                    <div className="space-y-2">
                      <Label htmlFor="radius" className="text-sm">Project Radius (meters)</Label>
                      <Input
                        id="radius"
                        type="number"
                        min="1"
                        max="10000"
                        placeholder="100"
                        value={form.watch("locationRadius") || ""}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                          const radius = parseInt(e.target.value)
                          if (!isNaN(radius) && radius >= 1 && radius <= 10000) {
                            form.setValue("locationRadius", radius)
                          }
                        }}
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
                        size="sm"
                        className="flex-1"
                        type="button"
                      >
                        {isLoading ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <Navigation className="mr-2 h-4 w-4" />
                        )}
                        {isLoading ? "Getting Location..." : "Use Current Location"}
                      </Button>
                      <Button
                        onClick={resetLocation}
                        variant="outline"
                        size="sm"
                        type="button"
                      >
                        <RotateCcw className="h-4 w-4" />
                      </Button>
                    </div>

                    {/* Map Instructions */}
                    <div className="bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 rounded-lg p-3">
                      <div className="flex items-start gap-2">
                        <MapPin className="h-4 w-4 text-blue-600 dark:text-blue-400 mt-0.5" />
                        <div className="text-sm">
                          <p className="font-medium text-blue-900 dark:text-foreground">How to select location:</p>
                          <ul className="text-blue-700 dark:text-muted-foreground mt-1 space-y-1">
                            <li>• Type an address above to see search suggestions and select from the dropdown</li>
                            <li>• Click the location button next to the address field to use your current location</li>
                            <li>• Click "Use Current Location" below to get your current position</li>
                            <li>• Click anywhere on the map to set the exact location (address will auto-populate)</li>
                            <li>• Manually enter coordinates in the fields above</li>
                            <li>• Adjust the radius to define the project area</li>
                          </ul>
                        </div>
                      </div>
                    </div>

                    {/* Interactive Google Map */}
                    <div className="space-y-2">
                      <Label className="text-sm">Select Location on Map</Label>
                      <GoogleMapPicker
                        latitude={form.watch("latitude") ? Number(form.watch("latitude")) : undefined}
                        longitude={form.watch("longitude") ? Number(form.watch("longitude")) : undefined}
                        radius={form.watch("locationRadius") || 100}
                        onLocationChange={(lat, lng) => {
                          form.setValue("latitude", lat)
                          form.setValue("longitude", lng)
                        }}
                        onAddressChange={(address) => {
                          form.setValue("locationAddress", address)
                        }}
                        onAddressComponentsChange={(components) => {
                          if (components.street) form.setValue("locationAddress", components.street)
                          if (components.city) form.setValue("locationCity", components.city)
                          if (components.state) form.setValue("locationState", components.state)
                          if (components.zip) form.setValue("locationZip", components.zip)
                        }}
                        onRadiusChange={(newRadius) => {
                          form.setValue("locationRadius", newRadius)
                        }}
                        height="h-64"
                      />
                      <p className="text-xs text-muted-foreground">
                        Click anywhere on the map to set the project location (address, city, state &amp; ZIP will be auto-filled)
                      </p>
                    </div>
                  </div>

                  <p className="text-xs text-muted-foreground">
                    Complete site address information is required for project planning and documentation.
                    Exact coordinates and radius are optional but recommended for precise project scope.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Client Information */}
            <Card>
              <CardHeader>
                <CardTitle>Client Information</CardTitle>
                <CardDescription>Contact details and project location</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="clientId"
                  render={({ field }: { field: any }) => (
                    <FormItem>
                      <label className="text-sm font-medium">Select Client</label>
                      <FormControl>
                        <Select
                          key={selectKey}
                          value={field.value || undefined}
                          onValueChange={(value) => {
                            if (value === "__create__") {
                              field.onChange(undefined)
                              setIsAddClientOpen(true)
                              return
                            }
                            if (value) {
                              const selectedClient = clients.find((c) => c.id === value)
                              if (selectedClient) {
                                field.onChange(selectedClient.id)
                                form.setValue("clientId", selectedClient.id, { shouldValidate: true })
                                form.setValue("clientName", selectedClient.name, { shouldValidate: true })
                                if (selectedClient.email) {
                                  form.setValue("clientEmail", selectedClient.email, { shouldValidate: true })
                                }
                                if (selectedClient.phone) {
                                  form.setValue("clientPhone", selectedClient.phone, { shouldValidate: true })
                                }
                                // Clear validation errors for client fields when client is selected
                                form.clearErrors("clientName")
                                form.clearErrors("clientEmail")
                              }
                            } else {
                              // If no client selected, clear the fields
                              form.setValue("clientId", null, { shouldValidate: true })
                              form.setValue("clientName", "", { shouldValidate: true })
                              form.setValue("clientEmail", "", { shouldValidate: true })
                              form.setValue("clientPhone", "", { shouldValidate: true })
                            }
                          }}
                          disabled={loadingClients}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder={loadingClients ? "Loading clients..." : "Select a client (optional)"} />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__create__" className="text-primary font-medium">+ Add new client</SelectItem>
                            {clients.length === 0 && !loadingClients ? (
                              <div className="py-2 px-3 text-sm text-muted-foreground text-center">No clients found</div>
                            ) : (
                              clients.map((client) => (
                                <SelectItem key={client.id} value={client.id}>
                                  {client.name} {client.email ? `(${client.email})` : ""}
                                </SelectItem>
                              ))
                            )}
                          </SelectContent>
                        </Select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="clientName"
                  render={({ field }: { field: any }) => (
                    <FormItem>
                      <label className="text-sm font-medium">
                        Client Name <span className="text-red-500">*</span>
                      </label>
                      <FormControl>
                        <Input
                          placeholder="ABC Corporation"
                          {...field}
                          disabled={!!form.watch("clientId")}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                            field.onChange(e.target.value)
                            // If user manually types and it doesn't match selected client, clear clientId
                            const selectedClientId = form.getValues("clientId")
                            if (selectedClientId) {
                              const selectedClient = clients.find((c) => c.id === selectedClientId)
                              if (selectedClient && selectedClient.name !== e.target.value) {
                                form.setValue("clientId", null)
                              }
                            }
                          }}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="clientEmail"
                    render={({ field }: { field: any }) => (
                      <FormItem className="space-y-0">
                        <label className="block text-sm font-medium text-foreground mb-1">Client Email <span className="text-gray-400 text-xs">(Optional)</span></label>
                        <FormControl>
                          <Input
                            type="email"
                            placeholder="contact@abccorp.com"
                            {...field}
                            disabled={!!form.watch("clientId")}
                            onChange={(e: React.ChangeEvent<HTMLInputElement>) => field.onChange(e.target.value)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="clientPhone"
                    render={({ field }: { field: any }) => (
                      <FormItem className="space-y-0">
                        <FormControl>
                          <PhoneInput
                            label="Client Phone"
                            required={true}
                            value={field.value || ""}
                            onChange={field.onChange}
                            placeholder="Enter client phone"
                            showFlags={true}
                            defaultCountry={defaultPhoneCountry}
                            autoDetectCountry={true}
                            showSuccessMessage={false}
                            error={form.formState.errors.clientPhone?.message as string | undefined}
                            disabled={!!form.watch("clientId")}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>

                <Separator />


              </CardContent>


              <CardHeader>
                <CardTitle>Assignment</CardTitle>
                <CardDescription>Team assignment</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="projectManagerId"
                  render={({ field }: { field: any }) => (
                    <FormItem>
                      <FormLabel>Project Manager</FormLabel>
                      <Select
                        value={field.value || "none"}
                        onValueChange={(val) => {
                          if (val === "__add_manager__") {
                            setIsAddManagerOpen(true)
                            return
                          }
                          field.onChange(val === "none" ? "" : val)
                        }}
                      >
                        <FormControl>
                          <SelectTrigger className="bg-background border-border text-foreground">
                            <SelectValue placeholder="No manager assigned" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="bg-card border-border">
                          <SelectItem value="__add_manager__" className="text-primary font-medium border-b mb-1 pb-2 hover:bg-accent">
                            + Add new manager
                          </SelectItem>
                          <SelectItem value="none" className="text-foreground hover:bg-accent">No manager assigned</SelectItem>
                          {availableManagers.map((manager: TeamMember) => (
                            <SelectItem key={manager.id} value={manager.id} className="text-foreground hover:bg-accent">
                              {manager.firstName} {manager.lastName} - {manager.role}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>

              <CardHeader>
                <CardTitle>Additional Options</CardTitle>
                <CardDescription>Special requirements and notes</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <FormField
                    control={form.control}
                    name="requiresPermit"
                    render={({ field }: { field: any }) => (
                      <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                        <FormControl>
                          <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                        </FormControl>
                        <div className="space-y-1 leading-none">
                          <FormLabel>Requires building permits</FormLabel>
                        </div>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="hasExistingSystem"
                    render={({ field }: { field: any }) => (
                      <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                        <FormControl>
                          <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                        </FormControl>
                        <div className="space-y-1 leading-none">
                          <FormLabel>Has existing HVAC system</FormLabel>
                        </div>
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }: { field: any }) => (
                    <FormItem>
                      <FormLabel>Additional Notes</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Any special requirements, access restrictions, or important notes..."
                          rows={3}
                          {...field}
                          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => field.onChange(e.target.value)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>
          </div>



          {/* Form Actions */}
          <div className="flex justify-end gap-4">
            <Button
              variant="outline"
              type="button"
              onClick={() => router.push("/projects")}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Project
                </>
              )}
            </Button>
          </div>
        </form>
      </Form >
      <AddClientDialog
        open={isAddClientOpen}
        onOpenChange={(open) => {
          setIsAddClientOpen(open)
          if (!open) { setSelectKey(k => k + 1) }
        }}
        onSuccess={(client) => {
          setClients((prev) => [{ id: client.id, name: client.name, email: client.email, phone: client.phone }, ...prev])
          form.setValue("clientId", client.id, { shouldValidate: true })
          form.setValue("clientName", client.name, { shouldValidate: true })
          form.setValue("clientEmail", client.email || "", { shouldValidate: true })
          form.setValue("clientPhone", client.phone || "", { shouldValidate: true })
          // Clear validation errors for client fields when client is added
          form.clearErrors("clientName")
          form.clearErrors("clientEmail")
        }}
      />
      <AddUserModal
        open={isAddManagerOpen}
        onClose={() => setIsAddManagerOpen(false)}
        title="Add New Manager"
        defaultRole="manager"
        lockRole={true}
        onUserCreated={async (user) => {
          await loadManagers()
          form.setValue("projectManagerId", user.id, { shouldValidate: true })
        }}
      />
      {/* Upgrade Modal */}
      <UpgradeModal
        isOpen={showUpgradeModalState}
        onClose={() => setShowUpgradeModalState(false)}
        featureName="Projects"
        currentCount={getCurrentCount(FeatureModule.PROJECTS)}
        limit={getLimit(FeatureModule.PROJECTS)}
        onUpgrade={() => {
          setShowUpgradeModalState(false)
          showUpgradeModal('Projects')
        }}
      />
    </div >
  )
}

