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
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import PhoneInput from "@/components/common/PhoneInput"
import { Badge } from "@/components/ui/badge"
import { Save, Building2, CreditCard, Upload, Image, X, Loader2, ExternalLink, RefreshCw, LayoutDashboard, Sun, Moon, Palette, Pencil, Trash2, Plus } from "lucide-react"
import { useTheme } from "next-themes"
import api from "@/lib/axios"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { useCurrentPlan } from "@/hooks/use-current-plan"
import { TIMEZONES, DATE_FORMATS, CURRENCIES, LANGUAGES, UNIT_SYSTEMS, UnitSystem } from "@/lib/constants/preferences"
import { TAX_COUNTRIES, TAX_TYPES, getStatesForCountry, countryRequiresState } from "@/lib/constants/tax"
import { companySettingsSchema, systemPreferencesSchema, taxConfigSchema, type CompanySettings, type SystemPreferences, type TaxConfig } from "@/lib/validations/settings.validation"
import { toast } from "sonner"
import { useAuth } from "@/contexts/AuthContext"
import { useNavPreferences } from "@/contexts/NavPreferencesContext"
import { ConfirmDialog } from "@/components/common/ConfirmDialog"

export default function SettingsPage() {
  const router = useRouter()
  const { user } = useAuth()
  const { preferences, updatePreferences, formatDate, formatCurrency, formatUnit, isLoading } = usePreferences()
  const { plan: currentPlan, billingCycle, status: planStatus, loading: planLoading, subscription: currentSubscription } = useCurrentPlan() as any;

  // Sidebar visibility state — from shared context
  const { hiddenNavItems, setHiddenNavItems, saveNavPreferences, loading: navLoading } = useNavPreferences()
  
  // Debug logging to understand the status
  React.useEffect(() => {
    if (!planLoading && currentSubscription) {
      console.log('Settings page - Plan Status Debug:', {
        planStatus,
        nextBilling: currentSubscription?.nextBilling,
        currentDate: new Date().toISOString(),
        isExpired: currentSubscription?.nextBilling ? new Date() > new Date(currentSubscription.nextBilling) : false
      })
    }
  }, [planStatus, planLoading, currentSubscription])
  const [isSaving, setIsSaving] = useState(false)
  const [isLoadingCompany, setIsLoadingCompany] = useState(true)
  const [isLoadingTaxConfig, setIsLoadingTaxConfig] = useState(true)
  const [logoImgError, setLogoImgError] = useState(false)

  // Tax Slabs state
  type TaxSlabItem = { id: string; taxType: string; label: string; rate: number; isDefault: boolean }
  const [taxSlabs, setTaxSlabs] = useState<TaxSlabItem[]>([])
  const [taxSlabsLoading, setTaxSlabsLoading] = useState(false)
  const [slabLabel, setSlabLabel] = useState("")
  const [slabRate, setSlabRate] = useState("")
  const [slabEditingId, setSlabEditingId] = useState<string | null>(null)
  const [slabFormOpen, setSlabFormOpen] = useState(false)
  const [slabSubmitting, setSlabSubmitting] = useState(false)
  const [slabDeleteTarget, setSlabDeleteTarget] = useState<TaxSlabItem | null>(null)
  const [slabDeleting, setSlabDeleting] = useState(false)
  const [slabErrors, setSlabErrors] = useState<{ label?: string; rate?: string }>({})


  // Work Stages Configuration moved to /system-settings — state, fetch,
  // handlers, and JSX no longer live on this page.

  // HVAC default factors moved to /system-settings — state and POST payload
  // for them are no longer kept on this page.

  // Company form
  const companyForm = useForm<CompanySettings>({
    resolver: zodResolver(companySettingsSchema),
    mode: "onChange", // Validate on change for better UX
    defaultValues: {
      companyName: "",
      email: "",
      phone: "",
      address: "",
      city: "",
      state: "",
      zipCode: "",
      website: "",
      logo: "",
    }
  })

  // Tax configuration form
  const taxConfigForm = useForm<TaxConfig>({
    resolver: zodResolver(taxConfigSchema) as any,
    mode: "onChange",
    defaultValues: {
      taxCountry: "",
      taxState: "",
      isVatRegistered: false,
      taxRegistrationNumber: "",
      taxRateDefault: undefined,
      taxType: "",
      taxCurrency: "",
      invoiceNote: "",
      quotationTerms: "",
    }
  })

  const currentTaxType = taxConfigForm.watch("taxType")

  useEffect(() => {
    setSlabEditingId(null)
    setSlabFormOpen(false)
    setSlabLabel("")
    setSlabRate("")
    setSlabErrors({})
    if (!currentTaxType) { setTaxSlabs([]); return }
    setTaxSlabsLoading(true)
    api.get(`/api/tax-slabs?taxType=${encodeURIComponent(currentTaxType)}`, { suppressErrorToast: true })
      .then(res => setTaxSlabs(res.data?.data || []))
      .catch(() => {})
      .finally(() => setTaxSlabsLoading(false))
  }, [currentTaxType])

  const resetSlabForm = () => {
    setSlabEditingId(null)
    setSlabFormOpen(false)
    setSlabLabel("")
    setSlabRate("")
    setSlabErrors({})
  }

  const startSlabEdit = (slab: TaxSlabItem) => {
    setSlabEditingId(slab.id)
    setSlabFormOpen(true)
    setSlabLabel(slab.label)
    setSlabRate(String(slab.rate))
    setSlabErrors({})
  }

  const validateSlab = () => {
    const errs: { label?: string; rate?: string } = {}
    if (!slabLabel.trim()) errs.label = "Label is required"
    const r = parseFloat(slabRate)
    if (slabRate === "" || isNaN(r) || r < 0 || r > 100) errs.rate = "Enter a valid rate (0–100)"
    setSlabErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSlabSubmit = async () => {
    if (!validateSlab() || !currentTaxType) return
    setSlabSubmitting(true)
    try {
      if (slabEditingId) {
        const res = await api.post(`/api/tax-slabs/${slabEditingId}`, { label: slabLabel.trim(), rate: parseFloat(slabRate) })
        setTaxSlabs(prev => prev.map(s => s.id === slabEditingId ? res.data.data : s))
        toast.success("Tax slab updated")
      } else {
        const res = await api.post("/api/tax-slabs", { taxType: currentTaxType, label: slabLabel.trim(), rate: parseFloat(slabRate) })
        setTaxSlabs(prev => [...prev, res.data.data])
        toast.success("Tax slab added")
      }
      resetSlabForm()
    } catch { } finally { setSlabSubmitting(false) }
  }

  const handleSlabDelete = async () => {
    if (!slabDeleteTarget) return
    setSlabDeleting(true)
    try {
      await api.delete(`/api/tax-slabs/${slabDeleteTarget.id}`)
      setTaxSlabs(prev => prev.filter(s => s.id !== slabDeleteTarget.id))
      if (slabEditingId === slabDeleteTarget.id) resetSlabForm()
      toast.success("Tax slab deleted")
    } catch { } finally { setSlabDeleting(false); setSlabDeleteTarget(null) }
  }

  // Preferences form
  const preferencesForm = useForm<SystemPreferences>({
    resolver: zodResolver(systemPreferencesSchema),
    mode: "onChange", // Validate on change for better UX
    defaultValues: {
      timezone: "",
      dateFormat: "",
      currency: "",
      language: "",
      unitSystem: UnitSystem.IMPERIAL,
    }
  })


  
  const logoUrl = companyForm.watch("logo")
  React.useEffect(() => {
    setLogoImgError(false)
  }, [logoUrl])

  const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      try {
        // Validate file type
        if (!file.type.startsWith('image/')) {
          toast.error('Please select an image file')
          return
        }

        // Validate file size (max 2MB)
        if (file.size > 2 * 1024 * 1024) {
          toast.error('File size must be less than 2MB')
          return
        }

        // Create FormData for file upload
        const formData = new FormData()
        formData.append('logo', file)

        // Upload file to server
        const response = await fetch('/api/company/upload-logo', {
          method: 'POST',
          body: formData,
        })

        const data = await response.json()

        if (data.success) {
          companyForm.setValue("logo", data.logoUrl)
          setLogoImgError(false)
          toast.success('Logo uploaded successfully')
        } else {
          console.error("Logo upload failed:", data.error)
          throw new Error(data.error || 'Failed to upload logo')
        }
      } catch (error) {
        console.error('Logo upload error:', error)
        toast.error('Failed to upload logo. Please try again.')
      }
    }
  }

  const handleRemoveLogo = () => {
    companyForm.setValue("logo", "")
  }

  // Fetch company data on component mount
  useEffect(() => {
    const fetchCompanyData = async () => {
      try {
        setIsLoadingCompany(true)
        const response = await fetch('/api/company')
        const data = await response.json()

        if (data.success && data.company) {
          console.log("Company data loaded:", data.company)
          console.log("Logo URL from API:", data.company.logoUrl)
          companyForm.reset({
            companyName: data.company.name || "",
            email: data.company.email || "",
            phone: data.company.phone || "",
            address: data.company.address || "",
            city: data.company.city || "",
            state: data.company.state || "",
            zipCode: data.company.zipCode || "",
            website: data.company.website || "",
            logo: data.company.logoUrl || "",
          })
          console.log("Form reset with logo:", data.company.logoUrl || "")
          // HVAC factor defaults are loaded by /system-settings now.
        } else {
          toast.error("Failed to load company data")
        }
      } catch (error) {
        console.error('Failed to fetch company data:', error)
        toast.error("Failed to load company data")
      } finally {
        setIsLoadingCompany(false)
      }
    }

    fetchCompanyData()
  }, [])

  // Work-stage fetch + handlers moved to /system-settings.

  // Fetch tax configuration data on component mount
  useEffect(() => {
    const fetchTaxConfigData = async () => {
      try {
        setIsLoadingTaxConfig(true)
        const response = await fetch('/api/company/tax-config')
        const data = await response.json()

        // Get system preference currency as default
        const systemCurrency = currentPlan?.currency || preferences?.currency || "USD"

        if (data.success && data.data) {
          console.log("Tax config data loaded:", data.data)
          taxConfigForm.reset({
            taxCountry: data.data.taxCountry || "",
            taxState: data.data.taxState || "",
            isVatRegistered: data.data.isVatRegistered || false,
            taxRegistrationNumber: data.data.taxRegistrationNumber || "",
            taxRateDefault: data.data.taxRateDefault || undefined,
            taxType: data.data.taxType || "",
            taxCurrency: data.data.taxCurrency || systemCurrency,
            invoiceNote: data.data.invoiceNote || "",
            quotationTerms: data.data.quotationTerms || "",
          })
        } else {
          console.log("No tax configuration found, using defaults")
          // Set tax currency to system preference currency
          taxConfigForm.setValue("taxCurrency", systemCurrency)
        }
      } catch (error) {
        console.error('Failed to fetch tax configuration:', error)
        // Don't show error toast for tax config as it's optional
        // Set tax currency to system preference currency even on error
        const systemCurrency = currentPlan?.currency || preferences?.currency || "USD"
        taxConfigForm.setValue("taxCurrency", systemCurrency)
      } finally {
        setIsLoadingTaxConfig(false)
      }
    }

    fetchTaxConfigData()
  }, [preferences?.currency, currentPlan?.currency])

  // Populate preferences form when preferences are loaded
  useEffect(() => {
    if (!isLoading) {
      // Use current company currency, with plan currency as fallback suggestion
      const systemCurrency = (preferences?.currency || currentPlan?.currency || "USD") as any
      preferencesForm.reset({
        timezone: preferences?.timezone || "UTC",
        dateFormat: preferences?.dateFormat || "MM/DD/YYYY",
        currency: systemCurrency,
        language: (preferences?.language || "en") as any,
        unitSystem: (preferences?.unitSystem || UnitSystem.IMPERIAL) as any,
      })
      // Also update tax currency to match system preference currency
      taxConfigForm.setValue("taxCurrency", systemCurrency)
    }
  }, [preferences, isLoading, preferencesForm, currentPlan?.currency, taxConfigForm])

  // Watch System Preferences currency and sync to Tax Currency
  const systemCurrency = preferencesForm.watch("currency")
  useEffect(() => {
    if (systemCurrency) {
      taxConfigForm.setValue("taxCurrency", systemCurrency)
    }
  }, [systemCurrency, taxConfigForm])


  const handleSave = async () => {
    // Use React Hook Form's built-in validation
    const companyValid = await companyForm.trigger()
    const preferencesValid = await preferencesForm.trigger()
    const taxConfigValid = await taxConfigForm.trigger()

    if (!companyValid || !preferencesValid || !taxConfigValid) {
      toast.error("Please fix the validation errors before saving")
      return
    }

    setIsSaving(true)
    try {
      const companyData = companyForm.getValues()
      const preferencesData = preferencesForm.getValues()
      const taxConfigData = taxConfigForm.getValues()

      // Save company settings
      const companyResponse = await fetch('/api/company/update', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: companyData.companyName,
          email: companyData.email,
          phone: companyData.phone,
          address: companyData.address,
          city: companyData.city,
          state: companyData.state,
          zipCode: companyData.zipCode,
          website: companyData.website,
          logoUrl: companyData.logo,
          // HVAC factors are owned by /system-settings — not sent here so they
          // don't get overwritten by stale form state.
        }),
      })

      const companyResponseData = await companyResponse.json()

      if (!companyResponseData.success) {
        throw new Error(companyResponseData.error || 'Failed to save company settings')
      }

      // Sidebar visibility + system preferences are owned by the Appearance
      // page (/appearance) — saving them here would overwrite the user's
      // choices with this page's stale form state. Only sync tax currency
      // from the latest loaded preferences.
      taxConfigData.taxCurrency = preferences.currency || preferencesData.currency

      // Save tax configuration
      try {
        const taxConfigResponse = await fetch('/api/company/tax-config', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(taxConfigData),
        })

        const taxConfigResponseData = await taxConfigResponse.json()

        if (!taxConfigResponseData.success) {
          console.error('Failed to save tax configuration:', taxConfigResponseData.error)
          toast.error("Company settings saved, but tax configuration failed to save")
          return
        }
      } catch (taxConfigError) {
        console.error('Failed to save tax configuration:', taxConfigError)
        toast.error("Company settings and preferences saved, but tax configuration failed to save")
        return
      }

      toast.success("All settings saved successfully!")
    } catch (error) {
      console.error('Failed to save settings:', error)
      toast.error("Failed to save settings. Please try again.")
    } finally {
      setIsSaving(false)
    }
  }

  const isAdminRole = ["admin", "super_admin", "owner"].includes(user?.role || "")
  const userPerms: string[] = Array.isArray(user?.permissions) ? user.permissions.map((p: any) => String(p).toUpperCase()) : []
  const hasNav = (permKey: string) => isAdminRole || userPerms.includes(permKey.toUpperCase())
  const hasNavAny = (permKeys: string[]) => isAdminRole || permKeys.some(k => userPerms.includes(k.toUpperCase()))

  const ALL_NAV_ITEMS = [
    { key: "dashboard",    label: "Dashboard",             show: hasNav("DASHBOARD") },
    { key: "projects",     label: "Projects",              show: hasNavAny(["PROJECTS", "WORKER_TRACKING"]) },
    { key: "crm",          label: "CRM",                   show: hasNav("ENQUIRIES") },
    { key: "catalog",      label: "Catalog & Procurement", show: hasNavAny(["INVENTORY", "SUPPLIERS", "PURCHASE_ORDERS", "RECEIVING"]) },
    { key: "financial",    label: "Financial",             show: hasNav("FINANCIAL") },
    { key: "operations",   label: "Operations",            show: hasNav("OPERATIONS") },
    { key: "management",   label: "Management",            show: hasNav("MANAGEMENT") },
    { key: "hrms",         label: "HRMS",                  show: hasNav("HRMS") },
    { key: "workers",      label: "Workers",               show: hasNav("MOBILE_APP") },
    { key: "ai-assistant", label: "AI Assistant",          show: hasNav("AI_ASSISTANT") },
    { key: "accounts",     label: "Accounts",              show: hasNav("ACCOUNTS") },
  ].filter(item => item.show)

  const handleChangePlan = () => {
    router.push('/billing')
  }

  const handleBillingHistory = () => {
    router.push('/billing')
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">Manage your company profile, preferences, and system configuration.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Company Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Company Information
            </CardTitle>
            <CardDescription>Update your company details and contact information</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {isLoadingCompany ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin" />
                <span className="ml-2">Loading company information...</span>
              </div>
            ) : (
              <Form {...companyForm}>
                <form className="space-y-4">
                  <FormField 
                    control={companyForm.control}
                    name="companyName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Company Name <span className="text-red-500">*</span></FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <FormField 
                      control={companyForm.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel >Email Address <span className="text-red-500">*</span></FormLabel>
                          <FormControl className="mt-0" style={{marginTop:'0'}}>
                            <Input type="email" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={companyForm.control}
                      name="phone"
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <PhoneInput
                              label="Phone Number"
                              value={field.value || ""}
                              onChange={field.onChange}
                              placeholder="Enter phone number"
                              required={true}
                              error={companyForm.formState.errors.phone?.message}
                              showFlags={true}
                              autoDetectCountry={true}
                              showSuccessMessage={false}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={companyForm.control}
                    name="address"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Address <span className="text-red-500">*</span></FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-3 gap-4">
                    <FormField
                      control={companyForm.control}
                      name="city"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>City <span className="text-red-500">*</span></FormLabel>
                          <FormControl>
                            <Input {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={companyForm.control}
                      name="state"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>State <span className="text-red-500">*</span></FormLabel>
                          <FormControl>
                            <Input {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={companyForm.control}
                      name="zipCode"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>ZIP Code <span className="text-red-500">*</span></FormLabel>
                          <FormControl>
                            <Input {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={companyForm.control}
                    name="website"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Website</FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Hidden logo field for form registration */}
                  <FormField
                    control={companyForm.control}
                    name="logo"
                    render={({ field }) => (
                      <FormItem className="hidden">
                        <FormControl>
                          <Input {...field} type="hidden" />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </form>
              </Form>
            )}
          </CardContent>
        </Card>

        {/* Logo Management */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Image className="h-5 w-5" />
              Company Logo
            </CardTitle>
            <CardDescription>Upload and manage your company logo for invoices and documents</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Current Logo Preview */}
            {companyForm.watch("logo") && companyForm.watch("logo")?.trim() !== "" ? (
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <div className="relative">
                    {!logoImgError ? (
                      <img
                        key={companyForm.watch("logo")}
                        src={companyForm.watch("logo") || ""}
                        alt="Company Logo"
                        className="h-20 w-20 object-contain border rounded-lg bg-gray-50"
                        onError={() => setLogoImgError(true)}
                        onLoad={() => setLogoImgError(false)}
                      />
                    ) : (
                      <div className="h-20 w-20 flex items-center justify-center border rounded-lg bg-gradient-to-br from-blue-500 to-blue-700 text-white text-2xl font-bold rounded-lg select-none">
                        {(companyForm.watch("companyName") || "C").charAt(0).toUpperCase()}
                      </div>
                    )}
                    <Button
                      size="sm"
                      variant="destructive"
                      className="absolute -top-2 -right-2 h-6 w-6 rounded-full p-0"
                      onClick={handleRemoveLogo}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                  <div>
                    <p className="font-medium">Current Logo</p>
                    {/* <p className="text-sm text-muted-foreground">
                      This logo will appear on your invoices and documents
                    </p> */}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-8 border-2 border-dashed border-gray-300 rounded-lg">
                <Image className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                <p className="text-sm text-gray-600 mb-2">No logo uploaded</p>
                <p className="text-xs text-gray-500">Upload a logo to customize your invoices</p>
              </div>
            )}

            {/* Upload Section */}
            <div className="space-y-2">
              <Label htmlFor="logo-upload">Upload Logo</Label>
              <div className="flex items-center gap-4">
                <input
                  id="logo-upload"
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
                <Button
                  variant="outline"
                  onClick={() => document.getElementById('logo-upload')?.click()}
                  className="flex items-center gap-2"
                >
                  <Upload className="h-4 w-4" />
                  {companyForm.watch("logo") && companyForm.watch("logo")?.trim() !== "" ? 'Change Logo' : 'Upload Logo'}
                </Button>
                {companyForm.watch("logo") && companyForm.watch("logo")?.trim() !== "" && (
                  <Button
                    variant="outline"
                    onClick={handleRemoveLogo}
                    className="flex items-center gap-2"
                  >
                    <X className="h-4 w-4" />
                    Remove Logo
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Recommended: PNG or JPG format, 200x200px or larger, max 2MB
              </p>
            </div>
          </CardContent>
        </Card>

      </div>

      {/* Appearance, Sidebar Visibility, and System Preferences moved to /appearance.
          The hidden div below preserves the form refs (preferencesForm) so any other
          code still reading from it doesn't crash; users edit these fields on the
          Appearance page now. */}
      <div className="hidden" aria-hidden>
        <Card>
        <CardHeader>
          <CardTitle>System Preferences</CardTitle>
          <CardDescription>Moved to Appearance page</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin" />
              <span className="ml-2">Loading preferences...</span>
            </div>
          ) : (
            <Form {...preferencesForm}>
              <form className="space-y-6">
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    control={preferencesForm.control}
                    name="timezone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Timezone</FormLabel>
                        <FormControl>
                          <select
                            {...field}
                            disabled
                            className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {((typeof Intl !== 'undefined' && (Intl as any).supportedValuesOf)
                              ? (Intl as any).supportedValuesOf('timeZone')
                              : [
                                  "UTC",
                                  "America/New_York",
                                  "America/Los_Angeles",
                                  "Europe/London",
                                  "Europe/Berlin",
                                  "Asia/Kolkata",
                                  "Asia/Dubai",
                                  "Asia/Tokyo",
                                  "Australia/Sydney",
                                ]).map((tz: string) => (
                              <option key={tz} value={tz}>{tz}</option>
                            ))}
                          </select>
                        </FormControl>
                        <FormMessage />
                        <p className="text-xs text-muted-foreground">
                          Current time: {formatDate(new Date())} {field.value ? (() => {
                            try {
                              return new Date().toLocaleTimeString('en-US', { timeZone: field.value })
                            } catch (error) {
                              return 'Invalid timezone'
                            }
                          })() : ''}
                        </p>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={preferencesForm.control}
                    name="dateFormat"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Date Format <span className="text-red-500">*</span></FormLabel>
                        <FormControl>
                          <select
                            {...field}
                            className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {["MM/DD/YYYY","DD/MM/YYYY","YYYY-MM-DD","DD.MM.YYYY","YYYY/MM/DD"].map((df) => (
                              <option key={df} value={df}>{df}</option>
                            ))}
                          </select>
                        </FormControl>
                        <FormMessage />
                        <p className="text-xs text-muted-foreground">
                          Preview: {formatDate(new Date())}
                        </p>
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    control={preferencesForm.control}
                    name="currency"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Currency <span className="text-red-500">*</span></FormLabel>
                        <FormControl>
                          <select
                            {...field}
                            className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            onChange={(e) => {
                              field.onChange(e)
                              // Immediately sync to tax currency when system currency changes
                              taxConfigForm.setValue("taxCurrency", e.target.value)
                            }}
                          >
                            {CURRENCIES.map((currency) => (
                              <option key={currency.value} value={currency.value}>
                                {currency.label} ({currency.symbol})
                              </option>
                            ))}
                          </select>
                        </FormControl>
                        <FormMessage />
                        <p className="text-xs text-muted-foreground">
                          Preview: {formatCurrency(1234.56)}
                        </p>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={preferencesForm.control}
                    name="language"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Language <span className="text-red-500">*</span></FormLabel>
                        <FormControl>
                          <select
                            {...field}
                            className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <option value="en">English</option>
                          </select>
                        </FormControl>
                        <FormMessage />
                        <p className="text-xs text-muted-foreground">
                          Interface language for the application
                        </p>
                      </FormItem>
                    )}
                  />
                </div>


                 <div className="grid gap-4 md:grid-cols-1">
                  <FormField
                    control={preferencesForm.control}
                    name="unitSystem"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Unit System <span className="text-red-500">*</span></FormLabel>
                        <FormControl>
                          <select
                            {...field}
                            className="form-control flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                            disabled
                           
                          >
                            <option value="" disabled>Select unit system</option>
                            {UNIT_SYSTEMS.map((unit) => (
                              <option key={unit.value} value={unit.value}>
                                {unit.label}
                              </option>
                            ))}
                          </select>
                        </FormControl>
                        <FormMessage />
                       
                      </FormItem>
                    )}
                  />
                </div>
              </form>
            </Form>
          )}
        </CardContent>
      </Card>
      </div>

      {/* Tax Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            Tax Configuration
          </CardTitle>
          <CardDescription>Configure your company's tax settings for invoicing and compliance</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingTaxConfig ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin" />
              <span className="ml-2">Loading tax configuration...</span>
            </div>
          ) : (
            <Form {...taxConfigForm}>
              <form className="space-y-6">
                <div className="mb-4 p-3 bg-primary/10 border border-primary/20 rounded-md">
                  <p className="text-sm text-foreground">
                    <span className="text-red-500">*</span> Required fields must be filled to save tax configuration.
                  </p>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    control={taxConfigForm.control}
                    name="taxCountry"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Country <span className="text-red-500">*</span></FormLabel>
                        <FormControl>
                          <select
                            {...field}
                            className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                            onChange={(e) => {
                              field.onChange(e)
                              // Clear state when country changes
                              taxConfigForm.setValue("taxState", "")
                            }}
                          >
                            <option value="">Select country</option>
                            {TAX_COUNTRIES.map((country) => (
                              <option key={country.value} value={country.value}>
                                {country.label}
                              </option>
                            ))}
                          </select>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={taxConfigForm.control}
                    name="taxState"
                    render={({ field }) => {
                      const selectedCountry = taxConfigForm.watch("taxCountry")
                      const showStateField = selectedCountry ? countryRequiresState(selectedCountry) : false
                      const states = selectedCountry ? getStatesForCountry(selectedCountry) : []
                      
                      return (
                        <FormItem>
                          <FormLabel>
                            {showStateField ? (
                              <>State/Province <span className="text-red-500">*</span></>
                            ) : (
                              "State/Province (Optional)"
                            )}
                          </FormLabel>
                          <FormControl>
                            {showStateField ? (
                              <select
                                {...field}
                                className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <option value="">Select state/province</option>
                                {states.map((state) => (
                                  <option key={state.value} value={state.value}>
                                    {state.label}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <Input {...field} placeholder="Enter state/province" />
                            )}
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )
                    }}
                  />
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    control={taxConfigForm.control}
                    name="isVatRegistered"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base">
                            VAT/GST Registered
                          </FormLabel>
                          <div className="text-sm text-muted-foreground">
                            Is your company registered for VAT/GST?
                          </div>
                        </div>
                        <FormControl>
                          <input
                            type="checkbox"
                            checked={field.value}
                            onChange={(e) => {
                              const checked = e.target.checked
                              field.onChange(checked)
                              // If unchecked, also clear the tax number to avoid inconsistent state
                              if (!checked) {
                                taxConfigForm.setValue("taxRegistrationNumber", "")
                              }
                            }}
                            className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={taxConfigForm.control}
                    name="taxRegistrationNumber"
                    render={({ field }) => {
                      const isVatRegistered = taxConfigForm.watch("isVatRegistered")
                      return (
                        <FormItem>
                          <FormLabel>
                            Tax Registration Number
                            {isVatRegistered && <span className="text-red-500">*</span>}
                          </FormLabel>
                          <FormControl>
                            <Input 
                              {...field}
                              placeholder="Enter GSTIN, VAT ID, etc."
                              // Keep enabled so entering a number can auto-check VAT/GST
                              onChange={(e) => {
                                const value = e.target.value.toUpperCase()
                                field.onChange(value)
                                // Auto-check VAT/GST Registered when user enters any tax number
                                taxConfigForm.setValue("isVatRegistered", value.trim().length > 0)
                              }}
                            />
                          </FormControl>
                          <FormMessage />
                          {!isVatRegistered && !taxConfigForm.watch("taxRegistrationNumber") && (
                            <p className="text-xs text-muted-foreground">
                              Enable VAT/GST registration to enter tax number
                            </p>
                          )}
                        </FormItem>
                      )
                    }}
                  />
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    control={taxConfigForm.control}
                    name="taxRateDefault"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Default Tax Rate (%) <span className="text-red-500">*</span></FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            type="number"
                            step="0.01"
                            min="0"
                            max="100"
                            placeholder="18.00"
                            onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)}
                          />
                        </FormControl>
                        <FormMessage />
                        <p className="text-xs text-muted-foreground">
                          Default tax rate applied to invoices (e.g., 18 for 18%)
                        </p>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={taxConfigForm.control}
                    name="taxCurrency"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Tax Currency <span className="text-red-500">*</span></FormLabel>
                        <FormControl>
                          <select
                            {...field}
                            disabled={true}
                            className="flex h-10 w-full rounded-md border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <option value="">Select currency</option>
                            {CURRENCIES.map((currency) => (
                              <option key={currency.value} value={currency.value}>
                                {currency.label} ({currency.symbol})
                              </option>
                            ))}
                          </select>
                        </FormControl>
                        <FormMessage />
                        <p className="text-xs text-muted-foreground">
                          Currency for tax calculations and display (matches system preference currency)
                        </p>
                      </FormItem>
                    )}
                  />
                </div>

                <div className="md:w-1/2 md:pr-2">
                <FormField
                    control={taxConfigForm.control}
                    name="taxType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Tax Type <span className="text-red-500">*</span></FormLabel>
                        <FormControl>
                          <select
                            {...field}
                            className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <option value="">Select tax type</option>
                            {TAX_TYPES.map((type) => (
                              <option key={type.value} value={type.value}>
                                {type.label}
                              </option>
                            ))}
                          </select>
                        </FormControl>
                        <FormMessage />

                        {/* Tax Slabs — inline under Tax Type */}
                        {currentTaxType && (
                          <div className="mt-3 rounded-lg border border-border overflow-hidden">
                            {/* Header */}
                            <div className="flex items-center justify-between px-3 py-2 border-b bg-primary/10">
                              <p className="text-xs font-semibold text-foreground">{currentTaxType} Tax Slabs</p>
                              {!slabFormOpen && (
                                <button
                                  type="button"
                                  onClick={() => { setSlabFormOpen(true); setSlabEditingId(null); setSlabLabel(""); setSlabRate(""); setSlabErrors({}) }}
                                  className="flex items-center gap-1 text-xs font-medium bg-primary text-primary-foreground px-2 py-1 rounded hover:bg-primary/90 transition-colors"
                                >
                                  <Plus className="h-3 w-3" /> Add
                                </button>
                              )}
                            </div>

                            {/* Add / Edit form — only when open */}
                            {slabFormOpen && (
                              <div className="space-y-2 p-3 border-b bg-background">
                                <div className="space-y-1">
                                  <div className="flex items-center justify-between">
                                    <Label className="text-xs text-muted-foreground">Label <span className="text-red-500">*</span></Label>
                                    <span className={`text-xs ${slabLabel.length >= 50 ? "text-red-500 font-medium" : "text-muted-foreground"}`}>{slabLabel.length}/50</span>
                                  </div>
                                  <Input
                                    placeholder={`e.g. ${currentTaxType} 18%`}
                                    value={slabLabel}
                                    maxLength={50}
                                    onChange={e => { setSlabLabel(e.target.value); if (slabErrors.label) setSlabErrors(p => ({ ...p, label: undefined })) }}
                                    className={`h-8 text-xs ${slabErrors.label ? "border-red-500" : ""}`}
                                  />
                                  {slabErrors.label && <p className="text-xs text-red-500">{slabErrors.label}</p>}
                                </div>
                                <div className="space-y-1">
                                  <Label className="text-xs text-muted-foreground">Rate (%) <span className="text-red-500">*</span></Label>
                                  <Input
                                    placeholder="e.g. 18"
                                    value={slabRate}
                                    inputMode="decimal"
                                    onChange={e => { setSlabRate(e.target.value.replace(/[^0-9.]/g, "")); if (slabErrors.rate) setSlabErrors(p => ({ ...p, rate: undefined })) }}
                                    className={`h-8 text-xs ${slabErrors.rate ? "border-red-500" : ""}`}
                                  />
                                  {slabErrors.rate && <p className="text-xs text-red-500">{slabErrors.rate}</p>}
                                </div>
                                <div className="flex gap-2 pt-0.5 justify-end">
                                  <Button type="button" size="sm" variant="outline" onClick={resetSlabForm} disabled={slabSubmitting} className="h-8 text-xs">
                                    Cancel
                                  </Button>
                                  <Button type="button" size="sm" onClick={handleSlabSubmit} disabled={slabSubmitting} className="h-8 text-xs">
                                    {slabSubmitting && <Loader2 className="h-3 w-3 animate-spin mr-1" />}
                                    {slabEditingId ? "Update" : "Save"}
                                  </Button>
                                </div>
                              </div>
                            )}

                            {/* Slabs list */}
                            {taxSlabsLoading ? (
                              <div className="flex justify-center py-3">
                                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                              </div>
                            ) : taxSlabs.length === 0 ? (
                              <p className="text-xs text-muted-foreground text-center py-3">No slabs added yet.</p>
                            ) : (
                              <div className="max-h-48 overflow-y-auto">
                              <table className="w-full text-xs">
                                <thead className="sticky top-0 z-10">
                                  <tr className="bg-muted border-b">
                                    <th className="text-left px-3 py-2 font-medium text-foreground">Label</th>
                                    <th className="text-left px-3 py-2 font-medium text-foreground w-16 shrink-0">Rate</th>
                                    <th className="px-3 py-2 w-14 shrink-0"></th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {taxSlabs.map((slab, i) => (
                                    <tr key={slab.id} className={`border-b last:border-0 ${slabEditingId === slab.id ? "bg-primary/5" : i % 2 === 0 ? "" : "bg-muted/20"}`}>
                                      <td className="px-3 py-2 max-w-0 w-full"><span className="block truncate" title={slab.label}>{slab.label}</span></td>
                                      <td className="px-3 py-2 text-muted-foreground w-16 shrink-0 whitespace-nowrap">{Number(slab.rate).toFixed(2)}%</td>
                                      <td className="px-3 py-2 w-14 shrink-0">
                                        <div className="flex items-center gap-0.5 justify-end">
                                          <button type="button" onClick={() => startSlabEdit(slab)} className="p-1 rounded hover:bg-accent text-muted-foreground hover:text-foreground transition-colors" title="Edit">
                                            <Pencil className="h-3 w-3" />
                                          </button>
                                          <button type="button" onClick={() => setSlabDeleteTarget(slab)} className="p-1 rounded hover:bg-red-50 text-muted-foreground hover:text-red-600 transition-colors" title="Delete">
                                            <Trash2 className="h-3 w-3" />
                                          </button>
                                        </div>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                              </div>
                            )}
                          </div>
                        )}
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={taxConfigForm.control}
                  name="invoiceNote"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Invoice Note</FormLabel>
                      <FormControl>
                        <Textarea
                          {...field}
                          placeholder="Enter footer text like 'Reverse charge' or 'VAT included'"
                          rows={3}
                        />
                      </FormControl>
                      <FormMessage />
                      <p className="text-xs text-muted-foreground">
                        Additional text to display on invoices (e.g., tax compliance notes)
                      </p>
                    </FormItem>
                  )}
                />

                <FormField
                  control={taxConfigForm.control}
                  name="quotationTerms"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Default Terms &amp; Conditions</FormLabel>
                      <FormControl>
                        <Textarea
                          {...field}
                          placeholder={"1. This quotation is valid for 30 days from the date of issue.\n2. Prices are subject to change without notice after quotation expiry.\n3. Payment is due within the specified payment terms."}
                          rows={6}
                          className="resize-none font-mono text-sm"
                        />
                      </FormControl>
                      <FormMessage />
                      <p className="text-xs text-muted-foreground">
                        These terms will auto-fill in every new quotation. You can still edit them per quotation without affecting this default.
                      </p>
                    </FormItem>
                  )}
                />
              </form>
            </Form>
          )}
        </CardContent>
      </Card>

    


      {/* Subscription Info */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Subscription Information
          </CardTitle>
          <CardDescription>Your current plan and billing information</CardDescription>
        </CardHeader>
        <CardContent>
          {planLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin" />
              <span className="ml-2">Loading plan information...</span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold">{currentPlan?.displayName || currentPlan?.planName || ''}</h3>
                  <Badge className={`${planStatus === 'Active' ? 'bg-green-100 text-green-800' :
                    planStatus === 'Pending' ? 'bg-yellow-100 text-yellow-800' :
                      planStatus === 'Expired' ? 'bg-red-100 text-red-800' :
                      'bg-gray-100 text-gray-800'
                    }`}>
                    {planStatus}
                  </Badge>
                  {/* Debug info - remove in production */}
                  {process.env.NODE_ENV === 'development' && (
                    <span className="text-xs text-gray-500">
                      (Next: {currentSubscription?.nextBilling ? new Date(currentSubscription.nextBilling).toLocaleDateString() : 'N/A'})
                    </span>
                  )}
                </div>
                {currentPlan && (
                  <>
                    <p className="text-sm text-muted-foreground">
                      {formatCurrency(currentPlan.monthlyPrice || 0)}/{billingCycle === 'Yearly' ? 'year' : 'month'} •
                      {billingCycle === 'Yearly' ? ' Billed annually' : ' Billed monthly'}
                    </p>
                  </>
                )}
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => window.location.reload()}>
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Refresh
                </Button>
                <Button variant="outline" onClick={handleChangePlan}>
                  Change Plan
                  <ExternalLink className="ml-2 h-4 w-4" />
                </Button>
                <Button variant="outline" onClick={handleBillingHistory}>
                  Billing History
                  <ExternalLink className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>


      {/* Sidebar Visibility moved to /appearance */}

      {/* Work Stages Configuration moved to /system-settings */}

      {/* Save Button */}
      <div className="flex justify-end">
        <Button
          onClick={handleSave}
          size="lg"
          disabled={isSaving || isLoading || isLoadingCompany || isLoadingTaxConfig}
        >
          {isSaving ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Save className="mr-2 h-4 w-4" />
          )}
          {isSaving ? 'Saving...' : 'Save All Settings'}
        </Button>
      </div>

      <ConfirmDialog
        open={!!slabDeleteTarget}
        onClose={() => setSlabDeleteTarget(null)}
        title="Delete Tax Slab"
        description={`Are you sure you want to delete "${slabDeleteTarget?.label}"? This cannot be undone.`}
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={handleSlabDelete}
        loading={slabDeleting}
      />
    </div>
  )
}

// ──────────────────────────────────────────────────────────────────────────────
// Theme appearance card — light / dark toggle. Persists via next-themes.
// ──────────────────────────────────────────────────────────────────────────────
function ThemeAppearanceCard() {
  const { theme, setTheme, resolvedTheme } = useTheme()
  const [mounted, setMounted] = React.useState(false)
  const [savingTheme, setSavingTheme] = React.useState(false)

  // Avoid hydration mismatch — `theme` is undefined on the server.
  React.useEffect(() => {
    setMounted(true)
  }, [])

  const current = mounted ? (theme || resolvedTheme || "light") : "light"

  // Apply locally + persist server-side so it follows the user across devices.
  const selectTheme = async (value: "light" | "dark") => {
    setTheme(value)
    try {
      setSavingTheme(true)
      await api.post("/api/user/theme", { theme: value }, {
        suppressErrorToast: true,
      } as any)
    } catch {
      // Silent — local state is already updated and saved to localStorage by next-themes.
    } finally {
      setSavingTheme(false)
    }
  }

  const options = [
    {
      value: "light",
      label: "Light",
      description: "Default — bright, classic interface.",
      icon: Sun,
      preview: "bg-white border border-gray-200",
    },
    {
      value: "dark",
      label: "Dark",
      description: "Slate-blue palette — easier on the eyes after dark.",
      icon: Moon,
      preview: "bg-slate-900 border border-slate-700",
    },
  ] as const

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Palette className="h-5 w-5" />
          Appearance
        </CardTitle>
        <CardDescription>
          Pick a theme for this device. Light is the default; pick Dark for a polished slate-blue interface.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-3 sm:grid-cols-2">
          {options.map((opt) => {
            const Icon = opt.icon
            const isActive = current === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => selectTheme(opt.value)}
                disabled={savingTheme}
                className={`group flex items-start gap-3 rounded-lg border p-4 text-left transition-all disabled:opacity-70
                  ${isActive
                    ? "border-primary ring-2 ring-primary/40 bg-accent/40"
                    : "border-input hover:border-primary/40 hover:bg-accent/30"
                  }`}
                aria-pressed={isActive}
              >
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-md ${opt.preview}`}
                >
                  <Icon
                    className={`h-5 w-5 ${
                      opt.value === "light" ? "text-amber-500" : "text-blue-300"
                    }`}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{opt.label}</span>
                    {isActive && (
                      <Badge variant="outline" className="text-xs">
                        Active
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {opt.description}
                  </p>
                </div>
              </button>
            )
          })}
        </div>
        {!mounted && (
          <div className="mt-3 text-xs text-muted-foreground">Loading theme…</div>
        )}
      </CardContent>
    </Card>
  )
}
