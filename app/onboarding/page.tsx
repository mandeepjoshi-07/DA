"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Alert, AlertDescription } from "@/components/ui/alert"
import PhoneInput from "@/components/common/PhoneInput"
import { AlertCircle, ArrowRight, AlertTriangle, LogOut } from "lucide-react"
import { toast } from "sonner"
import { useAuth } from "@/contexts/AuthContext"
import { useCurrentPlan } from "@/hooks/use-current-plan"
import api from "@/lib/axios"
import { z } from "zod"
import { UNIT_SYSTEMS, UnitSystem, CURRENCIES } from "@/lib/constants/preferences"

const onboardingSchema = z.object({
  companyName: z.string().trim().min(1, "Company Name is required"),
  address: z.string().trim().min(1, "Address is required"),
  city: z.string().trim().min(1, "City is required"),
  state: z.string().trim().min(1, "State is required"),
  zipCode: z.string().trim().min(1, "ZIP Code is required"),
  phone: z.string().trim().refine((val) => {
    // Check if phone number has more than just country code (e.g., "+1" should be invalid)
    return val.length > 3 && /^\+\d+/.test(val)
  }, "Phone number is required"),
  website: z.string().trim().refine((val) => {
    // Allow empty string (optional field)
    if (!val || val === "") return true

    // Allow full URLs with protocol (https://www.domain.com)
    if (z.string().url().safeParse(val).success) return true

    // Allow URLs without protocol (www.domain.com)
    const domainPattern = /^www\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/
    if (domainPattern.test(val)) return true

    return false
  }, "Please enter a valid website URL (e.g., https://www.domain.com or www.domain.com)"),
  // Required system preferences (no auto-detect)
  language: z.string().trim().min(1, "Language is required"),
  currency: z.string().trim().min(1, "Currency is required"),
  timezone: z.string().trim().min(1, "Timezone is required"),
  dateFormat: z.string().trim().min(1, "Date format is required"),
  unitSystem: z.nativeEnum(UnitSystem),
})

export default function OnboardingPage() {
  const router = useRouter()
  const { user, refreshUser, loading: authLoading, logout, logoutLoading }: any = useAuth()
  const { plan: currentPlan, loading: currentPlanLoading }: any = useCurrentPlan()
  const [isLoading, setIsLoading] = useState(false)
  const [isCheckingOnboarding, setIsCheckingOnboarding] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [validationErrors, setValidationErrors] = useState<z.ZodError | null>(null)
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false)
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [logoPreview, setLogoPreview] = useState<string | null>(null)

  const [formData, setFormData] = useState({
    companyName: "",
    address: "",
    city: "",
    state: "",
    zipCode: "",
    phone: "",
    website: "",
    language: "en",
    currency: "",
    timezone: "UTC",
    dateFormat: "MM/DD/YYYY",
    unitSystem: UnitSystem.IMPERIAL,
  })

  // When current plan is loaded, use plan currency as default (but allow user to change)
  useEffect(() => {
    if (currentPlan?.currency && !formData.currency) {
      setFormData(prev => ({ ...prev, currency: currentPlan.currency }))
    } else if (!currentPlanLoading && !formData.currency) {
      // Fallback to USD if no plan currency available
      setFormData(prev => ({ ...prev, currency: "USD" }))
    }
  }, [currentPlan?.currency, currentPlanLoading])

  // Auto-detect and set user's timezone on initial load (before API calls)
  useEffect(() => {
    if (typeof window === 'undefined') return

    try {
      const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone
      // Get available timezones
      const availableTimezones = typeof Intl !== 'undefined' && (Intl as any).supportedValuesOf
        ? (Intl as any).supportedValuesOf('timeZone')
        : ["UTC", "America/New_York", "America/Los_Angeles", "Europe/London", "Europe/Berlin", "Asia/Kolkata", "Asia/Dubai", "Asia/Tokyo", "Australia/Sydney"]

      // Check if user's timezone is in the available list and set it
      if (availableTimezones.includes(userTimezone)) {
        setFormData(prev => {
          // Only update if still UTC (not set by existing company data from API)
          if (prev.timezone === "UTC") {
            return { ...prev, timezone: userTimezone }
          }
          return prev
        })
      }
    } catch (error) {
      console.error("Error detecting timezone:", error)
      // Keep default UTC if detection fails
    }
  }, []) // Run once on mount, before any API calls

  const saveUserToStorage = (userData: any) => {
    try {
      localStorage.setItem('user', JSON.stringify(userData))
    } catch (error) {
      console.error("Failed to save user data to localStorage:", error)
    }
  }

  // Check onboarding status via API
  const checkOnboardingStatus = async () => {
    try {
      const response = await api.get("/api/auth/me")
      const data = response.data

      if (data.success && data.data) {
        const { user, company, plan } = data.data
        const userData = { ...user, company, plan }
        saveUserToStorage(userData)
      }

      if (data.success && data.data?.company?.onboardingCompleted) {
        // User is already onboarded, redirect to dashboard
        router.push("/dashboard")
        return
      }

      // User is not onboarded, continue with onboarding
      setIsCheckingOnboarding(false)

      // Pre-fill with existing company data if available
      if (data.data?.company) {
        setFormData(prev => ({
          ...prev,
          companyName: data.data.company.name || "",
          address: data.data.company.address || "",
          city: data.data.company.city || "",
          state: data.data.company.state || "",
          zipCode: data.data.company.zipCode || "",
          phone: data.data.company.phone || data.data.user?.phone || "",
          website: data.data.company.website || "",
          language: data.data.company.language || prev.language,
          currency: data.data.company.currency || prev.currency,
          timezone: data.data.company.timezone || prev.timezone,
          dateFormat: data.data.company.dateFormat || prev.dateFormat,
          unitSystem: (data.data.company.unitSystem as UnitSystem) || prev.unitSystem,
        }))
      }
    } catch (error) {
      console.error("Error checking onboarding status:", error)
      setIsCheckingOnboarding(false)
      // Don't show error for API failure, just continue with onboarding
      // The user can still complete onboarding even if the check fails
    }
  }

  // Redirect if user is not authenticated or already onboarded
  useEffect(() => {
    if (!user && !authLoading) {
      router.push("/auth/login")
      return
    }

    // Check onboarding status via API
    checkOnboardingStatus()
  }, [user, router])

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    // Clear only the specific field error when user starts typing
    if (validationErrors) {
      const filteredIssues = validationErrors.issues.filter(
        (issue) => issue.path.join(".") !== field
      )
      if (filteredIssues.length === 0) {
        setValidationErrors(null)
      } else {
        // Create a new ZodError with filtered issues
        const newError = new z.ZodError(filteredIssues)
        setValidationErrors(newError)
      }
    }
    // Clear general error only if it exists
    if (error) setError(null)
  }


  const handleLogoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        setError("Please select a valid image file")
        return
      }

      // Validate file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        setError("Logo file size must be less than 5MB")
        return
      }

      setLogoFile(file)

      // Create preview
      const reader = new FileReader()
      reader.onload = (e) => {
        setLogoPreview(e.target?.result as string)
      }
      reader.readAsDataURL(file)

      // Upload logo immediately to get the URL
      try {
        const formData = new FormData()
        formData.append("logo", file)

        const response = await api.post("/api/company/upload-logo", formData, {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        })

        if (response.data.success) {
          // Store the uploaded logo URL for form submission
          setLogoPreview(response.data.logoUrl)
        } else {
          setError("Failed to upload logo")
        }
      } catch (error) {
        console.error("Logo upload error:", error)
        setError("Failed to upload logo")
      }
    }
  }

  const getFieldError = (fieldPath: string) => {
    if (!validationErrors || !hasAttemptedSubmit) return undefined
    return validationErrors.issues.find((issue) => issue.path.join(".") === fieldPath)?.message
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setHasAttemptedSubmit(true)
    setError(null)
    setValidationErrors(null)

    // Validate form data using Zod
    try {
      onboardingSchema.parse(formData)
    } catch (error) {
      if (error instanceof z.ZodError) {
        setValidationErrors(error)
        // Focus on the first invalid field
        const firstError = error.issues[0]
        const fieldId = firstError.path[0] as string
        const fieldElement = document.getElementById(fieldId)
        if (fieldElement) {
          fieldElement.focus()
        }
        return
      }
    }

    setIsLoading(true)

    try {
      // Create FormData for file upload with trimmed values
      const formDataToSend = new FormData()
      formDataToSend.append("companyName", formData.companyName.trim())
      formDataToSend.append("address", formData.address.trim())
      formDataToSend.append("city", formData.city.trim())
      formDataToSend.append("state", formData.state.trim())
      formDataToSend.append("zipCode", formData.zipCode.trim())
      formDataToSend.append("phone", formData.phone.trim())
      formDataToSend.append("website", formData.website?.trim() || "")
      // Required preferences (always send)
      formDataToSend.append("language", formData.language)
      formDataToSend.append("currency", formData.currency)
      formDataToSend.append("timezone", formData.timezone)
      formDataToSend.append("dateFormat", formData.dateFormat)
      formDataToSend.append("unitSystem", formData.unitSystem)

      // Logo is already uploaded via separate API, no need to send file again

      const response = await api.post("/api/onboarding", formDataToSend, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      })

      const data = response.data

      if (data.success) {
        await refreshUser()
        // Redirect to dashboard
        router.push("/dashboard")
      } else {
        throw new Error(data.error || "Failed to save company details")
      }
    } catch (error: any) {
      console.error("Onboarding error:", error)
      let errorMessage = "Failed to save company details. Please try again."

      if (error.response?.data?.error) {
        errorMessage = error.response.data.error
      } else if (error.message) {
        errorMessage = error.message
      }

      setError(errorMessage)
      toast.error(errorMessage)
    } finally {
      setIsLoading(false)
    }
  }


  return (
    <div className="min-h-screen bg-gray-50">
      <div className="flex justify-end p-4">
        <Button
          variant="ghost"
          size="sm"
          onClick={logout}
          disabled={logoutLoading}
          className="text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white dark:hover:bg-gray-700"
        >
          <LogOut className="h-4 w-4 mr-2" />
          {logoutLoading ? "Logging out..." : "Logout"}
        </Button>
      </div>
      <div className="flex items-center justify-center pb-12 px-4">
        <div className="max-w-2xl w-full">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="flex items-center justify-center gap-2 mb-4">
              <img src="/logo.png" alt="Duct Architect Logo" className="h-8 w-auto" />
            </div>
            <h1 className="text-3xl font-bold text-gray-900">Set up your company</h1>
            <p className="text-gray-600 mt-2">Complete your company profile to get started with Duct Architect</p>
          </div>

          {/* Error Message */}
          {error && (
            <Alert variant="destructive" className="mb-6">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Company Information</CardTitle>
              <CardDescription>
                Please provide your company details to complete the setup
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Company Name */}
                <div className="space-y-2">
                  <Label htmlFor="companyName">
                    Company Name <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="companyName"
                    value={formData.companyName}
                    onChange={(e) => handleInputChange("companyName", e.target.value)}
                    placeholder="Enter your company name"
                    disabled={isLoading}
                  />
                  {getFieldError("companyName") && (
                    <p className="text-sm text-red-600">{getFieldError("companyName")}</p>
                  )}
                </div>

                {/* Address */}
                <div className="space-y-2">
                  <Label htmlFor="address">
                    Street Address <span className="text-red-500">*</span>
                  </Label>
                  <Textarea
                    id="address"
                    value={formData.address}
                    onChange={(e) => handleInputChange("address", e.target.value)}
                    placeholder="Enter your business address"
                    disabled={isLoading}
                    rows={3}
                  />
                  {getFieldError("address") && (
                    <p className="text-sm text-red-600">{getFieldError("address")}</p>
                  )}
                </div>

                {/* City, State, ZIP */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="city">
                      City <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="city"
                      value={formData.city}
                      onChange={(e) => handleInputChange("city", e.target.value)}
                      placeholder="City"
                      disabled={isLoading}
                    />
                    {getFieldError("city") && (
                      <p className="text-sm text-red-600">{getFieldError("city")}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="state">
                      State <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="state"
                      value={formData.state}
                      onChange={(e) => handleInputChange("state", e.target.value)}
                      placeholder="State"
                      disabled={isLoading}
                    />
                    {getFieldError("state") && (
                      <p className="text-sm text-red-600">{getFieldError("state")}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="zipCode">
                      ZIP Code <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="zipCode"
                      value={formData.zipCode}
                      onChange={(e) => handleInputChange("zipCode", e.target.value)}
                      placeholder="ZIP Code"
                      disabled={isLoading}
                    />
                    {getFieldError("zipCode") && (
                      <p className="text-sm text-red-600">{getFieldError("zipCode")}</p>
                    )}
                  </div>
                </div>

                {/* Phone Number */}
                <div className="space-y-2">
                  <PhoneInput
                    label="Phone Number"
                    value={formData.phone}
                    onChange={(value) => handleInputChange("phone", value)}
                    placeholder="Enter phone number"
                    disabled={isLoading}
                    required={true}
                    error={getFieldError("phone")}
                    showFlags={true}
                    autoDetectCountry={true}
                    showSuccessMessage={true}
                  />
                </div>

                {/* Website */}
                <div className="space-y-2">
                  <Label htmlFor="website">Website</Label>
                  <Input
                    id="website"
                    type="text"
                    value={formData.website}
                    onChange={(e) => handleInputChange("website", e.target.value)}
                    placeholder="https://www.yourcompany.com or www.yourcompany.com"
                    disabled={isLoading}
                  />
                  {getFieldError("website") && (
                    <p className="text-sm text-red-600">{getFieldError("website")}</p>
                  )}
                </div>

                {/* System Preferences */}
                <div className="space-y-4">
                  <div>
                    <h3 className="text-lg font-semibold">System Preferences</h3>
                    <p className="text-sm text-gray-500">You can override the auto-detected defaults.</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="language">Language</Label>
                      <select
                        id="language"
                        className="w-full border rounded-md px-3 py-2 text-sm"
                        value={formData.language}
                        onChange={(e) => handleInputChange("language", e.target.value)}
                        disabled={isLoading}
                        required
                      >
                        <option value="en">English</option>
                      </select>
                      {getFieldError("language") && (
                        <p className="text-sm text-red-600">{getFieldError("language")}</p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="currency">Currency <span className="text-red-500">*</span></Label>
                      <select
                        id="currency"
                        className="w-full border rounded-md px-3 py-2 text-sm"
                        value={formData.currency}
                        onChange={(e) => handleInputChange("currency", e.target.value)}
                        disabled={isLoading}
                      >
                        <option value="">Select currency</option>
                        {CURRENCIES.map((currency) => (
                          <option key={currency.value} value={currency.value}>
                            {currency.label} ({currency.symbol})
                          </option>
                        ))}
                      </select>
                      {getFieldError("currency") && (
                        <p className="text-sm text-red-600">{getFieldError("currency")}</p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="timezone">Timezone</Label>
                      <select
                        id="timezone"
                        className="w-full border rounded-md px-3 py-2 text-sm"
                        value={formData.timezone}
                        onChange={(e) => handleInputChange("timezone", e.target.value)}
                        disabled={isLoading}
                        required
                      >
                        {(typeof Intl !== 'undefined' && (Intl as any).supportedValuesOf ?
                          (Intl as any).supportedValuesOf('timeZone') :
                          ["UTC", "America/New_York", "America/Los_Angeles", "Europe/London", "Europe/Berlin", "Asia/Kolkata", "Asia/Dubai", "Asia/Tokyo", "Australia/Sydney"]
                        ).map((tz: string) => (
                          <option key={tz} value={tz}>{tz}</option>
                        ))}
                      </select>
                      {getFieldError("timezone") && (
                        <p className="text-sm text-red-600">{getFieldError("timezone")}</p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="dateFormat">Date Format</Label>
                      <select
                        id="dateFormat"
                        className="w-full border rounded-md px-3 py-2 text-sm"
                        value={formData.dateFormat}
                        onChange={(e) => handleInputChange("dateFormat", e.target.value)}
                        disabled={isLoading}
                        required
                      >
                        {["MM/DD/YYYY", "DD/MM/YYYY", "YYYY-MM-DD", "DD.MM.YYYY", "YYYY/MM/DD"].map((df) => (
                          <option key={df} value={df}>{df}</option>
                        ))}
                      </select>
                      {getFieldError("dateFormat") && (
                        <p className="text-sm text-red-600">{getFieldError("dateFormat")}</p>
                      )}
                    </div>

                    <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="unitSystem">Unit System</Label>
                      <Alert className="mb-3 w-full border-amber-300 bg-amber-50 text-amber-800 [&>svg]:text-amber-600">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertDescription className="text-sm">
                          <span className="font-semibold">Important:</span> Once you select a unit system, it cannot be changed later. Please choose carefully based on your project requirements.
                        </AlertDescription>
                      </Alert>
                      <select
                        id="unitSystem"
                        className="form-control flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                        value={formData.unitSystem}
                        onChange={(e) => handleInputChange("unitSystem", e.target.value as UnitSystem)}
                        disabled={isLoading}
                        required
                      >
                        <option value="" disabled>Select unit system</option>
                        {UNIT_SYSTEMS.map((u) => (
                          <option key={u.value} value={u.value}>{u.label}</option>
                        ))}
                      </select>
                      {getFieldError("unitSystem") && (
                        <p className="text-sm text-red-600">{getFieldError("unitSystem")}</p>
                      )}
                    </div>
                  </div>
                </div>


                {/* Logo Upload */}
                <div className="space-y-3">
                  <Label htmlFor="logo">Company Logo</Label>

                  {/* Upload Area */}
                  <div className="relative">
                    <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-gray-400 transition-colors">
                      {logoPreview ? (
                        <div className="space-y-4">
                          <div className="w-24 h-24 mx-auto border-2 border-gray-200 rounded-lg overflow-hidden bg-white flex items-center justify-center">
                            <img
                              src={logoPreview}
                              alt="Logo preview"
                              className="w-full h-full object-contain"
                            />
                          </div>
                          <div className="space-y-2">
                            <p className="text-sm font-medium text-gray-900">Logo uploaded successfully</p>
                            <p className="text-xs text-gray-500">Click to change or drag a new file</p>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          <div className="w-16 h-16 mx-auto bg-gray-100 rounded-lg flex items-center justify-center">
                            <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                          </div>
                          <div className="space-y-2">
                            <p className="text-sm font-medium text-gray-900">Upload your company logo</p>
                            <p className="text-xs text-gray-500">Drag and drop or click to browse</p>
                          </div>
                        </div>
                      )}

                      <Input
                        id="logo"
                        type="file"
                        accept="image/*"
                        onChange={handleLogoChange}
                        disabled={isLoading}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      />
                    </div>
                  </div>

                  <p className="text-xs text-gray-500 text-center">
                    Max 5MB • JPG, PNG, or SVG formats
                  </p>
                </div>

                <Button type="submit" className="w-full" size="lg" disabled={isLoading}>
                  {isLoading ? (
                    "Saving Details..."
                  ) : (
                    <>
                      Complete Setup
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
