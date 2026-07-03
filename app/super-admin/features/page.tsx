"use client"

import { useState, useEffect, useCallback } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {  FeatureModulesDropdown } from "@/lib/enums/feature-module"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import {
  Plus,
  Settings,
  Shield,
  Users,
  Calculator,
  Layout,
  Zap,
  FileText,
  BarChart3,
  MapPin,
  Smartphone,
  Mail,
  Trash2,
  Search,
  X,
  Edit,
  Pencil,
  Loader2,
} from "lucide-react"
import { toast } from "sonner"
import { usePagination } from "@/hooks/use-pagination"
import { featureService, type Feature, type CreateFeatureData } from "@/lib/services/feature.service"
import { planService, type Plan } from "@/lib/services/plan.service"
import { createFeatureSchema, type CreateFeatureFormData } from "@/lib/validations/feature.validation"
import { createPlanSchema, type CreatePlanFormData } from "@/lib/validations/plan.validation"
import { MAX_PLANS } from "@/lib/constants/plans"
import { EmptyState } from "@/components/ui/empty-state"
import { LoadingSkeleton } from "@/components/ui/loading-skeleton"
import { PaginationControls } from "@/components/ui/pagination-controls"
import { useDebounce } from "@/hooks/use-debounce"

const iconMap: { [key: string]: any } = {
  default: Settings,
}


export default function FeatureManagementPage() {
  const [features, setFeatures] = useState<Feature[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [editingFeature, setEditingFeature] = useState<Feature | null>(null)
  const [deleteFeatureId, setDeleteFeatureId] = useState<string | null>(null)
  const [deletePlanId, setDeletePlanId] = useState<string | null>(null)
  const [deleteFeatureDialogOpen, setDeleteFeatureDialogOpen] = useState(false)
  const [deletePlanDialogOpen, setDeletePlanDialogOpen] = useState(false)
  const [totalItems, setTotalItems] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [enabledFilter, setEnabledFilter] = useState("All Status")

  // Plan management state
  const [plans, setPlans] = useState<Plan[]>([])
  const [isCreatePlanDialogOpen, setIsCreatePlanDialogOpen] = useState(false)
  const [isEditPlanDialogOpen, setIsEditPlanDialogOpen] = useState(false)
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null)
  const [isPlanLoading, setIsPlanLoading] = useState(false)
  const [canCreatePlan, setCanCreatePlan] = useState(true)
  const [updatingPlanToggles, setUpdatingPlanToggles] = useState<Set<string>>(new Set())
  const [limitUpdateTimeouts, setLimitUpdateTimeouts] = useState<Map<string, NodeJS.Timeout>>(new Map())
  const [updatingMainToggles, setUpdatingMainToggles] = useState<Set<string>>(new Set())

  const pagination = usePagination({ initialLimit: 10 })
  const debouncedSearch = useDebounce(pagination.search, 300)

  const form = useForm<CreateFeatureFormData>({
    resolver: zodResolver(createFeatureSchema),
    defaultValues: {
      name: "",
      description: "",
      module: "",
      plans: {
        starter: false,
        professional: false,
        enterprise: false,
      },
      limits: {
        starter: null,
        professional: null,
        enterprise: null,
      },
    },
  })

  // Watch plan selections to enable/disable submit button
  const watchedPlans = form.watch("plans")
  const hasAnyPlanSelected = Object.values(watchedPlans).some(Boolean)

  // Initialize form with dynamic plans
  const initializeFormWithPlans = useCallback(() => {
    const defaultPlans: Record<string, boolean> = {}
    const defaultLimits: Record<string, string | null> = {}

    plans.forEach((plan) => {
      const planKey = `${plan.name}-${plan.billingCycle}`
      defaultPlans[planKey] = false
      defaultLimits[planKey] = null
    })

    form.reset({
      name: "",
      description: "",
      plans: defaultPlans,
      limits: defaultLimits,
    })
  }, [plans, form])

  // Initialize form when plans change
  useEffect(() => {
    if (plans.length > 0) {
      initializeFormWithPlans()
    }
  }, [plans, initializeFormWithPlans])

  const planForm = useForm({
    defaultValues: {
      name: "",
      description: "",
      pricing: [
        { currency: "USD", price: 0 },
        { currency: "INR", price: 0 },
        { currency: "AED", price: 0 },
      ],
      billingCycle: "monthly" as "monthly" | "yearly",
      isActive: true,
      sortOrder: 0,
    },
  })

  const fetchFeatures = useCallback(async () => {
    try {
      setIsLoading(true)
      const response = await featureService.getAll({
        page: pagination.page,
        limit: 100, // Fetch all features to ensure consistency with pricing page
        search: debouncedSearch,
        sortBy: pagination.sortBy || "createdAt",
        sortOrder: pagination.sortOrder,
        filters: {
          enabled: enabledFilter === "All Status" ? "" : enabledFilter,
        },
      })

      if (response.success && response.data) {
        setFeatures(response.data.data as any)
        setTotalItems(response.data.pagination.total)
        setTotalPages(response.data.pagination.totalPages)
      } else {
        toast.error(response.message || "Failed to fetch features")
      }
    } catch (error) {
      toast.error("Failed to fetch features")
    } finally {
      setIsLoading(false)
    }
  }, [
    pagination.page,
    debouncedSearch,
    pagination.sortBy,
    pagination.sortOrder,
    enabledFilter,
    toast,
  ])

  // Plan management functions
  const fetchPlans = useCallback(async () => {
    try {
      const response = await planService.getPlans()

      // Debug: Log the plans data
      console.log("Fetched plans data:", response)

      if (response.success && response.data) {
        setPlans(response.data)
        setCanCreatePlan(response.data.length < MAX_PLANS)
      }
    } catch (error) {
      toast.error("Failed to fetch plans")
    }
  }, [toast])

  useEffect(() => {
    fetchFeatures()
    fetchPlans()
  }, [fetchFeatures, fetchPlans])

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      limitUpdateTimeouts.forEach(timeout => clearTimeout(timeout))
    }
  }, [limitUpdateTimeouts])

  const onSubmit = async (data: CreateFeatureFormData) => {
    try {
      // Transform the form data to match the expected API format
      const transformedData: CreateFeatureData = {
        ...data,
        // Keep the full key with billing cycle, but cast to precise types
        plans: data.plans as Record<string, boolean>,
        limits: data.limits as Record<string, string | null | undefined>,
      }

      // Validate that at least one plan is selected
      const selectedPlans = Object.entries(transformedData.plans).filter(([_, enabled]) => enabled)
      if (selectedPlans.length === 0) {
        toast.error("Please select at least one plan to continue.")
        return
      }

      const response = await featureService.createFeature(transformedData)

      if (response.success) {
        toast.success("Feature created successfully")
        initializeFormWithPlans()
        setIsAddDialogOpen(false)
        fetchFeatures()
        fetchPlans() // Refresh plans to update feature counts
      } else {
        if (response.errors) {
          console.error("Feature create validation errors:", response.errors)
          Object.entries(response.errors).forEach(([field, messages]) => {
            form.setError(field as any, { message: messages[0] })
          })
        } else {
          toast.error(response.message || "Failed to create feature")
        }
      }
    } catch (error) {
      toast.error("Failed to create feature. Please try again.")
    }
  }

  const handleEditFeature = (feature: Feature) => {
    setEditingFeature(feature)

    // Initialize plans and limits with dynamic plan names
    const planData: Record<string, boolean> = {}
    const limitData: Record<string, string | null> = {}

    // Initialize all plans as false first
    plans.forEach((plan) => {
      const planKey = `${plan.name}-${plan.billingCycle}`
      planData[planKey] = false
      // Initialize limit data using full plan key
      limitData[planKey] = null
    })

    // Set values from featurePlans relationships
    if (feature.featurePlans) {
      feature.featurePlans.forEach((fp) => {
        const planKey = `${fp.plan.name}-${fp.plan.billingCycle}`
        planData[planKey] = true
        // Set limit using full plan key
        limitData[planKey] = fp.limit || null
      })
    }

    form.reset({
      name: feature.name,
      description: feature.description,
      module: feature.module || "",
      plans: planData,
      limits: limitData,
    })
    setIsEditDialogOpen(true)
  }

  const handleEditSubmit = async (data: CreateFeatureFormData) => {
    if (!editingFeature) return

    try {
      // Transform the form data to match the expected API format
      const transformedData: CreateFeatureData = {
        ...data,
        plans: data.plans as Record<string, boolean>, // Keep the full key with billing cycle
        limits: data.limits as Record<string, string | null | undefined>, // Keep the full key with billing cycle
      }

      const response = await featureService.editFeature(editingFeature.id, transformedData)

      if (response.success) {
        toast.success("Feature updated successfully")
        setIsEditDialogOpen(false)
        setEditingFeature(null)
        form.reset()
        fetchFeatures()
        fetchPlans() // Refresh plans to update feature counts
      } else {
        if (response.errors) {
          console.error("Feature update validation errors:", response.errors)
          Object.entries(response.errors).forEach(([field, messages]) => {
            form.setError(field as any, { message: messages[0] })
          })
        } else {
          toast.error(response.message || "Failed to update feature")
        }
      }
    } catch (error) {
      toast.error("Failed to update feature. Please try again.")
    }
  }

  const handlePlanAvailabilityChange = (planName: string, enabled: boolean) => {
    // Update the form value
    form.setValue(`plans.${planName}` as any, enabled)

    // Check if any plan is now enabled
    const currentPlans = form.getValues('plans')
    const hasAnyEnabled = Object.values({ ...currentPlans, [planName]: enabled }).some(Boolean)

    // If any plan is enabled and the main feature is disabled, enable it
    if (hasAnyEnabled && editingFeature && !editingFeature.enabled) {
      // Auto-enable the main feature when any plan is enabled
      toast.info("This feature will be automatically enabled since at least one plan is selected")
      toggleFeatureEnabled(editingFeature)
    }
  }

  const handleAddDialogClose = (open: boolean) => {
    setIsAddDialogOpen(open)

    if (open) {
      // When opening the Add dialog, always start from a clean state
      setEditingFeature(null)
      initializeFormWithPlans()
      form.clearErrors()
    } else {
      // When closing, reset to a clean default state
      initializeFormWithPlans()
      form.clearErrors()
    }
  }

  const handleEditDialogClose = (open: boolean) => {
    setIsEditDialogOpen(open)

    if (!open) {
      // Leaving edit mode: clear editing feature and prepare form for "add" mode
      setEditingFeature(null)
      initializeFormWithPlans()
      form.clearErrors()
    }
  }

  const toggleFeatureEnabled = async (feature: Feature) => {
    try {
      // Add to updating set for loading state
      setUpdatingMainToggles(prev => new Set(prev).add(feature.id))

      const newEnabledStatus = !feature.enabled

      // If turning off the feature, also turn off all plan availability
      if (!newEnabledStatus) {
        // Get current plan data for the feature
        const currentPlanData: Record<string, boolean> = {}
        const currentLimitData: Record<string, string | null> = {}

        // Initialize all plans as false
        plans.forEach((p) => {
          currentPlanData[p.name] = false
          currentLimitData[p.name] = null
        })

        // Call the edit feature API to turn off all plans and disable the feature
        const response = await featureService.editFeature(feature.id, {
          name: feature.name,
          description: feature.description,
          module: feature.module, // Preserve the module data
          plans: currentPlanData,
          limits: currentLimitData,
        })

        if (response.success) {
          // Also update the feature's enabled status
          await featureService.toggleEnabled(feature.id, false)
          fetchFeatures()
          toast.success("Feature disabled and all plan availability turned off")
        } else {
          toast.error(response.message || "Failed to update feature")
        }
      } else {
        // If turning on the feature, just toggle the enabled status
        const response = await featureService.toggleEnabled(feature.id, newEnabledStatus)

        if (response.success) {
          fetchFeatures()
          toast.success("Feature enabled successfully")
        } else {
          toast.error(response.message || "Failed to update feature")
        }
      }
    } catch (error) {
      console.error("Error toggling feature:", error)
      toast.error("Failed to update feature")
    } finally {
      // Remove from updating set
      setUpdatingMainToggles(prev => {
        const newSet = new Set(prev)
        newSet.delete(feature.id)
        return newSet
      })
    }
  }

  // Plan access toggling is now handled through the edit feature modal
  // using the featurePlans array instead of hardcoded fields

  // Feature limit updates are now handled through the edit feature modal
  // using the featurePlans array instead of hardcoded fields

  const handleDeleteFeature = async () => {
    if (!deleteFeatureId) return

    try {
      const response = await featureService.delete(deleteFeatureId)

      if (response.success) {
        toast.success("Feature deleted successfully")
        fetchFeatures()
        fetchPlans() // Refresh plans to update feature counts
      } else {
        toast.error(response.message || "Failed to delete feature")
      }
    } catch (error) {
      toast.error("Failed to delete feature")
    } finally {
      setDeleteFeatureId(null)
      setDeleteFeatureDialogOpen(false)
    }
  }

  const handleDeleteFeatureClick = (featureId: string) => {
    setDeleteFeatureId(featureId)
    setDeleteFeatureDialogOpen(true)
  }

  const clearFilters = () => {
    setEnabledFilter("All Status")
    pagination.setSearch("")
    pagination.reset()
  }

  const handleCreatePlan = async (data: any) => {
    try {
      setIsPlanLoading(true)

      // Debug: Log the form data
      console.log("Form data received:", data)

      // Manual validation
      if (!data.name || !data.billingCycle) {
        toast.error("Please fill in all required fields")
        return
      }

      // Ensure pricing is properly formatted
      const planData = {
        ...data,
        pricing: data.pricing.map((p: any) => ({
          currency: p.currency,
          price: Number(p.price) || 0,
        })),
        sortOrder: Number(data.sortOrder)
      }

      // Debug: Log the processed data
      console.log("Processed plan data:", planData)

      const response = await planService.createPlan(planData)

      // Debug: Log the API response
      console.log("API response:", response)

      if (response.success) {
        toast.success("Plan created successfully")
        planForm.reset({
          name: "",
          description: "",
          pricing: [
            { currency: "USD", price: 0 },
            { currency: "INR", price: 0 },
            { currency: "AED", price: 0 },
          ],
          billingCycle: "monthly",
          isActive: true,
          sortOrder: 0,
        })
        setIsCreatePlanDialogOpen(false)
        fetchPlans()
      } else {
        if (response.errors) {
          Object.entries(response.errors).forEach(([field, messages]) => {
            planForm.setError(field as any, { message: messages[0] })
          })
        } else {
          toast.error(response.message || "Failed to create plan")
        }
      }
    } catch (error) {
      toast.error("Failed to create plan. Please try again.")
    } finally {
      setIsPlanLoading(false)
    }
  }


  const handleUpdatePlan = async (data: any) => {
    if (!editingPlan) return

    try {
      setIsPlanLoading(true)

      // Manual validation
      if (!data.name || !data.billingCycle) {
        toast.error("Please fill in all required fields")
        return
      }

      // Ensure pricing is properly formatted
      const planData = {
        ...data,
        pricing: data.pricing.map((p: any) => ({
          currency: p.currency,
          price: Number(p.price) || 0,
        })),
        // Keep existing sortOrder from the plan being edited
        sortOrder: editingPlan.sortOrder
      }

      const response = await planService.updatePlan(editingPlan.id, planData)
      if (response.success) {
        toast.success("Plan updated successfully")
        setIsEditPlanDialogOpen(false)
        setEditingPlan(null)
        planForm.reset({
          name: "",
          description: "",
          pricing: [
            { currency: "USD", price: 0 },
            { currency: "INR", price: 0 },
            { currency: "AED", price: 0 },
          ],
          billingCycle: "monthly",
          isActive: true,
          sortOrder: 0,
        })
        fetchPlans()
      } else {
        if (response.errors) {
          Object.entries(response.errors).forEach(([field, messages]) => {
            planForm.setError(field as any, { message: messages[0] })
          })
        } else {
          toast.error(response.message || "Failed to update plan")
        }
      }
    } catch (error) {
      toast.error("Failed to update plan. Please try again.")
    } finally {
      setIsPlanLoading(false)
    }
  }

  const handleDeletePlan = async () => {
    if (!deletePlanId) return

    try {
      setIsPlanLoading(true)
      const response = await planService.deletePlan(deletePlanId)
      if (response.success) {
        toast.success("Plan deleted successfully")
        fetchPlans()
      } else {
        toast.error(response.message || "Failed to delete plan")
      }
    } catch (error) {
      toast.error("Failed to delete plan")
    } finally {
      setIsPlanLoading(false)
      setDeletePlanId(null)
      setDeletePlanDialogOpen(false)
    }
  }


  const handlePlanToggle = async (featureId: string, planName: string, planBillingCycle: string, enabled: boolean) => {
    const toggleKey = `${featureId}-${planName}-${planBillingCycle}`

    try {
      // Add to updating set
      setUpdatingPlanToggles(prev => new Set(prev).add(toggleKey))

      // Find the feature
      const feature = features.find(f => f.id === featureId)
      if (!feature) {
        toast.error("Feature not found")
        return
      }

      // Get current plan data for the feature
      const currentPlanData: Record<string, boolean> = {}
      const currentLimitData: Record<string, string | null> = {}

      // Initialize all plans as false first
      plans.forEach((p) => {
        const planKey = `${p.name}-${p.billingCycle}`
        currentPlanData[planKey] = false
        currentLimitData[planKey] = null
      })

      // Set values from featurePlans relationships
      if (feature.featurePlans) {
        feature.featurePlans.forEach((fp) => {
          const planKey = `${fp.plan.name}-${fp.plan.billingCycle}`
          currentPlanData[planKey] = true
          currentLimitData[planKey] = fp.limit || null
        })
      }

      // Update the specific plan
      const planKey = `${planName}-${planBillingCycle}`
      currentPlanData[planKey] = enabled

      // Call the edit feature API
      const response = await featureService.editFeature(featureId, {
        name: feature.name,
        description: feature.description,
        module: feature.module, // Preserve the module data
        plans: currentPlanData,
        limits: currentLimitData,
      })

      if (response.success) {
        toast.success(`Feature ${enabled ? 'enabled' : 'disabled'} for ${planName} plan`)
        // Refresh features to update the UI
        fetchFeatures()
      } else {
        toast.error(response.message || "Failed to update feature")
      }
    } catch (error) {
      console.error("Error toggling feature for plan:", error)
      toast.error("Failed to update feature")
    } finally {
      // Remove from updating set
      setUpdatingPlanToggles(prev => {
        const newSet = new Set(prev)
        newSet.delete(toggleKey)
        return newSet
      })
    }
  }

  const handlePlanLimitUpdate = async (featureId: string, planName: string, planBillingCycle: string, limit: string) => {
    const toggleKey = `${featureId}-${planName}-${planBillingCycle}-limit`

    try {
      // Add to updating set
      setUpdatingPlanToggles(prev => new Set(prev).add(toggleKey))

      // Find the feature
      const feature = features.find(f => f.id === featureId)
      if (!feature) {
        toast.error("Feature not found")
        return
      }

      // Get current plan data for the feature
      const currentPlanData: Record<string, boolean> = {}
      const currentLimitData: Record<string, string | null> = {}

      // Initialize all plans as false first
      plans.forEach((p) => {
        const planKey = `${p.name}-${p.billingCycle}`
        currentPlanData[planKey] = false
        currentLimitData[planKey] = null
      })

      // Set values from featurePlans relationships
      if (feature.featurePlans) {
        feature.featurePlans.forEach((fp) => {
          const planKey = `${fp.plan.name}-${fp.plan.billingCycle}`
          currentPlanData[planKey] = true
          currentLimitData[planKey] = fp.limit || null
        })
      }

      // Update the specific plan limit
      const planKey = `${planName}-${planBillingCycle}`
      currentLimitData[planKey] = limit || null

      // Call the edit feature API
      const response = await featureService.editFeature(featureId, {
        name: feature.name,
        description: feature.description,
        module: feature.module, // Preserve the module data
        plans: currentPlanData,
        limits: currentLimitData,
      })

      if (response.success) {
        toast.success(`Limit updated for ${planName} plan`)
        // Refresh features to update the UI
        fetchFeatures()
      } else {
        toast.error(response.message || "Failed to update feature")
      }
    } catch (error) {
      console.error("Error updating plan limit:", error)
      toast.error("Failed to update feature")
    } finally {
      // Remove from updating set
      setUpdatingPlanToggles(prev => {
        const newSet = new Set(prev)
        newSet.delete(toggleKey)
        return newSet
      })
    }
  }

  const handlePlanLimitChange = (featureId: string, planName: string, planBillingCycle: string, limit: string) => {
    const timeoutKey = `${featureId}-${planName}-${planBillingCycle}`

    // Clear existing timeout
    const existingTimeout = limitUpdateTimeouts.get(timeoutKey)
    if (existingTimeout) {
      clearTimeout(existingTimeout)
    }

    // Set new timeout
    const timeout = setTimeout(() => {
      handlePlanLimitUpdate(featureId, planName, planBillingCycle, limit)
      setLimitUpdateTimeouts(prev => {
        const newMap = new Map(prev)
        newMap.delete(timeoutKey)
        return newMap
      })
    }, 1000) // 1 second delay

    setLimitUpdateTimeouts(prev => new Map(prev).set(timeoutKey, timeout))
  }

  const handleCreatePlanDialogClose = (open: boolean) => {
    setIsCreatePlanDialogOpen(open)
    if (!open) {
      planForm.reset()
    }
  }

  const handleEditPlanDialogClose = (open: boolean) => {
    setIsEditPlanDialogOpen(open)
    if (!open) {
      setEditingPlan(null)
      planForm.reset({
        name: "",
        description: "",
        pricing: [
          { currency: "USD", price: 0 },
          { currency: "INR", price: 0 },
          { currency: "AED", price: 0 },
        ],
        billingCycle: "monthly",
        isActive: true,
        sortOrder: 0,
      })
    }
  }

  const getEnabledFeaturesCount = () => {
    return features.filter((feature) => feature.enabled).length
  }

  const getPlanFeatureCount = (planName: string) => {
    return features.filter((feature) => {
      if (!feature.enabled) return false

      // Check if feature has a relationship with this plan
      return feature.featurePlans?.some((fp) => fp.plan.name === planName || fp.plan.displayName === planName) || false
    }).length
  }

  const hasActiveFilters = enabledFilter !== "All Status" || pagination.search





  return (
    <div className="space-y-6 px-4 sm:px-6 lg:px-8">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Feature Management</h1>
          <p className="text-sm sm:text-base text-muted-foreground">
            Manage platform features and their availability across subscription tiers.
          </p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={handleAddDialogClose}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4" />
              Add Feature
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto my-4 mx-4 sm:mx-0">
            <DialogHeader>
              <DialogTitle>Add New Feature</DialogTitle>
              <DialogDescription>
                Create a new platform feature and configure its availability across subscription plans.
              </DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 px-1">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Feature Name <span className="text-red-500">*</span></Label>
                      <FormControl>
                        <Input placeholder="Enter feature name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Description <span className="text-red-500">*</span></Label>
                      <FormControl>
                        <Textarea placeholder="Describe the feature functionality" rows={3} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="module"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Module <span className="text-red-500">*</span> </Label>
                      <FormControl>
                        <select
                          className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white text-gray-700"
                          value={field.value || ""}
                          onChange={(e) => field.onChange(e.target.value)}
                        >
                          <option value="">Select Module</option>
                         
                          {FeatureModulesDropdown.map((module: any) => (
                            <option key={module.key} value={module.key}>
                              {module.label}
                            </option>
                          ))}
                        </select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div>
                  <Label>Plan Availability <span className="text-red-500">*</span></Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-4 mt-2">
                    {plans.map((plan) => (
                      <FormField
                        key={plan.id}
                        control={form.control}
                        name={`plans.${plan.name}-${plan.billingCycle}` as any}
                        render={({ field }) => (
                          <FormItem className="flex items-center space-x-2">
                            <FormControl>
                              <Switch checked={field.value || false} onCheckedChange={field.onChange} />
                            </FormControl>
                            <FormLabel>{plan.displayName} {plan?.billingCycle ? `(${plan?.billingCycle})` : ""}</FormLabel>
                          </FormItem>
                        )}
                      />
                    ))}
                  </div>
                  {!hasAnyPlanSelected && (
                    <p className="text-sm text-destructive mt-2">Please select at least one plan to continue.</p>
                  )}
                  <FormMessage />
                </div>
                <div>
                  <Label>Feature Limits (Optional)</Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-4 mt-2">
                    {plans.map((plan) => {
                      const isPlanEnabled = form.watch(`plans.${plan.name}-${plan.billingCycle}` as any)
                      return (
                        <FormField
                          key={plan.id}
                          control={form.control}
                          name={`limits.${plan.name}-${plan.billingCycle}` as any}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs">{plan.displayName} Limit</FormLabel>
                              <FormControl>
                                <Input
                                  placeholder="e.g., 5 "
                                  disabled={!isPlanEnabled}
                                  {...field}
                                  value={field.value || ""}
                                  onKeyDown={(e) => {
                                    // Prevent negative sign, 'e', 'E', '+'
                                    if (e.key === '-' || e.key === 'e' || e.key === 'E' || e.key === '+') {
                                      e.preventDefault()
                                    }
                                  }}
                                  onChange={(e) => {
                                    const value = e.target.value
                                    // Only allow positive numbers or empty string
                                    if (value === '' || (!isNaN(Number(value)) && Number(value) >= 0)) {
                                      field.onChange(value)
                                    }
                                  }}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      )
                    })}
                  </div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => { setIsAddDialogOpen(false), form.reset() }}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={form.formState.isSubmitting || !hasAnyPlanSelected}>
                    {form.formState.isSubmitting ? "Creating..." : "Add Feature"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>

        {/* Edit Feature Dialog */}
        <Dialog open={isEditDialogOpen} onOpenChange={handleEditDialogClose}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto my-4 mx-4 sm:mx-0">
            <DialogHeader>
              <DialogTitle>Edit Feature</DialogTitle>
              <DialogDescription>
                Update the feature details and configure its availability across subscription plans.
              </DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(handleEditSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Feature Name <span className="text-red-500">*</span></Label>
                      <FormControl>
                        <Input placeholder="Enter feature name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Description <span className="text-red-500">*</span></Label>
                      <FormControl>
                        <Textarea placeholder="Describe the feature functionality" rows={3} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="module"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Module <span className="text-red-500">*</span></Label>
                      <FormControl>
                        <select
                          className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white text-gray-700"
                          value={field.value || ""}
                          onChange={(e) => field.onChange(e.target.value)}
                        >
                          <option value="">Select Module</option>
                          {/* {Object.values(FeatureModule).map((module) => (
                            <option key={module} value={module}>{module}</option>

                          ))} */}
                          {FeatureModulesDropdown.map((module: any) => (
                            <option key={module.key} value={module.key}>
                              {module.label}
                            </option>
                          ))}
                        </select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div>
                  <Label>Plan Availability</Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-4 mt-2">
                    {plans.map((plan) => (
                      <FormField
                        key={plan.id}
                        control={form.control}
                        name={`plans.${plan.name}-${plan.billingCycle}` as any}
                        render={({ field }) => (
                          <FormItem className="flex items-center space-x-2">
                            <FormControl>
                              <Switch
                                checked={field.value || false}
                                onCheckedChange={(enabled) => {
                                  field.onChange(enabled)
                                  handlePlanAvailabilityChange(plan.name, enabled)
                                }}
                              />
                            </FormControl>
                            <FormLabel>{plan.displayName} {plan?.billingCycle ? `(${plan?.billingCycle})` : ""}</FormLabel>
                          </FormItem>
                        )}
                      />
                    ))}
                  </div>
                  {!hasAnyPlanSelected && (
                    <p className="text-sm text-destructive mt-2">Please select at least one plan to continue.</p>
                  )}
                  <FormMessage />
                </div>
                <div>
                  <Label>Feature Limits (Optional)</Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-4 mt-2">
                    {plans.map((plan) => {
                      const isPlanEnabled = form.watch(`plans.${plan.name}-${plan.billingCycle}` as any)
                      return (
                        <FormField
                          key={plan.id}
                          control={form.control}
                          name={`limits.${plan.name}-${plan.billingCycle}` as any}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs">{plan.displayName} Limit</FormLabel>
                              <FormControl>
                                <Input
                                  placeholder="e.g., 5"
                                  disabled={!isPlanEnabled}
                                  {...field}
                                  value={field.value || ""}
                                  onKeyDown={(e) => {
                                    // Prevent negative sign, 'e', 'E', '+'
                                    if (e.key === '-' || e.key === 'e' || e.key === 'E' || e.key === '+') {
                                      e.preventDefault()
                                    }
                                  }}
                                  onChange={(e) => {
                                    const value = e.target.value
                                    // Only allow positive numbers or empty string
                                    if (value === '' || (!isNaN(Number(value)) && Number(value) >= 0)) {
                                      field.onChange(value)
                                    }
                                  }}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      )
                    })}
                  </div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => { setIsEditDialogOpen(false), form.reset() }}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={form.formState.isSubmitting || !hasAnyPlanSelected}>
                    {form.formState.isSubmitting ? "Updating..." : "Update Feature"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Feature Statistics */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {/* Total Features Card - Always show first */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Features</CardTitle>
            <Settings className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalItems}</div>
            <p className="text-xs text-muted-foreground">{getEnabledFeaturesCount()} enabled</p>
          </CardContent>
        </Card>

        {/* Plan Limits Card */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Plan Limits</CardTitle>
            <Settings className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Monthly Plans:</span>
                <span className="text-sm font-medium">
                  {plans.filter(p => p.billingCycle === 'monthly').length}/3
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Yearly Plans:</span>
                <span className="text-sm font-medium">
                  {plans.filter(p => p.billingCycle === 'yearly').length}/3
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Dynamic Plan Cards - Generated from actual plans in database */}
        {[...plans].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)).map((plan) => {
          const featureCount = getPlanFeatureCount(plan.name)
          const priceText = plan.pricing && plan.pricing.length > 0
            ? plan.pricing.map(p => `${p.currency} ${p.price}/${plan.billingCycle}`).join(', ')
            : 'Free'

          return (
            <Card key={plan.id}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{plan.displayName} Features</CardTitle>
                <Settings className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{featureCount}</div>
                <p className="text-xs text-muted-foreground break-words">{priceText}</p>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Search and Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search features..."
                value={pagination.search}
                onChange={(e) => pagination.setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <select
              value={enabledFilter}
              onChange={(e) => setEnabledFilter(e.target.value)}
              className="flex h-10 w-full sm:w-32 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="All Status">All Status</option>
              <option value="true">Enabled</option>
              <option value="false">Disabled</option>
            </select>
            {hasActiveFilters && (
              <Button variant="outline" onClick={clearFilters}>
                <X className="h-4 w-4 mr-2" />
                Clear
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Feature Management Tabs */}
      <Tabs defaultValue="all" className="space-y-4">
        <TabsList>
          <TabsTrigger value="all">All Features</TabsTrigger>
          <TabsTrigger value="by-plan">By Plan</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="space-y-4">
          {isLoading ? (
            <LoadingSkeleton rows={5} type="card" />
          ) : features.length === 0 ? (
            <EmptyState
              icon={Settings}
              title="No features found"
              description={
                hasActiveFilters
                  ? "No features match your current filters. Try adjusting your search criteria."
                  : "Get started by creating your first feature."
              }
              action={
                hasActiveFilters ? (
                  <Button onClick={clearFilters} variant="outline">
                    Clear Filters
                  </Button>
                ) : (
                  <Button onClick={() => setIsAddDialogOpen(true)}>
                    Add Feature
                  </Button>
                )
              }
            />
          ) : (
            <>
              <div className="grid gap-4">
                {features.map((feature) => {
                  const IconComponent = iconMap.default || Settings
                  return (
                    <Card key={feature.id}>
                      <CardHeader>
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            <IconComponent className="h-5 w-5 text-blue-600 flex-shrink-0 mt-1" />
                            <div className="min-w-0 flex-1">
                              <CardTitle className="text-lg break-words">{feature.name}</CardTitle>
                              <CardDescription className="break-words">{feature.description}</CardDescription>
                              <div className="mt-2">
                                <Badge variant="outline" className="text-xs max-w-32 truncate" title={feature.module || 'No Module'}>
                                  {(() => {
                                    const module = feature.module || 'No Module'
                                    return module.length > 15 ? `${module.substring(0, 15)}...` : module
                                  })()}
                                </Badge>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <div className="flex items-center gap-2">
                              {updatingMainToggles.has(feature.id) && (
                                <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
                              )}
                              <Switch
                                checked={feature.enabled}
                                disabled={updatingMainToggles.has(feature.id)}
                                onCheckedChange={() => toggleFeatureEnabled(feature)}
                              />
                            </div>
                            <Button variant="outline" size="sm" onClick={() => handleEditFeature(feature)}>
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => handleDeleteFeatureClick(feature.id)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-4">
                          <div>
                            <h4 className="font-medium mb-2">Plan Availability</h4>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                              {plans.map((plan) => {
                                const planRelationships = feature.featurePlans?.filter(
                                  (fp) => fp.plan.name === plan.name && fp.plan.billingCycle === plan.billingCycle
                                ) || []

                                // Find the relationship with a limit first, otherwise use the first one
                                const planRelationship = planRelationships.find(fp => fp.limit !== null) || planRelationships[0]
                                const planEnabled = !!planRelationship
                                const planLimit = planRelationship?.limit
                                const toggleKey = `${feature.id}-${plan.name}-${plan.billingCycle}`
                                const isUpdating = updatingPlanToggles.has(toggleKey)

                                return (
                                  <div key={`${plan.name}-${plan.billingCycle}`} className="space-y-2">
                                    <div className="flex items-center justify-between">
                                      <Label className="capitalize text-sm break-words">{plan.displayName} {plan?.billingCycle ? `(${plan?.billingCycle})` : ""}</Label>
                                      <div className="flex items-center gap-2 flex-shrink-0">
                                        {isUpdating && (
                                          <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
                                        )}
                                        <Switch
                                          checked={planEnabled}
                                          disabled={!feature.enabled || isUpdating}
                                          onCheckedChange={(enabled) => {
                                            handlePlanToggle(feature.id, plan.name, plan.billingCycle, enabled)
                                          }}
                                          className={!feature.enabled ? "opacity-50" : ""}
                                        />
                                      </div>
                                    </div>
                                    {
                                      // planEnabled &&
                                      (
                                        <Input
                                          placeholder="Limit (optional)"
                                          value={planLimit || ""}
                                          onChange={(e) => {
                                            handlePlanLimitChange(feature.id, plan.name, plan.billingCycle, e.target.value)
                                          }}
                                          className="text-sm w-full"
                                          // disabled={isUpdating}
                                          disabled
                                          readOnly
                                        />
                                      )}
                                  </div>
                                )
                              })}
                            </div>
                          </div>
                          <div className="flex justify-between text-xs text-muted-foreground">
                            <span>Created: {new Date(feature.createdAt).toLocaleDateString()}</span>
                            <span>Last modified: {new Date(feature.updatedAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>

              {totalPages > 1 && (
                <PaginationControls
                  currentPage={pagination.page}
                  totalPages={totalPages}
                  pageSize={pagination.limit}
                  totalItems={totalItems}
                  onPageChange={pagination.setPage}
                  onPageSizeChange={pagination.setLimit}
                />
              )}
            </>
          )}
        </TabsContent>


        <TabsContent value="by-plan" className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold">Subscription Plans</h3>
            {/* <Dialog open={isCreatePlanDialogOpen} onOpenChange={handleCreatePlanDialogClose}>
              <DialogTrigger asChild>
                <Button disabled={!canCreatePlan} title={!canCreatePlan ? `Maximum ${MAX_PLANS} plans allowed` : ""}>
                  <Plus className="h-4 w-4" />
                  Create Plan
                </Button>
              </DialogTrigger>
            </Dialog> */}
          </div>

          {isLoading ? (
            <LoadingSkeleton rows={3} type="card" />
          ) : plans.length === 0 ? (
            <div className="col-span-3">
              <EmptyState
                icon={Settings}
                title="No plans found"
                description="Create your first subscription plan to get started."
                action={
                  <Dialog open={isCreatePlanDialogOpen} onOpenChange={handleCreatePlanDialogClose}>
                    <DialogTrigger asChild>
                      <Button disabled={!canCreatePlan} title={!canCreatePlan ? `Maximum ${MAX_PLANS} plans allowed` : ""}>
                        <Plus className="h-4 w-4" />
                        Create Plan
                      </Button>
                    </DialogTrigger>
                  </Dialog>
                }
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {plans.map((plan) => (
                <Card key={plan.id} className="relative">
                  <CardHeader className="pb-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="text-xl">{plan.displayName} ({plan.billingCycle})</CardTitle>
                        <CardDescription className="mt-2">
                          {plan.pricing && plan.pricing.length > 0 ? (
                            <div className="space-y-1">
                              {plan.pricing.map((pricing) => (
                                <div key={pricing.currency} className="text-sm">
                                  {pricing.currency} {pricing.price}/{plan.billingCycle}
                                </div>
                              ))}
                            </div>
                          ) : (
                            'Free'
                          )}
                        </CardDescription>
                        <p className="text-sm text-muted-foreground mt-1">{plan.description}</p>
                      </div>
                      {/* <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEditPlan(plan)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeletePlanClick(plan.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div> */}
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {features
                        .filter((feature) => {
                          // Check if feature is enabled and has a relationship with this plan
                          const hasPlanRelationship = feature.featurePlans?.some(
                            (fp) => fp.plan.name === plan.name && fp.plan.billingCycle === plan.billingCycle
                          )
                          return feature.enabled && hasPlanRelationship
                        })
                        .map((feature) => {
                          const IconComponent = iconMap.default || Settings

                          // Get the limit from the featurePlans relationship
                          const planRelationships = feature.featurePlans?.filter(
                            (fp) => fp.plan.name === plan.name && fp.plan.billingCycle === plan.billingCycle
                          ) || []

                          // Find the relationship with a limit first, otherwise use the first one
                          const planRelationship = planRelationships.find(fp => fp.limit !== null) || planRelationships[0]
                          const planLimit = planRelationship?.limit

                          return (
                            <div key={feature.id} className="flex items-center justify-between">
                              <div className="flex items-center gap-2 min-w-0 flex-1">
                                <span className="text-sm font-medium truncate">{feature.name}</span>
                                {planLimit && (
                                  <Badge variant="secondary" className="text-xs whitespace-nowrap max-w-20 truncate" title={planLimit}>
                                    {planLimit.length > 10 ? `${planLimit.substring(0, 10)}...` : planLimit}
                                  </Badge>
                                )}
                              </div>
                              {/* <div className="flex items-center gap-2">
                                <Switch
                                  checked={!!planRelationship}
                                  onCheckedChange={(enabled) => {
                                    handleFeatureToggleForPlan(plan.id, feature.id, enabled)
                                  }}
                                />
                              </div> */}
                            </div>
                          )
                        })}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Delete Feature Confirmation Dialog */}
      <Dialog open={deleteFeatureDialogOpen} onOpenChange={setDeleteFeatureDialogOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto my-4 mx-4 sm:mx-0">
          <DialogHeader>
            <DialogTitle>Delete Feature</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this feature? This action cannot be undone and will remove it from all subscription plans.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end space-x-2">
            <Button variant="outline" onClick={() => setDeleteFeatureDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteFeature}
            >
              Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Plan Confirmation Dialog */}
      <Dialog open={deletePlanDialogOpen} onOpenChange={setDeletePlanDialogOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto my-4 mx-4 sm:mx-0">
          <DialogHeader>
            <DialogTitle>Delete Plan</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this plan? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end space-x-2">
            <Button variant="outline" onClick={() => setDeletePlanDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeletePlan}
              disabled={isPlanLoading}
            >
              {isPlanLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Create Plan Dialog */}
      <Dialog open={isCreatePlanDialogOpen} onOpenChange={handleCreatePlanDialogClose}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto my-4 mx-4 sm:mx-0">
          <DialogHeader>
            <DialogTitle>Create New Plan</DialogTitle>
            <DialogDescription>
              Create a new subscription plan with pricing and billing details.
            </DialogDescription>
          </DialogHeader>
          <Form {...planForm}>
            <form onSubmit={planForm.handleSubmit(handleCreatePlan)} className="space-y-4">
              <FormField
                control={planForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <Label>Plan Name <span className="text-red-500">*</span></Label>
                    <FormControl>
                      <Input placeholder="e.g., starter, professional, enterprise" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={planForm.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <Label>Description</Label>
                    <FormControl>
                      <Textarea placeholder="Plan description..." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="space-y-4">
                <div>
                  <Label className="text-base font-medium">Pricing (Multiple Currencies) </Label>
                  <p className="text-sm text-muted-foreground mb-4">
                    Set prices for different currencies. USD is the default currency.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {["USD", "INR", "AED"].map((currency, index) => (
                    <FormField
                      key={currency}
                      control={planForm.control}
                      name={`pricing.${index}.price` as any}
                      render={({ field }) => (
                        <FormItem>
                          <Label>
                            {currency} Price
                          </Label>
                          <FormControl>
                            <Input
                              type="number"
                              step="0.01"
                              placeholder="0.00"
                              {...field}
                              value={field.value || ""}
                              onChange={(e) => {
                                const value = e.target.value
                                field.onChange(value === "" ? 0 : parseFloat(value) || 0)
                              }}
                            />
                          </FormControl>
                          <p className="text-xs text-muted-foreground">
                            {currency === "USD" && "Default currency"}
                            {currency === "INR" && "Indian Rupee"}
                            {currency === "AED" && "UAE Dirham"}
                          </p>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  ))}
                </div>

                <FormField
                  control={planForm.control}
                  name="billingCycle"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Billing Cycle</FormLabel>
                      <FormControl>
                        <select
                          value={field.value}
                          onChange={(e) => field.onChange(e.target.value)}
                          className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <option value="" disabled>Select cycle</option>
                          <option value="monthly">Monthly</option>
                          <option value="yearly">Yearly</option>
                        </select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* <FormField
                control={planForm.control}
                name="sortOrder"
                render={({ field }) => (
                  <FormItem>
                    <Label>Sort Order</Label>
                    <FormControl>
                      <Input
                        type="number"
                        min={1}
                        step={1}
                        placeholder="1"
                        {...field}
                        value={field.value || ""}
                        onChange={(e) => {
                          const value = e.target.value
                          if (value === "" || value === null || value === undefined) {
                            field.onChange(1)
                          } else {
                            const numValue = parseInt(value)
                            field.onChange(isNaN(numValue) ? 1 : Math.max(1, numValue))
                          }
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              /> */}

              <FormField
                control={planForm.control}
                name="isActive"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4 bg-muted/50">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base font-medium">Active</FormLabel>
                      <div className="text-sm text-muted-foreground">
                        Enable this plan for new subscriptions
                      </div>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        className="data-[state=checked]:bg-primary"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsCreatePlanDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isPlanLoading}>
                  {isPlanLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    "Create Plan"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Edit Plan Dialog */}
      <Dialog open={isEditPlanDialogOpen} onOpenChange={handleEditPlanDialogClose}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto my-4 mx-4 sm:mx-0">
          <DialogHeader>
            <DialogTitle>Edit Plan</DialogTitle>
            <DialogDescription>
              Update the plan details and configuration.
            </DialogDescription>
          </DialogHeader>
          <Form {...planForm}>
            <form onSubmit={planForm.handleSubmit(handleUpdatePlan)} className="space-y-4">
              <FormField
                control={planForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <Label>Plan Name <span className="text-red-500 ml-1">*</span></Label>
                    <FormControl>
                      <Input placeholder="e.g., starter, professional, enterprise" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={planForm.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Plan description..." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="space-y-4">
                <div>
                  <Label className="text-base font-medium">Pricing (Multiple Currencies)  </Label>
                  <p className="text-sm text-muted-foreground mb-4">
                    Set prices for different currencies. USD is the default currency.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {["USD", "INR", "AED"].map((currency, index) => (
                    <FormField
                      key={currency}
                      control={planForm.control}
                      name={`pricing.${index}.price` as any}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            {currency} Price
                          </FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              step="0.01"
                              placeholder="0.00"
                              {...field}
                              value={field.value || ""}
                              onChange={(e) => {
                                const value = e.target.value
                                field.onChange(value === "" ? 0 : parseFloat(value) || 0)
                              }}
                            />
                          </FormControl>
                          <p className="text-xs text-muted-foreground">
                            {currency === "USD" && "Default currency"}
                            {currency === "INR" && "Indian Rupee"}
                            {currency === "AED" && "UAE Dirham"}
                          </p>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  ))}
                </div>

                <FormField
                  control={planForm.control}
                  name="billingCycle"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Billing Cycle</FormLabel>
                      <FormControl>
                        <select
                          value={field.value}
                          onChange={(e) => field.onChange(e.target.value)}
                          className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <option value="" disabled>Select cycle</option>
                          <option value="monthly">Monthly</option>
                          <option value="yearly">Yearly</option>
                        </select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* <FormField
                control={planForm.control}
                name="sortOrder"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Sort Order</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={1}
                        step={1}
                        placeholder="1"
                        {...field}
                        value={field.value || ""}
                        onChange={(e) => {
                          const value = e.target.value
                          if (value === "" || value === null || value === undefined) {
                            field.onChange(1)
                          } else {
                            const numValue = parseInt(value)
                            field.onChange(isNaN(numValue) ? 1 : Math.max(1, numValue))
                          }
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              /> */}

              <FormField
                control={planForm.control}
                name="isActive"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4 bg-muted/50">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base font-medium">Active</FormLabel>
                      <div className="text-sm text-muted-foreground">
                        Enable this plan for new subscriptions
                      </div>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        className="data-[state=checked]:bg-primary"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsEditPlanDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isPlanLoading}>
                  {isPlanLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Updating...
                    </>
                  ) : (
                    "Update Plan"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
