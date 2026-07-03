"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { createPlanInputSchema, editPlanInputSchema, type CreatePlanFormData, type EditPlanFormData } from "@/lib/validations/plan.validation"
import { planService, type Plan } from "@/lib/services/plan.service"
import { featureService, type Feature } from "@/lib/services/feature.service"
import { toast } from "sonner"
import { Plus, Edit, Trash2, Loader2, Settings } from "lucide-react"
import { MAX_PLANS } from "@/lib/constants/plans"

export default function PricingPage() {
  const [plans, setPlans] = useState<Plan[]>([])
  const [features, setFeatures] = useState<Feature[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isPlanLoading, setIsPlanLoading] = useState(false)
  const [isCreatePlanDialogOpen, setIsCreatePlanDialogOpen] = useState(false)
  const [isEditPlanDialogOpen, setIsEditPlanDialogOpen] = useState(false)
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null)
  const [deletePlanId, setDeletePlanId] = useState<string | null>(null)
  const [deletePlanDialogOpen, setDeletePlanDialogOpen] = useState(false)
  const [planCounts, setPlanCounts] = useState<Record<string, number>>({})
  const [featureToggleLoading, setFeatureToggleLoading] = useState<Record<string, boolean>>({})
  
  // Plan limits
  const MAX_MONTHLY_PLANS = 3
  const MAX_YEARLY_PLANS = 3
  const MAX_TOTAL_PLANS = 6

  // Helper functions to check plan limits
  const getPlanCounts = (): { monthlyCount: number; yearlyCount: number; totalCount: number } => {
    const monthlyCount = plans.filter(plan => plan.billingCycle === 'monthly').length
    const yearlyCount = plans.filter(plan => plan.billingCycle === 'yearly').length
    const totalCount = plans.length
    return { monthlyCount, yearlyCount, totalCount }
  }

  const canCreatePlan = (billingCycle: 'monthly' | 'yearly'): boolean => {
    const { monthlyCount, yearlyCount, totalCount } = getPlanCounts()
    
    // Check total limit
    if (totalCount >= MAX_TOTAL_PLANS) return false
    
    // Check specific billing cycle limit
    if (billingCycle === 'monthly' && monthlyCount >= MAX_MONTHLY_PLANS) return false
    if (billingCycle === 'yearly' && yearlyCount >= MAX_YEARLY_PLANS) return false
    
    return true
  }

  const getCreateButtonText = (): string => {
    const { monthlyCount, yearlyCount, totalCount } = getPlanCounts()
    
    if (totalCount >= MAX_TOTAL_PLANS) {
      return `Maximum ${MAX_TOTAL_PLANS} plans reached`
    }
    
    if (monthlyCount >= MAX_MONTHLY_PLANS && yearlyCount >= MAX_YEARLY_PLANS) {
      return `Maximum plans reached (${MAX_MONTHLY_PLANS} Monthly + ${MAX_YEARLY_PLANS} Yearly)`
    }
    
    return `Create Plan (${monthlyCount}/${MAX_MONTHLY_PLANS} Monthly, ${yearlyCount}/${MAX_YEARLY_PLANS} Yearly)`
  }

  const planForm = useForm<CreatePlanFormData>({
    resolver: zodResolver(createPlanInputSchema as any),
    mode: "onChange",
    defaultValues: {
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
      marketingDiscountPercent: undefined,
      showMarketingDiscount: false,
    },
  })

  const editPlanForm = useForm<EditPlanFormData>({
    resolver: zodResolver(editPlanInputSchema as any),
    mode: "onChange",
    defaultValues: {
      name: "",
      description: "",
      pricing: [
        { currency: "USD", price: 0 },
        { currency: "INR", price: 0 },
        { currency: "AED", price: 0 },
      ],
      billingCycle: "monthly",
      isActive: true,
      freeTrialMonths: 4,
      marketingDiscountPercent: undefined,
      showMarketingDiscount: false,
    },
  })

  // Unified free trial duration string: "0", "5d", "7d", "14d", "30d", "1m"..."12m"
  const [freeTrialDuration, setFreeTrialDuration] = useState<string>("4m")

  const parseFreeTrialDuration = (val: string): { freeTrialMonths: number; freeTrialDays: number } => {
    if (val === "0") return { freeTrialMonths: 0, freeTrialDays: 0 }
    if (val.endsWith("d")) return { freeTrialMonths: 0, freeTrialDays: parseInt(val) }
    if (val.endsWith("m")) return { freeTrialMonths: parseInt(val), freeTrialDays: 0 }
    return { freeTrialMonths: 0, freeTrialDays: 0 }
  }

  const trialDurationLabel = (val: string) => {
    if (val === "0") return "No Free Trial (Payment Required Immediately)"
    if (val.endsWith("d")) return `${parseInt(val)} Day${parseInt(val) !== 1 ? 's' : ''} Free`
    if (val.endsWith("m")) { const n = parseInt(val); return `${n} Month${n !== 1 ? 's' : ''} Free` }
    return val
  }

  const fetchPlans = useCallback(async () => {
    try {
      const response = await planService.getPlans()

      // Debug: Log the plans data
      console.log("Pricing page - Fetched plans data:", response)

      if (response.success && response.data) {
        setPlans(response.data)
      }
    } catch (error) {
      console.error("Error fetching plans:", error)
    }
  }, [])

  const fetchPlanCounts = useCallback(async () => {
    try {
      const response = await planService.getPlanCounts()
      if (response.success && response.data) {
        const counts: Record<string, number> = {}
        response.data.forEach((planCount) => {
          counts[planCount.planId] = planCount.count
        })
        setPlanCounts(counts)
      }
    } catch (error) {
      console.error("Error fetching plan counts:", error)
    }
  }, [])

  const fetchFeatures = useCallback(async () => {
    try {
      const response = await featureService.getAll({ page: 1, limit: 100 })
      if (response.success && response.data) {
        setFeatures((response.data.data as Feature[]) || [])
      }
    } catch (error) {
      console.error("Error fetching features:", error)
    }
  }, [])

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true)
      await Promise.all([fetchPlans(), fetchFeatures(), fetchPlanCounts()])
      setIsLoading(false)
    }
    loadData()
  }, [fetchPlans, fetchFeatures, fetchPlanCounts])

  // Watch showMarketingDiscount and clear discount percentage when disabled
  useEffect(() => {
    const subscription = planForm.watch((value, { name }) => {
      if (name === 'showMarketingDiscount' && !value.showMarketingDiscount) {
        planForm.setValue('marketingDiscountPercent', undefined)
      }
    })
    return () => subscription.unsubscribe()
  }, [planForm])

  // Watch showMarketingDiscount in edit form and clear discount percentage when disabled
  useEffect(() => {
    const subscription = editPlanForm.watch((value, { name }) => {
      if (name === 'showMarketingDiscount' && !value.showMarketingDiscount) {
        editPlanForm.setValue('marketingDiscountPercent', undefined)
      }
    })
    return () => subscription.unsubscribe()
  }, [editPlanForm])



  const handleCreatePlan = async (data: CreatePlanFormData) => {
    try {
      setIsPlanLoading(true)

      // Check plan limits before creating
      if (!canCreatePlan(data.billingCycle)) {
        const { monthlyCount, yearlyCount, totalCount } = getPlanCounts()
        if (totalCount >= MAX_TOTAL_PLANS) {
          toast.error(`Maximum ${MAX_TOTAL_PLANS} plans allowed (${monthlyCount} Monthly + ${yearlyCount} Yearly)`)
        } else if (data.billingCycle === 'monthly' && monthlyCount >= MAX_MONTHLY_PLANS) {
          toast.error(`Maximum ${MAX_MONTHLY_PLANS} Monthly plans allowed`)
        } else if (data.billingCycle === 'yearly' && yearlyCount >= MAX_YEARLY_PLANS) {
          toast.error(`Maximum ${MAX_YEARLY_PLANS} Yearly plans allowed`)
        }
        return
      }

      // Debug: Log the form data
      console.log("Pricing page - Form data received:", data)
      console.log("Pricing page - Pricing data types:", data.pricing.map(p => ({ currency: p.currency, price: p.price, type: typeof p.price })))

      // Ensure pricing is properly formatted
      const planData = {
        ...data,
        pricing: data.pricing.map(p => ({
          currency: p.currency,
          price: Number(p.price) || 0,
        })),
        sortOrder: Number(data.sortOrder)
      }

      // Debug: Log the processed data
      console.log("Pricing page - Processed plan data:", planData)

      const response = await planService.createPlan(planData)

      // Debug: Log the API response
      console.log("Pricing page - API response:", response)

      if (response.success) {
        toast.success("Plan created successfully")
        planForm.reset()
        setIsCreatePlanDialogOpen(false)
        fetchPlans()
        fetchPlanCounts()
        fetchFeatures() // Add this to refresh features after plan creation
      } else {
        toast.error(response.message || "Failed to create plan")
      }
    } catch (error) {
      console.error("Error creating plan:", error)
      if (error instanceof Error && error.name === 'ZodError') {
        console.error("Zod validation error:", error)
      }
      toast.error("Failed to create plan. Please try again.")
    } finally {
      setIsPlanLoading(false)
    }
  }

  const handleEditPlan = (plan: Plan) => {
    setEditingPlan(plan)

    // Debug: Log the plan data
    console.log("Edit plan - Plan data:", plan)
    console.log("Edit plan - Plan pricing:", plan.pricing)

    // Convert plan pricing to form format
    const pricing = [
      { currency: "USD" as const, price: plan.pricing?.find(p => p.currency === "USD")?.price || 0 },
      { currency: "INR" as const, price: plan.pricing?.find(p => p.currency === "INR")?.price || 0 },
      { currency: "AED" as const, price: plan.pricing?.find(p => p.currency === "AED")?.price || 0 },
    ]

    // Debug: Log the converted pricing
    console.log("Edit plan - Converted pricing:", pricing)

    // Initialise unified trial duration string from plan data
    const planAny = plan as any
    if (planAny.freeTrialDays > 0) {
      setFreeTrialDuration(`${planAny.freeTrialDays}d`)
    } else if ((plan.freeTrialMonths ?? 0) > 0) {
      setFreeTrialDuration(`${plan.freeTrialMonths}m`)
    } else {
      setFreeTrialDuration("0")
    }

    editPlanForm.reset({
      name: plan.name,
      description: plan.description || "",
      pricing: pricing,
      billingCycle: plan.billingCycle as "monthly" | "yearly",
      isActive: plan.isActive,
      freeTrialMonths: plan.freeTrialMonths ?? 4,
      marketingDiscountPercent: plan.marketingDiscountPercent,
      showMarketingDiscount: plan.showMarketingDiscount,
    } as EditPlanFormData)
    setIsEditPlanDialogOpen(true)
  }

  const handleEditPlanDialogClose = () => {
    setIsEditPlanDialogOpen(false)
    setEditingPlan(null)
    // Reset form to default values when closing edit dialog
    editPlanForm.reset({
      name: "",
      description: "",
      pricing: [
        { currency: "USD", price: 0 },
        { currency: "INR", price: 0 },
        { currency: "AED", price: 0 },
      ],
      billingCycle: "monthly",
      isActive: true,
      freeTrialMonths: 4,
      marketingDiscountPercent: undefined,
      showMarketingDiscount: false,
    })
  }

  const handleCreatePlanDialogOpen = () => {
    // Reset form to default values when opening create dialog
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
      marketingDiscountPercent: undefined,
      showMarketingDiscount: false,
    })
    setIsCreatePlanDialogOpen(true)
  }

  const handleUpdatePlan = async (data: EditPlanFormData) => {
    if (!editingPlan) return

    try {
      setIsPlanLoading(true)

      const { freeTrialMonths: trialMonths, freeTrialDays: trialDays } = parseFreeTrialDuration(freeTrialDuration)

      // Ensure pricing is properly formatted
      const planData = {
        ...data,
        pricing: data.pricing.map(p => ({
          currency: p.currency,
          price: Number(p.price) || 0,
        })),
        freeTrialMonths: trialMonths,
        freeTrialDays: trialDays,
        sortOrder: editingPlan.sortOrder,
      }

      const response = await planService.updatePlan(editingPlan.id, planData)
      if (response.success) {
        toast.success("Plan updated successfully")
        handleEditPlanDialogClose()
        fetchPlans()
        fetchPlanCounts()
        fetchFeatures() // Add this to refresh features after plan update
      } else {
        toast.error(response.message || "Failed to update plan")
      }
    } catch (error) {
      console.error("Error updating plan:", error)
      if (error instanceof Error && error.name === 'ZodError') {
        console.error("Zod validation error:", error)
      }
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
        fetchPlanCounts()
        fetchFeatures() // Add this to refresh features after plan deletion
      }
    } catch (error) {
      console.error("Error deleting plan:", error)
    } finally {
      setIsPlanLoading(false)
      setDeletePlanId(null)
      setDeletePlanDialogOpen(false)
    }
  }

  const handleDeletePlanClick = (planId: string) => {
    setDeletePlanId(planId)
    setDeletePlanDialogOpen(true)
  }

  const handleFeatureToggle = async (planId: string, featureId: string, enabled: boolean) => {
    const toggleKey = `${planId}-${featureId}`

    try {
      // Set loading state for this specific toggle
      setFeatureToggleLoading(prev => ({ ...prev, [toggleKey]: true }))

      // Find the plan to get its name
      const plan = plans.find(p => p.id === planId)
      if (!plan) {
        toast.error("Plan not found")
        return
      }

      // Find the feature to get its current state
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
        currentPlanData[p.name] = false
        currentLimitData[p.name] = null
      })

      // Set values from featurePlans relationships
      if (feature.featurePlans) {
        feature.featurePlans.forEach((fp) => {
          currentPlanData[fp.plan.name] = true
          currentLimitData[fp.plan.name] = fp.limit || null
        })
      }

      // Update the specific plan
      currentPlanData[plan.name] = enabled

      // Call the edit feature API
      const response = await featureService.editFeature(featureId, {
        name: feature.name,
        description: feature.description,
        plans: currentPlanData,
        limits: currentLimitData,
      })

      if (response.success) {
        toast.success(`Feature ${enabled ? 'enabled' : 'disabled'} for ${plan.name} plan`)
        // Refresh features to update the UI
        fetchFeatures()
      } else {
        toast.error(response.message || "Failed to update feature")
      }
    } catch (error) {
      console.error("Error toggling feature:", error)
      toast.error("Failed to update feature")
    } finally {
      // Clear loading state
      setFeatureToggleLoading(prev => ({ ...prev, [toggleKey]: false }))
    }
  }

  const getPlanFeatures = (plan: Plan) => {
    // Filter features based on plan availability using featurePlans
    return features.filter((feature) => {
      if (!feature.enabled) return false
      return feature.featurePlans?.some((fp) => 
        fp.plan.name === plan.name && fp.plan.billingCycle === plan.billingCycle
      ) || false
    })
  }

  const getFeatureLimit = (plan: Plan, feature: Feature) => {
    // Get the limit from the featurePlans relationship
    const planRelationship = feature.featurePlans?.find(
      (fp) => fp.plan.name === plan.name && fp.plan.billingCycle === plan.billingCycle
    )
    return planRelationship?.limit || null
  }

  const isFeatureEnabledForPlan = (plan: Plan, feature: Feature) => {
    return feature.featurePlans?.some((fp) => 
      fp.plan.name === plan.name && fp.plan.billingCycle === plan.billingCycle
    ) || false
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p>Loading pricing plans...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-6">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold">Pricing Management</h1>
          <p className="text-muted-foreground mt-2">
            Configure subscription plans, pricing, and feature availability for your SaaS platform.
          </p>
          <div className="mt-3 flex gap-4 text-sm">
            <div className="flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${getPlanCounts().monthlyCount >= MAX_MONTHLY_PLANS ? 'bg-red-500' : 'bg-green-500'}`}></div>
              <span>Monthly: {getPlanCounts().monthlyCount}/{MAX_MONTHLY_PLANS}</span>
            </div>
            <div className="flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${getPlanCounts().yearlyCount >= MAX_YEARLY_PLANS ? 'bg-red-500' : 'bg-green-500'}`}></div>
              <span>Yearly: {getPlanCounts().yearlyCount}/{MAX_YEARLY_PLANS}</span>
            </div>
            <div className="flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${getPlanCounts().totalCount >= MAX_TOTAL_PLANS ? 'bg-red-500' : 'bg-blue-500'}`}></div>
              <span>Total: {getPlanCounts().totalCount}/{MAX_TOTAL_PLANS}</span>
            </div>
          </div>
        </div>
        <Dialog open={isCreatePlanDialogOpen} onOpenChange={(open) => {
          if (open) {
            handleCreatePlanDialogOpen()
          } else {
            setIsCreatePlanDialogOpen(false)
          }
        }}>
          <DialogTrigger asChild>
            <Button 
              onClick={handleCreatePlanDialogOpen} 
              disabled={!canCreatePlan('monthly') && !canCreatePlan('yearly')}
              title={"Create Plan"}
            >
              <Plus className="h-4 w-4" />
              Create Plan
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto my-4">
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
                        <Textarea placeholder="Describe what this plan includes..." {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="space-y-4">
                  <Label className="text-base font-medium">Pricing</Label>
                  <div className="grid grid-cols-1 gap-4">
                    {planForm.watch('pricing').map((_, index) => {
                      const currency = planForm.watch(`pricing.${index}.currency`)
                      return (
                        <FormField
                          key={currency}
                          control={planForm.control}
                          name={`pricing.${index}.price` as any}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>
                                {currency} Price
                                {currency === "USD" && " (Default)"}
                              </FormLabel>
                              <FormControl>
                                <Input
                                  type="number"
                                  min={0}
                                  step={0.01}
                                  placeholder="0.00"
                                  {...field}
                                  value={field.value || ""}
                                  onChange={(e) => {
                                    const value = e.target.value
                                    const numValue = value === "" ? 0 : parseFloat(value) || 0
                                    field.onChange(numValue)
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
                      )
                    })}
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
                            <option 
                              value="monthly" 
                              disabled={getPlanCounts().monthlyCount >= MAX_MONTHLY_PLANS}
                            >
                              Monthly {getPlanCounts().monthlyCount >= MAX_MONTHLY_PLANS ? `(Max ${MAX_MONTHLY_PLANS} reached)` : ''}
                            </option>
                            <option 
                              value="yearly" 
                              disabled={getPlanCounts().yearlyCount >= MAX_YEARLY_PLANS}
                            >
                              Yearly {getPlanCounts().yearlyCount >= MAX_YEARLY_PLANS ? `(Max ${MAX_YEARLY_PLANS} reached)` : ''}
                            </option>
                          </select>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

               

                {/* Marketing Discount Fields */}
                <div className="space-y-4">
                  <div>
                    <Label className="text-base font-medium">Marketing Discount</Label>
                    <p className="text-sm text-muted-foreground mb-4">
                      Configure fake discount display for marketing purposes. No actual discount will be applied.
                    </p>
                  </div>

                  <FormField
                    control={planForm.control}
                    name="showMarketingDiscount"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4 bg-muted/50">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base font-medium">Show Marketing Discount</FormLabel>
                          <div className="text-sm text-muted-foreground">
                            Enable fake discount display on pricing page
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

                  <FormField
                    control={planForm.control}
                    name="marketingDiscountPercent"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Discount Percentage</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            min={0}
                            max={100}
                            step={0.01}
                            placeholder="e.g., 14.29 for 14% OFF"
                            disabled={!planForm.watch('showMarketingDiscount')}
                            value={field.value === undefined ? "" : field.value.toString()}
                            onChange={(e) => {
                              const value = e.target.value
                              if (value === "") {
                                field.onChange(undefined)
                              } else {
                                const numValue = parseFloat(value)
                                if (!isNaN(numValue)) {
                                  field.onChange(numValue)
                                }
                              }
                            }}
                            onBlur={(e) => {
                              const value = e.target.value
                              if (value === "") {
                                field.onChange(undefined)
                              }
                            }}
                          />
                        </FormControl>
                      <p className="text-xs text-muted-foreground">
                        {planForm.watch('showMarketingDiscount') 
                          ? "Enter discount percentage (0-100). Original price will be calculated automatically."
                          : "Enable 'Show Marketing Discount' to enter discount percentage."
                        }
                      </p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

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
                  <Button 
                    type="submit" 
                    disabled={isPlanLoading || !canCreatePlan(planForm.watch('billingCycle'))}
                    title={!canCreatePlan(planForm.watch('billingCycle')) ? getCreateButtonText() : ""}
                  >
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
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[...plans].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)).map((plan) => (
          <Card key={plan.id} className="relative">
            <CardHeader className="pb-4">
              <div className="flex justify-between items-start">
                <div>
                  <CardTitle className="text-xl">{plan.name.charAt(0).toUpperCase() + plan.name.slice(1)}</CardTitle>
                  <CardDescription className="mt-2">
                    {plan.pricing && plan.pricing.length > 0 ? (
                      <div className="space-y-1">
                        {plan.pricing.map((pricing) => (
                          <div key={pricing.currency} className="text-sm">
                            {pricing.currency} {pricing.price}/{plan.billingCycle}
                          </div>
                        ))}
                      </div>
                    ) : plan.pricing && plan.pricing.length > 0 ? (
                      <div className="text-sm">
                        {plan.pricing[0].currency} {plan.pricing[0].price}/{plan.billingCycle}
                      </div>
                    ) : (
                      'Free'
                    )}
                  </CardDescription>
                  <p className="text-sm text-muted-foreground mt-1">{plan.description}</p>
                  {plan.showMarketingDiscount && plan.marketingDiscountPercent && (
                    <Badge variant="destructive" className="mt-2 w-fit">
                      {plan.marketingDiscountPercent}% OFF
                    </Badge>
                  )}
                  {(() => {
                    const planAny = plan as any
                    if (planAny.freeTrialDays > 0) {
                      return <Badge variant="secondary" className="mt-1 w-fit">{planAny.freeTrialDays} Day{planAny.freeTrialDays !== 1 ? 's' : ''} Free Trial</Badge>
                    }
                    if ((plan.freeTrialMonths ?? 0) > 0) {
                      const m = plan.freeTrialMonths!
                      return <Badge variant="secondary" className="mt-1 w-fit">{m} Month{m !== 1 ? 's' : ''} Free Trial</Badge>
                    }
                    return <Badge variant="outline" className="mt-1 w-fit text-muted-foreground">No Free Trial</Badge>
                  })()}
                </div>
                <div className="flex gap-2">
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
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {getPlanFeatures(plan).map((feature: any) => (
                  <div key={feature.id} className="flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <div className="flex flex-col min-w-0 flex-1">
                        <span className="text-sm font-medium truncate">{feature.name}</span>
                        {/* <Badge variant="outline" className="text-xs w-fit mt-1">
                          {feature.module || 'No Module'}
                        </Badge> */}
                      </div>
                      {getFeatureLimit(plan, feature) && (
                        <Badge variant="secondary" className="text-xs whitespace-nowrap max-w-20 truncate flex-shrink-0" title={getFeatureLimit(plan, feature) ?? undefined}>
                          {(() => {
                            const limit = getFeatureLimit(plan, feature)
                            return limit && limit.length > 10 ? `${limit.substring(0, 10)}...` : limit
                          })()}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {featureToggleLoading[`${plan.id}-${feature.id}`] && (
                        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                      )}
                      <Switch
                        checked={isFeatureEnabledForPlan(plan, feature)}
                        onCheckedChange={(enabled) => handleFeatureToggle(plan.id, feature.id, enabled)}
                        disabled={featureToggleLoading[`${plan.id}-${feature.id}`]}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Plan Statistics Section */}
      <div className="mt-8">
        <h3 className="text-lg font-semibold mb-4">Plan Statistics</h3>
        <p className="text-sm text-muted-foreground mb-6">Current subscription distribution across your platform</p>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...plans].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)).map((plan) => (
            <Card key={plan.id}>
              <CardContent className="p-6">
                <div className="text-center">
                  <div className="text-3xl font-bold text-primary mb-2">
                    {planCounts[plan.id] || 0}
                  </div>
                  <div className="text-sm font-medium text-muted-foreground">
                    {plan.name.charAt(0).toUpperCase() + plan.name.slice(1)} Plan
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {plan.pricing && plan.pricing.length > 0 ? (
                      <div className="space-y-1">
                        {plan.pricing.map((pricing) => (
                          <div key={pricing.currency}>
                            {pricing.currency} {pricing.price}/{plan.billingCycle}
                          </div>
                        ))}
                      </div>
                    ) : plan.pricing && plan.pricing.length > 0 ? (
                      <div>
                        {plan.pricing[0].currency} {plan.pricing[0].price}/{plan.billingCycle}
                      </div>
                    ) : (
                      'Free'
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Edit Plan Dialog */}
      <Dialog open={isEditPlanDialogOpen} onOpenChange={(open) => {
        if (!open) {
          handleEditPlanDialogClose()
        }
      }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto my-4">
          <DialogHeader>
            <DialogTitle>Edit Plan</DialogTitle>
            <DialogDescription>
              Update the plan details and configuration.
            </DialogDescription>
          </DialogHeader>
          <Form {...editPlanForm}>
            <form onSubmit={editPlanForm.handleSubmit(handleUpdatePlan)} className="space-y-4">
              <FormField
                control={editPlanForm.control}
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
                control={editPlanForm.control}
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
                  <Label className="text-base font-medium">Pricing (Multiple Currencies)  </Label>
                  <p className="text-sm text-muted-foreground mb-4">
                    Set prices for different currencies. USD is the default currency.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {["USD", "INR", "AED"].map((currency, index) => (
                    <FormField
                      key={currency}
                      control={editPlanForm.control}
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
                              value={field.value || ""}
                              onChange={(e) => {
                                const value = e.target.value
                                const numValue = value === "" ? 0 : parseFloat(value) || 0
                                field.onChange(numValue)
                              }}
                              onBlur={(e) => {
                                const value = e.target.value
                                const numValue = value === "" ? 0 : parseFloat(value) || 0
                                field.onChange(numValue)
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
                  control={editPlanForm.control}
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

              {/* Free Trial Duration */}
              <div className="space-y-4">
                <div>
                  <Label className="text-base font-medium">Free Trial Configuration</Label>
                  <p className="text-sm text-muted-foreground mb-4">
                    Configure free trial duration for new {editingPlan?.name ? editingPlan.name.charAt(0).toUpperCase() + editingPlan.name.slice(1) : ''} Plan users. This applies to new signups only.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label>Free Trial Duration</Label>
                  <select
                    value={freeTrialDuration}
                    onChange={(e) => setFreeTrialDuration(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="0">No Free Trial (Payment Required Immediately)</option>
                    <optgroup label="Days">
                      <option value="5d">5 Days Free</option>
                      <option value="7d">7 Days Free</option>
                      <option value="14d">14 Days Free</option>
                      <option value="30d">30 Days Free</option>
                    </optgroup>
                    <optgroup label="Months">
                      <option value="1m">1 Month Free</option>
                      <option value="2m">2 Months Free</option>
                      <option value="3m">3 Months Free</option>
                      <option value="4m">4 Months Free</option>
                      <option value="5m">5 Months Free</option>
                      <option value="6m">6 Months Free</option>
                      <option value="7m">7 Months Free</option>
                      <option value="8m">8 Months Free</option>
                      <option value="9m">9 Months Free</option>
                      <option value="10m">10 Months Free</option>
                      <option value="11m">11 Months Free</option>
                      <option value="12m">12 Months Free (Maximum)</option>
                    </optgroup>
                  </select>
                  <p className="text-xs text-muted-foreground">
                    {freeTrialDuration === "0"
                      ? "New users must pay immediately upon signup"
                      : `New users get ${trialDurationLabel(freeTrialDuration)} of free ${editingPlan?.name ? editingPlan.name.charAt(0).toUpperCase() + editingPlan.name.slice(1) : ''} Plan access`
                    }
                  </p>
                </div>
              </div>

              {/* Marketing Discount Fields */}
              <div className="space-y-4">
                <div>
                  <Label className="text-base font-medium">Marketing Discount</Label>
                  <p className="text-sm text-muted-foreground mb-4">
                    Configure fake discount display for marketing purposes. No actual discount will be applied.
                  </p>
                </div>

                <FormField
                  control={editPlanForm.control}
                  name="showMarketingDiscount"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4 bg-muted/50">
                      <div className="space-y-0.5">
                        <FormLabel className="text-base font-medium">Show Marketing Discount</FormLabel>
                        <div className="text-sm text-muted-foreground">
                          Enable fake discount display on pricing page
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

                <FormField
                  control={editPlanForm.control}
                  name="marketingDiscountPercent"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Discount Percentage</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          step={0.01}
                          placeholder="e.g., 14.29 for 14% OFF"
                          disabled={!editPlanForm.watch('showMarketingDiscount')}
                          value={field.value !== undefined && field.value !== null ? String(field.value) : ""}
                          onChange={(e) => {
                            const value = e.target.value
                            if (value === "") {
                              field.onChange("")
                            } else {
                              const numValue = parseFloat(value)
                              if (!isNaN(numValue)) {
                                field.onChange(numValue)
                              }
                            }
                          }}
                          onBlur={(e) => {
                            const value = e.target.value
                            if (value === "") {
                              field.onChange("")
                            }
                          }}
                        />
                      </FormControl>
                      <p className="text-xs text-muted-foreground">
                        {editPlanForm.watch('showMarketingDiscount') 
                          ? "Enter discount percentage (0-100). Original price will be calculated automatically."
                          : "Enable 'Show Marketing Discount' to enter discount percentage."
                        }
                      </p>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={editPlanForm.control}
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
                <Button type="button" variant="outline" onClick={handleEditPlanDialogClose}>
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

      {/* Delete Plan Confirmation Dialog */}
      <Dialog open={deletePlanDialogOpen} onOpenChange={setDeletePlanDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto my-4">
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
    </div>
  )
}