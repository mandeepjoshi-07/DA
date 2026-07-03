"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Plus, Search, Filter, MoreHorizontal, Eye, Edit, Trash2, Users, UserCheck, UserX, Shield, AlertTriangle, Eraser, Clock } from "lucide-react"
import axios from "axios"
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

import { toast } from "sonner"
import { Checkbox } from "@/components/ui/checkbox"
import { LoadingSkeleton } from "@/components/ui/loading-skeleton"
import { PaginationControls } from "@/components/ui/pagination-controls"
import api from "@/lib/axios"

interface User {
  id: string
  name: string
  email: string
  role: string
  tenant: string
  tenantId: string
  status: "Active" | "Suspended"
  lastLogin: string
  joinDate: string
  permissions: string[]
  onboardingCompleted?: boolean // Add onboarding status
}

export default function UserManagementPage() {
  const [searchTerm, setSearchTerm] = useState("")
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("")
  const [isAddUserOpen, setIsAddUserOpen] = useState(false)
  const [isEditUserOpen, setIsEditUserOpen] = useState(false)
  const [isViewUserOpen, setIsViewUserOpen] = useState(false)
  const [users, setUsers] = useState<User[]>([])
  const [tenants, setTenants] = useState<{ id: string; name: string }[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [deletingUser, setDeletingUser] = useState<User | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [showPendingOnboarding, setShowPendingOnboarding] = useState(false) // Add filter state
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [totalCount, setTotalCount] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [stats, setStats] = useState({
    totalUsers: 0,
    activeUsers: 0,
    suspendedUsers: 0,
    ownerUsers: 0,
    pendingOnboardingUsers: 0,
  })
  const hasActiveFilters = searchTerm.trim() !== "" || showPendingOnboarding

  const handleClearFilters = () => {
    setSearchTerm("")
    setShowPendingOnboarding(false)
    setCurrentPage(1)
  }

  const handlePageChange = (page: number) => {
    setCurrentPage(page)
  }

  const handlePageSizeChange = (newPageSize: number) => {
    setPageSize(newPageSize)
    setCurrentPage(1) // Reset to first page when changing page size
  }


  const [formData, setFormData] = useState({
    name: "",
    email: "",
    role: "",
    tenant: "",
    permissions: [] as string[],
  })

  const roles = ["owner", "admin", "manager", "technician", "worker"]

  // FeatureModule permission list — same keys used by sidebar
  const availablePermissions = [
    { key: "DASHBOARD",       label: "Dashboard Management" },
    { key: "PROJECTS",        label: "Project Management" },
    { key: "ENQUIRIES",       label: "Enquiry Management" },
    { key: "FINANCIAL",       label: "Financial Management" },
    { key: "OPERATIONS",      label: "Operation Management" },
    { key: "MANAGEMENT",      label: "User Management" },
    { key: "MOBILE_APP",      label: "Mobile App Access" },
    { key: "WORKER_TRACKING", label: "Associate Tracking Management" },
    { key: "SUPPLIERS",       label: "Supplier Management" },
    { key: "PURCHASE_ORDERS", label: "Purchase Orders" },
    { key: "RECEIVING",       label: "Receiving Order" },
    { key: "INVENTORY",       label: "Inventory Management" },
    { key: "MAINTENANCE",     label: "Maintenance Management" },
    { key: "ACCOUNTS",        label: "Accounts Management" },
    { key: "AI_ASSISTANT",    label: "AI Assistant" },
    { key: "HRMS",            label: "HRMS Management" },
  ]

  // System-level default permissions per role
  const SYSTEM_ROLE_DEFAULTS: Record<string, string[]> = {
    owner:      availablePermissions.map(p => p.key),
    admin:      availablePermissions.map(p => p.key),
    manager:    ["DASHBOARD","PROJECTS","ENQUIRIES","OPERATIONS","WORKER_TRACKING","INVENTORY"],
    hr_admin:   ["DASHBOARD","HRMS","MANAGEMENT"],
    technician: ["DASHBOARD","PROJECTS","MOBILE_APP"],
    user:       ["DASHBOARD","PROJECTS"],
    worker:     [],
  }

  useEffect(() => {
    fetchTenants()
  }, [])

  // Debounce search term
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm)
      setCurrentPage(1) // Reset to first page when search changes
    }, 500) // 500ms debounce

    return () => clearTimeout(timer)
  }, [searchTerm])

  useEffect(() => {
    fetchUsers()
  }, [showPendingOnboarding, currentPage, pageSize, debouncedSearchTerm]) // Use debounced search term

  const fetchUsers = async () => {
    try {
      setIsLoading(true)
      const params = new URLSearchParams({
        page: currentPage.toString(),
        pageSize: pageSize.toString(),
      })

      if (showPendingOnboarding) {
        params.append('pendingOnboarding', 'true')
      }

      if (debouncedSearchTerm.trim()) {
        params.append('search', debouncedSearchTerm.trim())
      }

      const response = await api.get(`/api/super-admin/users?${params.toString()}`)
      if (response.status === 200) {
        const data = response.data
        setUsers(data.users || [])
        setTotalCount(data.pagination?.totalCount || 0)
        setTotalPages(data.pagination?.totalPages || 0)
        setStats(data.stats || {
          totalUsers: 0,
          activeUsers: 0,
          suspendedUsers: 0,
          ownerUsers: 0,
          pendingOnboardingUsers: 0,
        })
      } else {
        throw new Error("Failed to fetch users")
      }
    } catch (error) {
      toast.error("Failed to fetch users")
    } finally {
      setIsLoading(false)
    }
  }

  const fetchTenants = async () => {
    try {
      const response = await api.get("/api/super-admin/tenants")
      if (response.status === 200) {
        const data = response.data
        const tenantOptions = data.map((tenant: any) => ({
          id: tenant.id,
          name: tenant.companyName,
        }))
        setTenants(tenantOptions)
      }
    } catch (error) {
      console.error("Failed to fetch tenants:", error)
    }
  }

  const validateForm = () => {
    const newErrors: Record<string, string> = {}

    if (!formData.name.trim()) {
      newErrors.name = "Full name is required"
    }

    if (!formData.email.trim()) {
      newErrors.email = "Email is required"
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = "Please enter a valid email address"
    }

    if (!formData.role) {
      newErrors.role = "Please select a role"
    }

    if (!formData.tenant) {
      newErrors.tenant = "Please select a tenant company"
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleInputChange = (field: string, value: string | string[]) => {
    setFormData((prev) => {
      const updated = { ...prev, [field]: value }
      // Auto-fill permissions when role changes (only if permissions not manually touched)
      if (field === "role" && typeof value === "string") {
        if (value === "worker") {
          updated.permissions = []
        } else {
          updated.permissions = SYSTEM_ROLE_DEFAULTS[value] || []
        }
      }
      return updated
    })

    // Clear error when user starts typing
    if (errors[field]) {
      setErrors((prev) => ({
        ...prev,
        [field]: "",
      }))
    }
  }

  const resetForm = () => {
    setFormData({
      name: "",
      email: "",
      role: "",
      tenant: "",
      permissions: [],
    })
    setErrors({})
  }

  const handleAddUser = async () => {
    if (!validateForm()) {
      return
    }

    setIsLoading(true)

    try {
      const response = await api.post("/api/super-admin/users", formData)

      const data = response.data

      if (response.status === 200 && data.success) {
        toast.success("User created successfully")
        resetForm()
        setIsAddUserOpen(false)
        fetchUsers()
      } else {
        toast.error(data.error || "Failed to create user")
      }
    } catch (error) {
      toast.error("Failed to create user. Please try again.")
    } finally {
      setIsLoading(false)
    }
  }

  const handleViewUser = (user: User) => {
    setSelectedUser(user)
    setIsViewUserOpen(true)
  }

  // Map old English permission strings to FeatureModule keys
  const LEGACY_TO_FEATURE_MODULE: Record<string, string> = {
    "all access":            "ALL",
    "project management":    "PROJECTS",
    "project view":          "PROJECTS",
    "inventory management":  "INVENTORY",
    "inventory view":        "INVENTORY",
    "user management":       "MANAGEMENT",
    "reports":               "FINANCIAL",
    "settings":              "MANAGEMENT",
    "location tracking":     "WORKER_TRACKING",
    "task management":       "PROJECTS",
    "system management":     "MANAGEMENT",
  }

  const normalizeStoredPermissions = (perms: string[]): string[] => {
    const validKeys = availablePermissions.map(p => p.key)
    const normalized = perms.flatMap(p => {
      const lower = p.toLowerCase().trim()
      const mapped = LEGACY_TO_FEATURE_MODULE[lower]
      if (mapped && mapped !== "ALL") return [mapped]
      const upper = p.toUpperCase()
      return validKeys.includes(upper) ? [upper] : []
    })
    return [...new Set(normalized)] // deduplicate
  }

  const handleEditUser = (user: User) => {
    setSelectedUser(user)
    const normalizedPerms = normalizeStoredPermissions(user.permissions || [])
    setFormData({
      name: user.name,
      email: user.email,
      role: user.role,
      tenant: user.tenantId,
      permissions: normalizedPerms,
    })
    setErrors({})
    setIsEditUserOpen(true)
  }

  const handleUpdateUser = async () => {
    if (!selectedUser || !validateForm()) {
      return
    }

    setIsLoading(true)

    try {
      const response = await api.post(`/api/super-admin/users/${selectedUser.id}/update`, formData)

      const data = response.data

      if (response.status === 200 && data.success) {
        toast.success("User updated successfully")
        setIsEditUserOpen(false)
        setSelectedUser(null)
        resetForm()
        fetchUsers()
      } else {
        toast.error(data.error || "Failed to update user")
      }
    } catch (error) {
      toast.error("Failed to update user. Please try again.")
    } finally {
      setIsLoading(false)
    }
  }

  const handleSuspendUser = async (userId: string, currentStatus: string) => {
    const newStatus = currentStatus === "Active" ? "Suspended" : "Active"

    try {
      const response = await api.post(`/api/super-admin/users/${userId}/update`, { status: newStatus })

      const data = response.data

      if (response.status === 200 && data.success) {
        toast.success(`User ${newStatus.toLowerCase()} successfully`)
        fetchUsers()
      } else {
        toast.error(data.error || "Failed to update user status")
      }
    } catch (error) {
      toast.error("Failed to update user status. Please try again.")
    }
  }

  const handleDeleteUser = async (userId: string) => {
    setIsDeleting(true)
    try {
      const response = await api.post(`/api/super-admin/users/${userId}/delete`)
      const data = response.data
      if (response.status === 200 && data.success) {
        toast.success("User deleted successfully")
        setIsDeleteOpen(false)
        setDeletingUser(null)
        fetchUsers()
      } else {
        toast.error(data.error || "Failed to delete user")
      }
    } catch (error) {
      let message = "Failed to delete user. Please try again."
      if (axios.isAxiosError(error)) {
        const serverMessage = (error.response?.data as any)?.error || (error.response?.data as any)?.message
        if (serverMessage) message = serverMessage
      }
      toast.error(message)
    } finally {
      setIsDeleting(false)
    }
  }

  const openDeleteDialog = (user: User) => {
    setDeletingUser(user)
    setIsDeleteOpen(true)
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Active":
        return "default"
      case "Suspended":
        return "destructive"
      case "Pending Verification":
        return "secondary"
      case "Pending Onboarding":
        return "outline"
      default:
        return "outline"
    }
  }

  const getRoleColor = (role: string) => {
    switch (role) {
      case "owner":
        return "bg-purple-100 text-purple-800"
      case "admin":
        return "bg-green-100 text-green-800"
      case "manager":
        return "bg-blue-100 text-blue-800"
      case "technician":
        return "bg-gray-100 text-gray-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  // Stats are now fetched from the API
  const { totalUsers, activeUsers, suspendedUsers, ownerUsers, pendingOnboardingUsers } = stats

  if (isLoading && users.length === 0) {
    return <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">User Management</h1>
          <p className="text-muted-foreground">Manage all users under your organizations and tenants.</p>
        </div>
      </div>
      <LoadingSkeleton rows={4} />
    </div>

  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">User Management</h1>
          <p className="text-muted-foreground">Manage all users across your platform tenants.</p>
        </div>
        <Dialog open={isAddUserOpen} onOpenChange={setIsAddUserOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add User
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Add New User</DialogTitle>
              <DialogDescription>Create a new user account for a tenant company.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Full Name <span className="text-red-500">*</span></Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => handleInputChange("name", e.target.value)}
                    placeholder="John Doe"
                    className={errors.name ? "border-red-500" : ""}
                  />
                  {errors.name && <p className="text-sm text-red-500">{errors.name}</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email Address <span className="text-red-500">*</span></Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => handleInputChange("email", e.target.value)}
                    placeholder="john@company.com"
                    className={errors.email ? "border-red-500" : ""}
                  />
                  {errors.email && <p className="text-sm text-red-500">{errors.email}</p>}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="role">Role <span className="text-red-500">*</span></Label>
                  <select
                    value={formData.role}
                    onChange={(e) => handleInputChange("role", e.target.value)}
                    className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="" disabled>Select role</option>
                    {roles.map((role) => (
                      <option key={role} value={role}>
                        {role.charAt(0).toUpperCase() + role.slice(1)}
                      </option>
                    ))}
                  </select>
                  {errors.role && <p className="text-sm text-red-500">{errors.role}</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="tenant">Tenant Company <span className="text-red-500">*</span></Label>
                  <select
                    value={formData.tenant}
                    onChange={(e) => handleInputChange("tenant", e.target.value)}
                    className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="" disabled>Select tenant</option>
                    {tenants.map((tenant) => (
                      <option key={tenant.id} value={tenant.id}>
                        {tenant.name}
                      </option>
                    ))}
                  </select>
                  {errors.tenant && <p className="text-sm text-red-500">{errors.tenant}</p>}
                </div>
              </div>
              {formData.role !== "worker" && (
                <div className="space-y-2">
                  <Label>Permissions</Label>
                  <p className="text-xs text-muted-foreground">Auto-filled from role defaults. You can modify.</p>
                  <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto border rounded-md p-2">
                    {availablePermissions.map((permission) => (
                      <div key={permission.key} className="flex items-center space-x-2">
                        <Checkbox
                          id={permission.key}
                          checked={formData.permissions.includes(permission.key)}
                          onCheckedChange={(checked) => {
                            if (checked) {
                              handleInputChange("permissions", [...formData.permissions, permission.key])
                            } else {
                              handleInputChange(
                                "permissions",
                                formData.permissions.filter((p) => p !== permission.key),
                              )
                            }
                          }}
                        />
                        <Label htmlFor={permission.key} className="text-sm cursor-pointer">
                          {permission.label}
                        </Label>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsAddUserOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleAddUser} disabled={isLoading}>
                {isLoading ? "Creating..." : "Create User"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* User Stats - Add Pending Onboarding Card */}
      <div className="grid gap-4 md:grid-cols-5">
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
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <UserCheck className="h-4 w-4" />
              Active Users
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{activeUsers}</div>
            <p className="text-xs text-muted-foreground">
              {totalUsers > 0 ? Math.round((activeUsers / totalUsers) * 100) : 0}% of total
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <UserX className="h-4 w-4" />
              Suspended Users
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{suspendedUsers}</div>
            <p className="text-xs text-muted-foreground">
              {totalUsers > 0 ? Math.round((suspendedUsers / totalUsers) * 100) : 0}% of total
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Shield className="h-4 w-4" />
              Owners
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{ownerUsers}</div>
            <p className="text-xs text-muted-foreground">Company owners</p>
          </CardContent>
        </Card>
        <Card className={showPendingOnboarding ? "ring-2 ring-orange-500" : ""}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Clock className="h-4 w-4" />
              Pending Onboarding
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">{pendingOnboardingUsers}</div>
            <p className="text-xs text-muted-foreground">Awaiting setup</p>
          </CardContent>
        </Card>
      </div>

      {/* Search and Filters - Add Pending Onboarding Toggle */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex gap-4 items-center">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search users, emails, or companies..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Button
              variant={showPendingOnboarding ? "default" : "outline"}
              onClick={() => setShowPendingOnboarding(!showPendingOnboarding)}
            >
              <Clock className="mr-2 h-4 w-4" />
              {showPendingOnboarding ? "Show All" : "Pending Onboarding"}
            </Button>
            <Button variant="outline" onClick={handleClearFilters} disabled={!hasActiveFilters}>
              <Eraser className="mr-2 h-4 w-4" />
              Clear
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Users Table - Add Onboarding Status Column */}
      <Card>
        <CardHeader>
          <CardTitle>
            {showPendingOnboarding ? "Pending Onboarding Users" : "All Users"}
          </CardTitle>
          <CardDescription>
            {showPendingOnboarding
              ? "Users whose companies have not completed onboarding."
              : "Complete list of users across all tenant companies."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Company</TableHead>
                <TableHead>Status</TableHead>
                {/* <TableHead>Onboarding</TableHead> */}
                <TableHead>Permissions</TableHead>
                <TableHead>Last Login</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8">
                    <div className="flex items-center justify-center">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                    </div>
                  </TableCell>
                </TableRow>
              ) : users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    No users found
                  </TableCell>
                </TableRow>
              ) : (
                users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <div>
                        <div className="font-medium">{user.name}</div>
                        <div className="text-sm text-muted-foreground">{user.email}</div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={getRoleColor(user.role)}>
                        {user.role.charAt(0).toUpperCase() + user.role.slice(1)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div>
                        <div className="font-medium">{user.tenant}</div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={getStatusColor(user.status)}>{user.status}</Badge>
                    </TableCell>
                    {/* <TableCell>
                    <Badge 
                      variant={user.onboardingCompleted ? "default" : "destructive"}
                      className={!user.onboardingCompleted ? "bg-orange-500 hover:bg-orange-600" : ""}
                    >
                      {user.onboardingCompleted ? "Completed" : "Pending"}
                    </Badge>
                  </TableCell> */}
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {user.permissions.slice(0, 2).map((permission) => (
                          <Badge key={permission} variant="outline" className="text-xs">
                            {permission}
                          </Badge>
                        ))}
                        {user.permissions.length > 2 && (
                          <Badge variant="outline" className="text-xs">
                            +{user.permissions.length - 2}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">
                        {user.lastLogin === "Never" ? "Never" : new Date(user.lastLogin).toLocaleDateString()}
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
                          <DropdownMenuItem onClick={() => handleViewUser(user)}>
                            <Eye className="mr-2 h-4 w-4" />
                            View Details
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleEditUser(user)}>
                            <Edit className="mr-2 h-4 w-4" />
                            Edit User
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleSuspendUser(user.id, user.status)}>
                            {user.status === "Active" ? (
                              <>
                                <UserX className="mr-2 h-4 w-4" />
                                Suspend User
                              </>
                            ) : (
                              <>
                                <UserCheck className="mr-2 h-4 w-4" />
                                Activate User
                              </>
                            )}
                          </DropdownMenuItem>
                          <DropdownMenuItem className="text-red-600" onClick={() => openDeleteDialog(user)}>
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete User
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          {totalPages > 1 && (
            <div className="mt-4">
              <PaginationControls
                currentPage={currentPage}
                totalPages={totalPages}
                pageSize={pageSize}
                totalItems={totalCount}
                onPageChange={handlePageChange}
                onPageSizeChange={handlePageSizeChange}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* View User Dialog */}
      <Dialog open={isViewUserOpen} onOpenChange={setIsViewUserOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>User Details</DialogTitle>
            {/* <DialogDescription>Complete information about {selectedUser?.name}</DialogDescription> */}
          </DialogHeader>
          {selectedUser && (
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-muted-foreground">Full Name</Label>
                  <div className="text-lg font-semibold">{selectedUser.name}</div>
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-muted-foreground">Email</Label>
                  <div className="text-lg">{selectedUser.email}</div>
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-muted-foreground">Role</Label>
                  <Badge className={getRoleColor(selectedUser.role)}>
                    {selectedUser.role.charAt(0).toUpperCase() + selectedUser.role.slice(1)}
                  </Badge>
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-muted-foreground">Status</Label>
                  <Badge variant={getStatusColor(selectedUser.status)}>{selectedUser.status}</Badge>
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-muted-foreground">Company</Label>
                  <div className="text-lg">{selectedUser.tenant}</div>
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-muted-foreground">Join Date</Label>
                  <div className="text-lg">{new Date(selectedUser.joinDate).toLocaleDateString()}</div>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium text-muted-foreground">Permissions</Label>
                <div className="flex flex-wrap gap-2">
                  {selectedUser.permissions.map((permission) => (
                    <Badge key={permission} variant="outline">
                      {permission}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          )}
          {/* <DialogFooter>
            <Button onClick={() => setIsViewUserOpen(false)}>Close</Button>
          </DialogFooter> */}
        </DialogContent>
      </Dialog>

      {/* Edit User Dialog */}
      <Dialog open={isEditUserOpen} onOpenChange={setIsEditUserOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
            <DialogDescription>Update user information and permissions.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-name">Full Name <span className="text-red-500">*</span></Label>
                <Input
                  id="edit-name"
                  value={formData.name}
                  onChange={(e) => handleInputChange("name", e.target.value)}
                  placeholder="John Doe"
                  className={errors.name ? "border-red-500" : ""}
                />
                {errors.name && <p className="text-sm text-red-500">{errors.name}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-email">Email Address <span className="text-red-500">*</span></Label>
                <Input
                  id="edit-email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => handleInputChange("email", e.target.value)}
                  placeholder="john@company.com"
                  className={errors.email ? "border-red-500" : ""}
                />
                {errors.email && <p className="text-sm text-red-500">{errors.email}</p>}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-role">Role <span className="text-red-500">*</span></Label>
                <select
                  value={formData.role}
                  onChange={(e) => handleInputChange("role", e.target.value)}
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="" disabled>Select role</option>
                  {roles.map((role) => (
                    <option key={role} value={role}>
                      {role.charAt(0).toUpperCase() + role.slice(1)}
                    </option>
                  ))}
                </select>
                {errors.role && <p className="text-sm text-red-500">{errors.role}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-tenant">Tenant Company <span className="text-red-500">*</span></Label>
                <select
                  value={formData.tenant}
                  onChange={(e) => handleInputChange("tenant", e.target.value)}
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="" disabled>Select tenant</option>
                  {tenants.map((tenant) => (
                    <option key={tenant.id} value={tenant.id}>
                      {tenant.name}
                    </option>
                  ))}
                </select>
                {errors.tenant && <p className="text-sm text-red-500">{errors.tenant}</p>}
              </div>
            </div>
            {formData.role !== "worker" && (
              <div className="space-y-2">
                <Label>Permissions</Label>
                <p className="text-xs text-muted-foreground">Loaded from user's current permissions. You can modify.</p>
                <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto border rounded-md p-2">
                  {availablePermissions.map((permission) => (
                    <div key={permission.key} className="flex items-center space-x-2">
                      <Checkbox
                        id={`edit-${permission.key}`}
                        checked={formData.permissions.includes(permission.key)}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            handleInputChange("permissions", [...formData.permissions, permission.key])
                          } else {
                            handleInputChange(
                              "permissions",
                              formData.permissions.filter((p) => p !== permission.key),
                            )
                          }
                        }}
                      />
                      <Label htmlFor={`edit-${permission.key}`} className="text-sm cursor-pointer">
                        {permission.label}
                      </Label>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setIsEditUserOpen(false), resetForm() }}>
              Cancel
            </Button>
            <Button onClick={handleUpdateUser} disabled={isLoading}>
              {isLoading ? "Updating..." : "Update User"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-red-600" />
              Confirm Deletion
            </DialogTitle>
            <DialogDescription>
              {deletingUser ? (
                <>
                  You are about to delete user <span className="font-semibold">{deletingUser.name}</span>
                  {" "}({deletingUser.email}). This action cannot be undone.
                </>
              ) : (
                "This action cannot be undone."
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              All associated access for this user will be revoked immediately.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setIsDeleteOpen(false); setDeletingUser(null) }} disabled={isDeleting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => deletingUser && handleDeleteUser(deletingUser.id)} disabled={isDeleting}>
              {isDeleting ? "Deleting..." : "Delete User"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
