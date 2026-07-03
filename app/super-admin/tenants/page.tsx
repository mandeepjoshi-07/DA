"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import {
  Plus,
  Search,
  MoreHorizontal,
  Eye,
  Edit,
  Trash2,
  Building2,
  Users,
  DollarSign,
  UserCheck,
  Ban,
  LogIn,
  Mail,
  X,
} from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Label } from "@/components/ui/label"

import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "sonner"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { tenantService, type Tenant } from "@/lib/services/tenant.service"
import {
  createTenantSchema,
  updateTenantSchema,
  type CreateTenantFormData,
  type UpdateTenantFormData,
} from "@/lib/validations/tenant.validation"
import { LoadingSkeleton } from "@/components/ui/loading-skeleton"
import { EmptyState } from "@/components/ui/empty-state"
import { DatePicker } from "@/components/ui/date-picker"

export default function TenantsManagementPage() {
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [planFilter, setPlanFilter] = useState("all")
  const [isAddTenantOpen, setIsAddTenantOpen] = useState(false)
  const [isEditTenantOpen, setIsEditTenantOpen] = useState(false)
  const [isViewTenantOpen, setIsViewTenantOpen] = useState(false)
  const [selectedTenant, setSelectedTenant] = useState<Tenant | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isInitialLoading, setIsInitialLoading] = useState(true)
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [isImpactLoading, setIsImpactLoading] = useState(false)
  const [tenantImpact, setTenantImpact] = useState<any>(null)
  const [availablePlans, setAvailablePlans] = useState<any[]>([])
  const [userLimitByPlan, setUserLimitByPlan] = useState<Record<string, number>>({})
  const [editPlanId, setEditPlanId] = useState<string>("")
  const [editFreeTrialDays, setEditFreeTrialDays] = useState<string>("none")

  // Form for creating tenant
  const createForm = useForm<CreateTenantFormData>({
    resolver: zodResolver(createTenantSchema as any),
    defaultValues: {
      companyName: "",
      ownerName: "",
      email: "",
      phone: "",
      address: "",
      plan: "Starter",
      users: 1,
      billingCycle: "Monthly",
    },
  })

  // Form for editing tenant
  const editForm = useForm<UpdateTenantFormData>({
    resolver: zodResolver(updateTenantSchema as any),
    defaultValues: {
      companyName: "",
      ownerName: "",
      email: "",
      phone: "",
      address: "",
      plan: "Starter",
      users: 1,
      billingCycle: "Monthly",
    },
  })

  useEffect(() => {
    fetchTenants()
    fetchPlans()
    fetchUserLimits()
  }, [])

  const fetchPlans = async () => {
    try {
      const res = await fetch("/api/super-admin/plans", {
        headers: { Authorization: `Bearer ${localStorage.getItem("authToken")}` },
      })
      if (res.ok) {
        const data = await res.json()
        setAvailablePlans(Array.isArray(data) ? data.filter((p: any) => p.isActive) : [])
      }
    } catch {
      // non-critical — dropdown falls back gracefully
    }
  }

  const fetchUserLimits = async () => {
    try {
      const res = await fetch("/api/super-admin/features?limit=100", {
        headers: { Authorization: `Bearer ${localStorage.getItem("authToken")}` },
      })
      if (!res.ok) return
      const data = await res.json()
      const features: any[] = data.data || []
      // Find feature with SUPPLIERS module (used for per-plan user limits in tenant management)
      const mgmtFeature = features.find((f: any) => f.module === "SUPPLIERS")
      if (!mgmtFeature) return
      const limits: Record<string, number> = {}
      mgmtFeature.featurePlans?.forEach((fp: any) => {
        const planDisplayName = fp.plan?.displayName || fp.plan?.name
        const limitVal = fp.limit ? parseInt(fp.limit) : NaN
        if (planDisplayName && !isNaN(limitVal) && limitVal > 0) {
          // For plans with same displayName (monthly+yearly), take the max
          limits[planDisplayName] = Math.max(limits[planDisplayName] || 0, limitVal)
        }
      })
      setUserLimitByPlan(limits)
    } catch {
      // non-critical — falls back to defaults
    }
  }

  const fetchTenants = async () => {
    try {
      setIsLoading(true)
      const response = await tenantService.getTenants()

      if (response.success && response.data) {
        setTenants(response.data)
      } else {
        throw new Error(response.message || "Failed to fetch tenants")
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to fetch tenants")
    } finally {
      setIsLoading(false)
      setIsInitialLoading(false)
    }
  }

  const handleCreateTenant = async (data: CreateTenantFormData) => {
    try {
      setIsLoading(true)
      const response = await tenantService.createTenant(data as any, { suppressErrorToast: true })

      if (response.success) {
        toast.success(`Tenant ${data.companyName} has been created successfully`)
        createForm.reset()
        setIsAddTenantOpen(false)
        fetchTenants()
      } else {
        toast.error(response.message || "Failed to create tenant")
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to create tenant")
    } finally {
      setIsLoading(false)
    }
  }

  const handleEditTenant = async (data: UpdateTenantFormData) => {
    if (!selectedTenant) return

    try {
      setIsLoading(true)
      const payload: any = { ...data }
      if (editFreeTrialDays !== "none") payload.freeTrialOption = editFreeTrialDays
      const response = await tenantService.updateTenant(selectedTenant.id, payload)

      if (response.success) {
        toast.success("Tenant updated successfully")
        editForm.reset()
        setEditFreeTrialDays("none")
        setIsEditTenantOpen(false)
        setSelectedTenant(null)
        fetchTenants()
      } else {
        toast.error(response.message || "Failed to update tenant")
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to update tenant")
    } finally {
      setIsLoading(false)
    }
  }

  const handleStatusChange = async (tenantId: string, newStatus: "Active" | "Suspended") => {
    try {
      setIsLoading(true)
      const response = await tenantService.updateTenantStatus(tenantId, newStatus)

      if (response.success) {
        toast.success(`Tenant ${newStatus.toLowerCase()} successfully`)
        fetchTenants()
      } else {
        toast.error(response.message || "Failed to update tenant status")
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to update tenant status")
    } finally {
      setIsLoading(false)
    }
  }

  const handleDeleteTenant = async (tenantId: string) => {
    try {
      setIsLoading(true)
      const response = await tenantService.deleteTenant(tenantId, { suppressErrorToast: true })

      if (response.success) {
        toast.success("Tenant deleted successfully")
        setTenantImpact(null)
        fetchTenants()
      } else {
        toast.error(response.message || "Failed to delete tenant")
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to delete tenant")
    } finally {
      setIsLoading(false)
    }
  }

  const handleGetImpact = async (tenant: Tenant) => {
    try {
      setSelectedTenant(tenant)
      setIsImpactLoading(true)
      setTenantImpact(null)
      const response = await tenantService.getTenantImpact(tenant.id)
      if (response.success) {
        setTenantImpact(response?.data?.data)
      } else {
        toast.error(response.message || "Failed to fetch deletion impact")
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to fetch deletion impact")
    } finally {
      setIsImpactLoading(false)
    }
  }

  const handleLoginAsTenant = async (tenant: Tenant) => {
    try {
      // Get token for tenant login (same window, logout super admin first)
      const response = await fetch(`/api/super-admin/tenants/${tenant.id}/impersonate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      const data = await response.json()

      console.log('Login as tenant response:', {
        success: data.success,
        userRole: data.data?.user?.role,
        userEmail: data.data?.user?.email,
        hasToken: !!data.data?.token
      })

      if (data.success && data.data?.token) {
        const { token, user: userData } = data.data

        // Clear super admin's session first (logout super admin)
        localStorage.removeItem('authToken')
        localStorage.removeItem('user')
        document.cookie = 'authToken=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;'

        // Set tenant's token and user data (login as tenant)
        localStorage.setItem('authToken', token)
        localStorage.setItem('user', JSON.stringify({
          ...userData,
          company: userData.company || null
        }))

        // Set tenant's cookie for middleware access
        document.cookie = `authToken=${token}; path=/; max-age=${7 * 24 * 60 * 60}; SameSite=Lax`

        toast.success(`Logged in as ${tenant.companyName}`)

        // Determine redirect path based on tenant role
        const normalizedRole = userData.role?.toLowerCase() || ''
        let redirectPath = '/dashboard' // Default for tenant users (admin, owner, etc.)

        if (normalizedRole === 'super-admin' || normalizedRole === 'super_admin') {
          redirectPath = '/super-admin/dashboard'
        } else if (normalizedRole === 'blogger') {
          redirectPath = '/blogger/dashboard'
        } else {
          // For tenant users (admin, owner, worker, etc.), check status
          if (!userData.isActive) {
            redirectPath = '/pricing'
          } else if (!userData.company?.onboardingCompleted) {
            redirectPath = '/onboarding'
          } else {
            redirectPath = '/dashboard' // Tenant admin panel
          }
        }

        // Redirect to tenant dashboard in the same window
        window.location.href = redirectPath
      } else {
        toast.error(data.error || "Failed to login as tenant")
      }
    } catch (error: any) {
      console.error("Login as tenant error:", error)
      toast.error(error.message || "Failed to login as tenant")
    }
  }

  const handleSendEmail = async (tenant: Tenant) => {
    try {
      const response = await tenantService.sendEmail(tenant.id, "Welcome", "Welcome to our platform!")
      if (response.success) {
        toast.success(`Email sent to ${tenant.email}`)
      } else {
        toast.error(response.message || "Failed to send email")
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to send email")
    }
  }

  const openEditDialog = (tenant: Tenant) => {
    setSelectedTenant(tenant)
    // Find the plan entry that matches both name and billing cycle so the correct
    // monthly vs annual variant is pre-selected in the dropdown
    const bc = tenant.billingCycle?.toLowerCase() || ""
    const normalizedTenantCycle = bc.includes("year") || bc === "annual" ? "Annual" : "Monthly"
    const matchingPlan =
      availablePlans.find((p) => {
        const pCycle = p.billingCycle?.toLowerCase().includes("year") ? "Annual" : "Monthly"
        return p.name === tenant.plan && pCycle === normalizedTenantCycle
      }) ?? availablePlans.find((p) => p.name === tenant.plan)
    setEditPlanId(matchingPlan?.id ?? "")
    setEditFreeTrialDays("none")
    editForm.reset({
      companyName: tenant.companyName,
      ownerName: tenant.ownerName,
      email: tenant.email,
      phone: tenant.phone,
      address: tenant.address,
      plan: tenant.plan as any,
      users: tenant.users,
      billingCycle: normalizedTenantCycle as any,
      userLimit: tenant.userLimit ?? (
        tenant.plan === "Professional"
          ? (userLimitByPlan["Professional"] ?? 10)
          : tenant.plan === "Enterprise"
          ? (userLimitByPlan["Enterprise"] ?? 50)
          : null
      ),
      nextBillingDate: tenant.nextBilling ?? null,
      status: (tenant.status as any) ?? "Active",
    })
    setIsEditTenantOpen(true)
  }

  const openViewDialog = (tenant: Tenant) => {
    setSelectedTenant(tenant)
    setIsViewTenantOpen(true)
  }

  const clearFilters = () => {
    setSearchTerm("")
    setStatusFilter("all")
    setPlanFilter("all")
  }

  const hasActiveFilters = searchTerm || statusFilter !== "all" || planFilter !== "all"

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Active":
        return "default"
      case "Trial":
        return "secondary"
      case "Suspended":
        return "destructive"
      case "Pending":
        return "outline"
      default:
        return "outline"
    }
  }

  const getPlanColor = (plan: string) => {
    switch (plan) {
      case "Enterprise":
        return "bg-purple-100 text-purple-800"
      case "Professional":
        return "bg-blue-100 text-blue-800"
      case "Starter":
        return "bg-gray-100 text-gray-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  const filteredTenants = tenants.filter((tenant) => {
    const matchesSearch =
      tenant.companyName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tenant.ownerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tenant.email.toLowerCase().includes(searchTerm.toLowerCase())

    const matchesStatus = statusFilter === "all" || tenant.status.toLowerCase() === statusFilter.toLowerCase()
    const matchesPlan = planFilter === "all" || tenant.plan.toLowerCase() === planFilter.toLowerCase()

    return matchesSearch && matchesStatus && matchesPlan
  })

  const totalRevenue = tenants.reduce((sum, tenant) => sum + tenant.monthlyRevenue, 0)
  const activeTenants = tenants.filter((t) => t.status === "Active").length
  const totalUsers = tenants.reduce((sum, tenant) => sum + tenant.users, 0)
  const trialTenants = tenants.filter((t) => t.status === "Trial").length

  if (isInitialLoading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Tenant Management</h1>
            <p className="text-muted-foreground">Manage all companies using your Duct Architect platform.</p>
          </div>
        </div>
        <LoadingSkeleton rows={4} />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Tenant Management</h1>
          <p className="text-muted-foreground">Manage all companies using your Duct Architect platform.</p>
        </div>
        <Dialog open={isAddTenantOpen} onOpenChange={setIsAddTenantOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add Tenant
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[800px] w-[90vw] flex flex-col max-h-[90vh] overflow-hidden">
            <DialogHeader className="shrink-0">
              <DialogTitle>Add New Tenant</DialogTitle>
              <DialogDescription>
                Create a new tenant account for a company to use the Duct Architect platform.
              </DialogDescription>
            </DialogHeader>
            <Form {...createForm}>
              <form onSubmit={createForm.handleSubmit(handleCreateTenant)} className="flex flex-col min-h-0 flex-1 overflow-hidden">
              <div className="no-scrollbar overflow-y-auto flex-1 px-1" style={{ scrollbarWidth: "none", msOverflowStyle: "none" } as React.CSSProperties}>
              <div className="space-y-4 py-1">
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={createForm.control}
                    name="companyName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Company Name <span className="text-red-500">*</span></FormLabel>
                        <FormControl>
                          <Input placeholder="Enter company name" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={createForm.control}
                    name="ownerName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Owner Name <span className="text-red-500">*</span></FormLabel>
                        <FormControl>
                          <Input placeholder="Enter owner's full name" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={createForm.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email Address <span className="text-red-500">*</span></FormLabel>
                        <FormControl>
                          <Input type="email" placeholder="owner@company.com" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={createForm.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Phone Number <span className="text-red-500">*</span></FormLabel>
                        <FormControl>
                          <Input placeholder="(555) 123-4567" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={createForm.control}
                  name="address"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Business Address</FormLabel>
                      <FormControl>
                        <Textarea placeholder="Enter complete business address" rows={2} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid grid-cols-4 gap-4">
                  <div className="col-span-2">
                    <FormField
                      control={createForm.control}
                      name="plan"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Subscription Plan <span className="text-red-500">*</span></FormLabel>
                          <FormControl>
                            <select
                              value={field.value}
                              onChange={(e) => field.onChange(e.target.value)}
                              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <option value="" disabled>Select a plan</option>
                              {availablePlans.length > 0 ? (
                                availablePlans.map((p: any) => {
                                  const inrPrice = p.pricing?.find((pr: any) => pr.currency === "INR")
                                  const label = inrPrice
                                    ? `${p.name} (₹${inrPrice.price}/${p.billingCycle?.toLowerCase().includes("year") ? "year" : "month"})`
                                    : p.name
                                  return (
                                    <option key={p.id} value={p.name}>{label}</option>
                                  )
                                })
                              ) : (
                                <>
                                  <option value="Starter">Starter (Free)</option>
                                  <option value="Professional">Professional</option>
                                  <option value="Enterprise">Enterprise</option>
                                </>
                              )}
                            </select>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <div className="col-span-1">
                    <FormField
                      control={createForm.control}
                      name="users"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Initial Users</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              min="1"
                              max="50"
                              {...field}
                              onChange={(e) => field.onChange(Number(e.target.value))}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <div className="col-span-1">
                    <FormField
                      control={createForm.control}
                      name="billingCycle"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Billing Cycle</FormLabel>
                          <FormControl>
                            <select
                              value={field.value}
                              onChange={(e) => field.onChange(e.target.value)}
                              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <option value="" disabled>Select cycle</option>
                              <option value="Monthly">Monthly</option>
                              <option value="Annual">Annual</option>
                            </select>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
              </div>
              </div>
              <DialogFooter className="pt-4 border-t mt-2 shrink-0">
                  <Button type="button" variant="outline" onClick={() => setIsAddTenantOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isLoading}>
                    {isLoading ? "Creating..." : "Create Tenant"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Tenant Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Building2 className="h-4 w-4" />
              Total Tenants
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{tenants.length}</div>
            <p className="text-xs text-muted-foreground">
              {activeTenants} active, {trialTenants} trial
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <DollarSign className="h-4 w-4" />
              Monthly Revenue
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">${totalRevenue.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">Recurring revenue</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Users className="h-4 w-4" />
              Total Users
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalUsers}</div>
            <p className="text-xs text-muted-foreground">Across all tenants</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Avg Users/Tenant</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{tenants.length > 0 ? Math.round(totalUsers / tenants.length) : 0}</div>
            <p className="text-xs text-muted-foreground">Per company</p>
          </CardContent>
        </Card>
      </div>

      {/* Search and Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex gap-4 items-center">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search tenants, owners, or emails..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-[150px] flex h-10 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50">
              <option value="all">All Status</option>
              <option value="Active">Active</option>
              <option value="Trial">Trial</option>
              <option value="Suspended">Suspended</option>
              <option value="Pending">Pending</option>
            </select>
            <select value={planFilter} onChange={(e) => setPlanFilter(e.target.value)} className="w-[150px] flex h-10 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50">
              <option value="all">All Plans</option>
              {Array.from(new Set(availablePlans.map((p: any) => p.displayName || p.name))).map((planName: any) => (
                <option key={planName} value={planName}>{planName}</option>
              ))}
            </select>
            {hasActiveFilters && (
              <Button variant="outline" onClick={clearFilters}>
                <X className="mr-2 h-4 w-4" />
                Clear Filters
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Tenants Table */}
      <Card>
        <CardHeader>
          <CardTitle>All Tenants ({filteredTenants.length})</CardTitle>
          <CardDescription>
            Complete list of companies using your platform with their details and status.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <LoadingSkeleton rows={5} type="table" />
          ) : filteredTenants.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="No tenants found"
              description={
                hasActiveFilters
                  ? "No tenants match your current filters. Try adjusting your search criteria."
                  : "Get started by creating your first tenant company."
              }
              action={
                hasActiveFilters ? (
                  <Button onClick={clearFilters} variant="outline">
                    Clear Filters
                  </Button>
                ) : (
                  <Button onClick={() => setIsAddTenantOpen(true)}>
                    Add Tenant
                  </Button>
                )
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Company</TableHead>
                  <TableHead>Owner</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Users</TableHead>
                  <TableHead>Projects</TableHead>
                  <TableHead>Revenue</TableHead>
                  <TableHead>Last Login</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTenants.map((tenant) => (
                  <TableRow key={tenant.id}>
                    <TableCell>
                      <div>
                        <div className="font-medium">{tenant.companyName}</div>
                        {/* <div className="text-sm text-muted-foreground">{tenant.id}</div> */}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div>
                        <div className="font-medium">{tenant?.ownerName ?? ""}</div>
                        <div className="text-sm text-muted-foreground">{tenant.email}</div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={getPlanColor(tenant.plan)}>{tenant.plan}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={getStatusColor(tenant.status)}>{tenant.status}</Badge>
                    </TableCell>
                    <TableCell>{tenant.users}</TableCell>
                    <TableCell>{tenant.projects}</TableCell>
                    <TableCell>
                      <div className="font-medium">
                        {tenant.monthlyRevenue === 0 ? "Free" : `$${tenant.monthlyRevenue}/mo`}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">
                        {tenant.lastLogin === "Never" ? "Never" : new Date(tenant.lastLogin).toLocaleDateString()}
                      </div>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => openViewDialog(tenant)}>
                            <Eye className="mr-2 h-4 w-4" />
                            View Details
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openEditDialog(tenant)}>
                            <Edit className="mr-2 h-4 w-4" />
                            Edit Tenant
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleLoginAsTenant(tenant)}>
                            <LogIn className="mr-2 h-4 w-4" />
                            Login as Tenant
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleSendEmail(tenant)}>
                            <Mail className="mr-2 h-4 w-4" />
                            Send Email
                          </DropdownMenuItem>
                          {tenant.status === "Active" ? (
                            <DropdownMenuItem
                              onClick={() => handleStatusChange(tenant.id, "Suspended")}
                              className="text-orange-600"
                            >
                              <Ban className="mr-2 h-4 w-4" />
                              Suspend Tenant
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem
                              onClick={() => handleStatusChange(tenant.id, "Active")}
                              className="text-green-600"
                            >
                              <UserCheck className="mr-2 h-4 w-4" />
                              Activate Tenant
                            </DropdownMenuItem>
                          )}
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <DropdownMenuItem
                                onSelect={(e) => {
                                  e.preventDefault()
                                  handleGetImpact(tenant)
                                }}
                                className="text-red-600"
                              >
                                <Trash2 className="mr-2 h-4 w-4" />
                                Delete Tenant
                              </DropdownMenuItem>
                            </AlertDialogTrigger>
                            <AlertDialogContent className="sm:max-w-[550px]">
                              <AlertDialogHeader>
                                <div className="flex items-center gap-2 mb-2">
                                  <Badge variant="destructive" className="animate-pulse">
                                    SUPER ADMIN ACTION
                                  </Badge>
                                </div>
                                <AlertDialogTitle className="text-2xl font-bold text-red-600 flex items-center gap-2">
                                  <Trash2 className="h-6 w-6" />
                                  Confirm Permanent Deletion
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                  Warning: You are about to delete "{tenant.companyName}". This action is irreversible and will purge ALL associated data.
                                </AlertDialogDescription>
                              </AlertDialogHeader>

                              <div className="space-y-4 pt-2">
                                {isImpactLoading ? (
                                  <div className="flex flex-col items-center justify-center p-8 border-2 border-dashed border-gray-200 rounded-lg">
                                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600"></div>
                                    <p className="mt-2 text-sm text-gray-500">Performing deep impact analysis...</p>
                                  </div>
                                ) : tenantImpact ? (
                                  <div className="bg-red-50 p-5 rounded-lg border border-red-100 shadow-sm">
                                    <p className="text-sm font-bold text-red-800 mb-3 flex items-center gap-2">
                                      <Building2 className="h-4 w-4" />
                                      Data Purge Impact Assessment:
                                    </p>
                                    <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-[11px] text-red-700">
                                      <div className="flex justify-between border-b border-red-100 pb-1"><span>Active Users:</span> <span className="font-bold">{tenantImpact.users}</span></div>
                                      <div className="flex justify-between border-b border-red-100 pb-1"><span>System Tasks:</span> <span className="font-bold">{tenantImpact.tasks}</span></div>
                                      <div className="flex justify-between border-b border-red-100 pb-1"><span>Workflow Stages:</span> <span className="font-bold">{tenantImpact.workflowStages}</span></div>
                                      <div className="flex justify-between border-b border-red-100 pb-1"><span>Total Projects:</span> <span className="font-bold">{tenantImpact.projects}</span></div>
                                      <div className="flex justify-between border-b border-red-100 pb-1"><span>Duct Projects:</span> <span className="font-bold">{tenantImpact.ductProjects}</span></div>
                                      <div className="flex justify-between border-b border-red-100 pb-1"><span>Enquiries:</span> <span className="font-bold">{tenantImpact.enquiries}</span></div>
                                      <div className="flex justify-between border-b border-red-100 pb-1"><span>Invoices:</span> <span className="font-bold">{tenantImpact.invoices}</span></div>
                                      <div className="flex justify-between border-b border-red-100 pb-1"><span>Purchase Orders:</span> <span className="font-bold">{tenantImpact.purchaseOrders}</span></div>
                                      <div className="flex justify-between border-b border-red-100 pb-1"><span>Procurements:</span> <span className="font-bold">{tenantImpact.procurements}</span></div>
                                      <div className="flex justify-between border-b border-red-100 pb-1"><span>Stock Outs:</span> <span className="font-bold">{tenantImpact.stockOuts}</span></div>
                                      <div className="flex justify-between border-b border-red-100 pb-1"><span>Inventory Items:</span> <span className="font-bold">{tenantImpact.inventory}</span></div>
                                      <div className="flex justify-between border-b border-red-100 pb-1"><span>Suppliers:</span> <span className="font-bold">{tenantImpact.suppliers}</span></div>
                                    </div>
                                    <p className="mt-4 text-[10px] text-red-600 bg-red-100/50 p-2 rounded italic">
                                      All settings, logs, file attachments, and historical metrics for this company will be permanently wiped.
                                    </p>
                                  </div>
                                ) : null}

                                <div className="text-sm text-gray-500 bg-gray-50 p-3 rounded border">
                                  <p className="font-medium text-gray-700 mb-1">Impact Summary:</p>
                                  - Immediate logout for all {tenantImpact?.users || ''} active users.<br />
                                  - Removal from all reports and analytics.<br />
                                  - Termination of all active workflows and calculations.
                                </div>
                              </div>
                              <AlertDialogFooter className="mt-4">
                                <AlertDialogCancel onClick={() => setTenantImpact(null)} className="border-gray-300">
                                  Keep Tenant
                                </AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => handleDeleteTenant(tenant.id)}
                                  disabled={isImpactLoading}
                                  className="bg-red-600 hover:bg-red-700 text-white font-bold px-6"
                                >
                                  {isLoading ? "Purging Data..." : "YES, DELETE EVERYTHING"}
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Edit Tenant Dialog */}
      <Dialog open={isEditTenantOpen} onOpenChange={setIsEditTenantOpen}>
        <DialogContent className="sm:max-w-[800px] w-[90vw] flex flex-col max-h-[90vh] overflow-hidden">
          <DialogHeader className="shrink-0">
            <DialogTitle>Edit Tenant</DialogTitle>
            <DialogDescription>Update tenant information and settings.</DialogDescription>
          </DialogHeader>
          <Form {...editForm}>
            <form onSubmit={editForm.handleSubmit(handleEditTenant)} className="flex flex-col min-h-0 flex-1 overflow-hidden">
              <div className="no-scrollbar overflow-y-auto flex-1 px-1" style={{ scrollbarWidth: "none", msOverflowStyle: "none" } as React.CSSProperties}>
              <div className="space-y-4 py-1">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={editForm.control}
                  name="companyName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Company Name <span className="text-red-500">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder="Enter company name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="ownerName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Owner Name <span className="text-red-500">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder="Enter owner's full name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={editForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email Address <span className="text-red-500">*</span></FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="owner@company.com" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone Number <span className="text-red-500">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder="(555) 123-4567" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={editForm.control}
                name="address"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Business Address</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Enter complete business address" rows={2} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-3 gap-4">
                <div className="col-span-2">
                  <FormField
                    control={editForm.control}
                    name="plan"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Subscription Plan <span className="text-red-500">*</span></FormLabel>
                        <FormControl>
                          <select
                            value={editPlanId}
                            onChange={(e) => {
                              const chosen = availablePlans.find((p: any) => p.id === e.target.value)
                              if (!chosen) return
                              setEditPlanId(chosen.id)
                              field.onChange(chosen.name)
                              const cycle = chosen.billingCycle?.toLowerCase().includes("year") ? "Annual" : "Monthly"
                              editForm.setValue("billingCycle", cycle as any)
                            }}
                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <option value="" disabled>Select a plan</option>
                            {availablePlans.length > 0 ? (
                              availablePlans.map((p: any) => {
                                const inrPrice = p.pricing?.find((pr: any) => pr.currency === "INR")
                                const label = inrPrice
                                  ? `${p.name} (₹${inrPrice.price}/${p.billingCycle?.toLowerCase().includes("year") ? "year" : "month"})`
                                  : p.name
                                return (
                                  <option key={p.id} value={p.id}>{label}</option>
                                )
                              })
                            ) : (
                              <>
                                <option value="Starter">Starter (Free)</option>
                                <option value="Professional">Professional</option>
                                <option value="Enterprise">Enterprise</option>
                              </>
                            )}
                          </select>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="col-span-1">
                  <FormField
                    control={editForm.control}
                    name="users"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Users</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            min="1"
                            max="50"
                            {...field}
                            onChange={(e) => field.onChange(Number(e.target.value))}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>
              {/* Free Trial Dropdown */}
              <div className="grid grid-cols-1 gap-1">
                <label className="text-sm font-medium leading-none">
                  Give Free Trial
                  <span className="ml-1 text-xs text-muted-foreground font-normal">(optional)</span>
                </label>
                <select
                  value={editFreeTrialDays}
                  onChange={(e) => setEditFreeTrialDays(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="none">No Free Trial (Payment Required Immediately)</option>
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
                {editFreeTrialDays !== "none" && (
                  <p className="text-xs text-blue-600 mt-0.5">
                    Free trial will start today. Existing paid subscription is unaffected.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={editForm.control}
                  name="nextBillingDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Next Billing Date</FormLabel>
                      <FormControl>
                        <DatePicker
                          value={field.value ? new Date(field.value) : undefined}
                          onChange={(d) => field.onChange(d ? new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0).toISOString() : null)}
                          disabled={(d) => { const t = new Date(); t.setHours(0, 0, 0, 0); return d < t }}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {(editForm.watch("plan") === "Professional" || editForm.watch("plan") === "Enterprise") && (
                  <FormField
                    control={editForm.control}
                    name="userLimit"
                    render={({ field }) => {
                      const plan = editForm.watch("plan")
                      const isProfessional = plan === "Professional"
                      const defaultMax = isProfessional ? 10 : 50
                      const maxLimit = userLimitByPlan[plan] ?? defaultMax
                      const minLimit = isProfessional ? 0 : 10
                      return (
                        <FormItem>
                          <FormLabel>
                            User Limit
                            <span className="ml-1 text-xs text-muted-foreground font-normal">
                              ({minLimit} – {maxLimit} users)
                            </span>
                          </FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              min={minLimit}
                              max={maxLimit}
                              placeholder={`e.g. ${isProfessional ? "5" : "25"}`}
                              value={field.value ?? ""}
                              onChange={(e) => {
                                const val = e.target.value
                                field.onChange(val === "" ? null : Number(val))
                              }}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )
                    }}
                  />
                )}
              </div>
              </div>
              </div>
              <DialogFooter className="pt-4 border-t mt-2 shrink-0">
                <Button type="button" variant="outline" onClick={() => setIsEditTenantOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isLoading}>
                  {isLoading ? "Updating..." : "Update Tenant"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* View Tenant Dialog */}
      <Dialog open={isViewTenantOpen} onOpenChange={setIsViewTenantOpen}>
        <DialogContent className="sm:max-w-[700px]">
          <DialogHeader>
            <DialogTitle>Tenant Details</DialogTitle>
            {/* <DialogDescription>Complete information about {selectedTenant?.companyName}</DialogDescription> */}
          </DialogHeader>
          {selectedTenant && (
            <Tabs defaultValue="overview" className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="billing">Billing</TabsTrigger>
                <TabsTrigger value="features">Features</TabsTrigger>
              </TabsList>
              <TabsContent value="overview" className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Company Name</Label>
                    <p className="text-sm">{selectedTenant.companyName}</p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Owner Name</Label>
                    <p className="text-sm">{selectedTenant.ownerName}</p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Email</Label>
                    <p className="text-sm">{selectedTenant.email}</p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Phone</Label>
                    <p className="text-sm">{selectedTenant.phone}</p>
                  </div>
                  <div className="space-y-2 col-span-2">
                    <Label className="text-sm font-medium">Address</Label>
                    <p className="text-sm">{selectedTenant.address}</p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Status</Label>
                    <Badge variant={getStatusColor(selectedTenant.status)}>{selectedTenant.status}</Badge>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Plan</Label>
                    <Badge className={getPlanColor(selectedTenant.plan)}>{selectedTenant.plan}</Badge>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Users</Label>
                    <p className="text-sm">{selectedTenant.users}</p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Projects</Label>
                    <p className="text-sm">{selectedTenant.projects}</p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Join Date</Label>
                    <p className="text-sm">{new Date(selectedTenant.joinDate).toLocaleDateString()}</p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Last Login</Label>
                    <p className="text-sm">
                      {selectedTenant.lastLogin === "Never"
                        ? "Never"
                        : new Date(selectedTenant.lastLogin).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              </TabsContent>
              <TabsContent value="billing" className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Monthly Revenue</Label>
                    <p className="text-sm font-semibold text-green-600">
                      {selectedTenant.monthlyRevenue === 0 ? "Free" : `$${selectedTenant.monthlyRevenue}/month`}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Billing Cycle</Label>
                    <p className="text-sm">{selectedTenant.billingCycle}</p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Next Billing Date</Label>
                    <p className="text-sm">{new Date(selectedTenant.nextBilling).toLocaleDateString()}</p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Plan</Label>
                    <Badge className={getPlanColor(selectedTenant.plan)}>{selectedTenant.plan}</Badge>
                  </div>
                </div>
              </TabsContent>
              <TabsContent value="features" className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Available Features</Label>
                  <div className="flex flex-wrap gap-2">
                    {selectedTenant.features.map((feature) => (
                      <Badge key={feature} variant="outline">
                        {feature}
                      </Badge>
                    ))}
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsViewTenantOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
