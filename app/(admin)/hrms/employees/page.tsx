"use client"

import { useState, useEffect, useCallback } from "react"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { DatePicker } from "@/components/ui/date-picker"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ScrollableTable } from "@/components/ui/scrollable-table"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Checkbox } from "@/components/ui/checkbox"
import { toast } from "sonner"
import { Search, UserPlus, MoreHorizontal, Edit, Trash2, Loader2, Users, UserCheck, UserX, Clock, Power, PowerOff } from "lucide-react"
import { useAuth } from "@/contexts/AuthContext"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import { FeatureModulesDropdown } from "@/lib/enums/feature-module"
import { useSubscription } from "@/hooks/use-subscription"
import { PlanWarningDialog } from "@/components/plan-warning-dialog"
import { isSubscriptionActive } from "@/lib/utils/subscription-utils"
import { SYSTEM_ROLE_DEFAULTS } from "@/lib/constants/role-permissions"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

// Maps color name → Tailwind badge classes (matches /hrms/roles color options)
const COLOR_CLASS: Record<string, string> = {
  gray:   "bg-gray-100 text-gray-700",
  blue:   "bg-blue-100 text-blue-700",
  green:  "bg-green-100 text-green-700",
  yellow: "bg-yellow-100 text-yellow-700",
  orange: "bg-orange-100 text-orange-700",
  red:    "bg-red-100 text-red-700",
  pink:   "bg-pink-100 text-pink-700",
  purple: "bg-purple-100 text-purple-700",
  indigo: "bg-indigo-100 text-indigo-700",
  teal:   "bg-teal-100 text-teal-700",
}

const STATUS_COLORS: Record<string, string> = {
  active:   "bg-green-100 text-green-800",
  inactive: "bg-gray-100 text-gray-800",
  on_leave: "bg-yellow-100 text-yellow-800",
  resigned: "bg-red-100 text-red-800",
}

// Derive users.role from HRMS role slug
const HRMS_ROLE_TO_PERMISSION: Record<string, string> = {
  admin:      "admin",
  manager:    "manager",
  hr_admin:   "hr_admin",
  worker:     "worker",
  technician: "user",
  user:       "user",
}

interface HrmsRole {
  id: string
  name: string
  slug: string
  color: string
  defaultPermissions: string[]
}

interface Employee {
  id: string
  employeeId: string | null
  firstName: string
  lastName: string
  email: string
  phone: string | null
  role: string          // permission level
  roles: string[] | null
  hrmsRoles: string[]   // normalized: roles[] or [role]
  designation: string | null
  employeeStatus: string | null
  dateOfJoining: string | null
  gender: string | null
  isActive: boolean
  createdAt: string
}

const EMPTY_FORM = {
  firstName: "", lastName: "", email: "", phone: "",
  password: "", designation: "", employeeId: "",
  hrmsRoles: [] as string[],
  permissions: [] as string[],
  dateOfJoining: "", gender: "", employeeStatus: "active",
  managerId: "",
  shiftStart: "09:30", shiftEnd: "18:30",
  officeId: "",
  officeLatitude: "", officeLongitude: "", officeRadius: "100",
}

interface Office {
  id: string
  name: string
  address: string | null
  latitude: number | null
  longitude: number | null
  radius: number
}

export default function EmployeesPage() {
  const { user: currentUser } = useAuth()
  const { subscription } = useSubscription()
  const { formatDate } = useFormatting()
  const { getDatePlaceholder } = usePreferences()
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false)
  const isAdmin = ['admin', 'super_admin', 'hr_admin'].includes(currentUser?.role || '')
  const [employees, setEmployees]   = useState<Employee[]>([])
  const [hrmsRoles, setHrmsRoles]   = useState<HrmsRole[]>([])
  const [offices, setOffices]       = useState<Office[]>([])
  const [loading, setLoading]       = useState(true)
  const [search, setSearch]         = useState("")
  const [roleFilter, setRoleFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")
  const [showDialog, setShowDialog] = useState(false)
  const [saving, setSaving]         = useState(false)
  const [editEmployee, setEditEmployee] = useState<Employee | null>(null)
  const [form, setForm]             = useState(EMPTY_FORM)

  // Confirm dialog state
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean
    title: string
    description: string
    action: () => void
    variant?: "default" | "destructive"
  }>({ open: false, title: "", description: "", action: () => {}, variant: "default" })

  // Load dynamic HRMS roles once
  useEffect(() => {
    fetch("/api/hrms/roles")
      .then(r => r.json())
      .then(d => { if (d.success) setHrmsRoles(d.data) })
      .catch(() => {})
  }, [])

  // Load offices once — used by employee form for attendance location
  useEffect(() => {
    fetch("/api/hrms/offices")
      .then(r => r.json())
      .then(d => { if (d.success) setOffices(d.data) })
      .catch(() => {})
  }, [])

  const fetchEmployees = useCallback(async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      if (search)                  params.set("search", search)
      if (roleFilter !== "all")    params.set("role", roleFilter)
      if (statusFilter !== "all")  params.set("status", statusFilter)

      const res  = await fetch(`/api/hrms/employees?${params}`)
      const data = await res.json()
      if (data.success) setEmployees(data.data)
    } catch {
      toast.error("Failed to load employees")
    } finally {
      setLoading(false)
    }
  }, [search, roleFilter, statusFilter])

  useEffect(() => { fetchEmployees() }, [fetchEmployees])

  // ── Helpers ──────────────────────────────────────────────
  const getRoleInfo = (slug: string) => hrmsRoles.find(r => r.slug === slug)
  const getRoleBadgeClass = (slug: string) => {
    const color = getRoleInfo(slug)?.color ?? "gray"
    return COLOR_CLASS[color] ?? "bg-gray-100 text-gray-700"
  }
  const getRoleName = (slug: string) => getRoleInfo(slug)?.name ?? slug

  const toggleHrmsRole = (slug: string) => {
    const role = hrmsRoles.find(r => r.slug === slug)
    // Worker always gets no permissions (uses mobile panel)
    const defaultPerms: string[] = slug === 'worker' ? [] :
      (role?.defaultPermissions?.length
        ? role.defaultPermissions
        : (SYSTEM_ROLE_DEFAULTS[slug] ?? []))

    setForm(prev => ({
      ...prev,
      hrmsRoles: [slug],
      permissions: defaultPerms,
    }))
  }

  // ── Dialog open ──────────────────────────────────────────
  const openCreate = () => {
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true)
      return
    }
    setEditEmployee(null)
    // Default-select the only office when there's exactly one.
    const onlyOffice = offices.length === 1 ? offices[0] : null
    setForm({
      ...EMPTY_FORM,
      hrmsRoles: [],
      officeId: onlyOffice?.id ?? "",
      officeLatitude: onlyOffice?.latitude != null ? String(onlyOffice.latitude) : "",
      officeLongitude: onlyOffice?.longitude != null ? String(onlyOffice.longitude) : "",
      officeRadius: onlyOffice ? String(onlyOffice.radius) : "100",
    })
    setShowDialog(true)
  }

  const openEdit = (emp: Employee) => {
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true)
      return
    }
    setEditEmployee(emp)
    setForm({
      firstName: emp.firstName || "",
      lastName: emp.lastName || "",
      email: emp.email || "",
      phone: emp.phone || "",
      password: "",
      designation: emp.designation || "",
      employeeId: emp.employeeId || "",
      hrmsRoles: emp.hrmsRoles ?? [],
      permissions: Array.isArray((emp as any).permissions) ? (emp as any).permissions : [],
      dateOfJoining: emp.dateOfJoining ? emp.dateOfJoining.split("T")[0] : "",
      gender: emp.gender || "",
      employeeStatus: emp.employeeStatus || "active",
      managerId: (emp as any).managerId || "",
      shiftStart: (emp as any).shiftStart || "09:30",
      shiftEnd: (emp as any).shiftEnd || "18:30",
      officeId: (emp as any).officeId || "",
      officeLatitude: (emp as any).officeLatitude ? String((emp as any).officeLatitude) : "",
      officeLongitude: (emp as any).officeLongitude ? String((emp as any).officeLongitude) : "",
      officeRadius: (emp as any).officeRadius ? String((emp as any).officeRadius) : "100",
    })
    setShowDialog(true)
  }

  const handleOfficeChange = (officeId: string) => {
    const office = offices.find(o => o.id === officeId)
    if (office) {
      setForm(prev => ({
        ...prev,
        officeId: office.id,
        officeLatitude: office.latitude != null ? String(office.latitude) : "",
        officeLongitude: office.longitude != null ? String(office.longitude) : "",
        officeRadius: String(office.radius),
      }))
    } else {
      setForm(prev => ({
        ...prev,
        officeId: "",
        officeLatitude: "",
        officeLongitude: "",
        officeRadius: "100",
      }))
    }
  }

  // ── Save ─────────────────────────────────────────────────
  const handleSave = async () => {
    if (!form.firstName?.trim() || !form.email?.trim()) {
      toast.error("First name and email are required")
      return
    }
    if (!editEmployee && !form.password) {
      toast.error("Password is required for new employees")
      return
    }
    if (form.hrmsRoles.length === 0) {
      toast.error("Select at least one HRMS role")
      return
    }

    try {
      setSaving(true)
      const url  = editEmployee ? `/api/hrms/employees/${editEmployee.id}` : "/api/hrms/employees"
      const body: any = {
        firstName:      form.firstName,
        lastName:       form.lastName,
        phone:          form.phone,
        designation:    form.designation,
        employeeId:     form.employeeId || null,
        permissionRole: HRMS_ROLE_TO_PERMISSION[form.hrmsRoles[0]] ?? "user",
        hrmsRoles:      form.hrmsRoles,
        permissions:    form.permissions,
        dateOfJoining:  form.dateOfJoining,
        gender:         form.gender,
        employeeStatus: form.employeeStatus,
        managerId:      form.managerId || null,
        shiftStart:     form.shiftStart || null,
        shiftEnd:       form.shiftEnd || null,
        officeId:        form.officeId || null,
        officeLatitude:  form.officeLatitude  ? parseFloat(form.officeLatitude)  : null,
        officeLongitude: form.officeLongitude ? parseFloat(form.officeLongitude) : null,
        officeRadius:    form.officeRadius    ? parseInt(form.officeRadius)       : 100,
      }

      if (editEmployee) {
        body.action = "update"
      } else {
        body.email    = form.email
        body.password = form.password
      }

      const res  = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      const data = await res.json()

      if (data.success) {
        toast.success(editEmployee ? "Employee updated" : "Employee created")
        setShowDialog(false)
        fetchEmployees()
      } else {
        toast.error(data.error || "Failed to save")
      }
    } catch {
      toast.error("Something went wrong")
    } finally {
      setSaving(false)
    }
  }

  const callAction = async (empId: string, action: string, successMsg: string) => {
    try {
      const res  = await fetch(`/api/hrms/employees/${empId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      })
      const data = await res.json()
      if (data.success) { toast.success(successMsg); fetchEmployees() }
      else toast.error(data.error || "Failed")
    } catch { toast.error("Something went wrong") }
  }

  const confirmAction = (title: string, description: string, action: () => void, variant: "default" | "destructive" = "default") => {
    setConfirmDialog({ open: true, title, description, action, variant })
  }

  const handleDeactivate = (emp: Employee) => {
    confirmAction(
      "Deactivate Employee",
      `Are you sure you want to deactivate ${emp.firstName} ${emp.lastName}? They will lose system access.`,
      () => callAction(emp.id, "deactivate", "Employee deactivated"),
      "destructive"
    )
  }

  const handleActivate = (emp: Employee) => {
    confirmAction(
      "Activate Employee",
      `Activate ${emp.firstName} ${emp.lastName} and restore their system access?`,
      () => callAction(emp.id, "activate", "Employee activated")
    )
  }

  const handleDelete = (emp: Employee) => {
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true)
      return
    }
    confirmAction(
      "Permanently Delete Employee",
      `This will permanently delete ${emp.firstName} ${emp.lastName} and all their data. This action cannot be undone.`,
      () => callAction(emp.id, "delete", "Employee deleted"),
      "destructive"
    )
  }

  const stats = {
    total:    employees.length,
    active:   employees.filter(e => e.isActive && e.employeeStatus !== "resigned").length,
    onLeave:  employees.filter(e => e.employeeStatus === "on_leave").length,
    inactive: employees.filter(e => !e.isActive || e.employeeStatus === "resigned").length,
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">Employees</h1>
            <PageInfoTooltip pageKey="hrms" />
          </div>
          <p className="text-muted-foreground text-sm">Manage your company employees</p>
        </div>
        {isAdmin && (
          <Button onClick={openCreate}>
            <UserPlus className="h-4 w-4 mr-2" />
            Add Employee
          </Button>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card><CardContent className="pt-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg"><Users className="h-5 w-5 text-blue-600" /></div>
            <div><p className="text-2xl font-bold">{stats.total}</p><p className="text-xs text-muted-foreground">Total</p></div>
          </div>
        </CardContent></Card>
        <Card><CardContent className="pt-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-100 rounded-lg"><UserCheck className="h-5 w-5 text-green-600" /></div>
            <div><p className="text-2xl font-bold">{stats.active}</p><p className="text-xs text-muted-foreground">Active</p></div>
          </div>
        </CardContent></Card>
        <Card><CardContent className="pt-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-yellow-100 rounded-lg"><Clock className="h-5 w-5 text-yellow-600" /></div>
            <div><p className="text-2xl font-bold">{stats.onLeave}</p><p className="text-xs text-muted-foreground">On Leave</p></div>
          </div>
        </CardContent></Card>
        <Card><CardContent className="pt-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-red-100 rounded-lg"><UserX className="h-5 w-5 text-red-600" /></div>
            <div><p className="text-2xl font-bold">{stats.inactive}</p><p className="text-xs text-muted-foreground">Inactive</p></div>
          </div>
        </CardContent></Card>
      </div>

      {/* Filters */}
      <Card><CardContent className="pt-6">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, email, ID..."
              className="pl-9"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-40"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="on_leave">On Leave</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
              <SelectItem value="resigned">Resigned</SelectItem>
            </SelectContent>
          </Select>
          {/* Filter by HRMS role (dynamic) */}
          <Select value={roleFilter} onValueChange={setRoleFilter}>
            <SelectTrigger className="w-full sm:w-48"><SelectValue placeholder="Filter by Role" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Roles</SelectItem>
              {hrmsRoles.map(r => (
                <SelectItem key={r.slug} value={r.slug}>{r.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardContent></Card>

      {/* Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Employee List ({employees.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : employees.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <Users className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p>No employees found</p>
            </div>
          ) : (
            <ScrollableTable>
            <Table className="min-w-[900px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Emp ID</TableHead>
                  <TableHead>Designation</TableHead>
                  <TableHead>HRMS Roles</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead>Status</TableHead>
                  {isAdmin && <TableHead className="w-10"></TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {employees.map(emp => (
                  <TableRow key={emp.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-8 w-8">
                          <AvatarFallback className="text-xs bg-primary/10 text-primary">
                            {emp.firstName[0]}{emp.lastName[0]}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium text-sm">{emp.firstName} {emp.lastName}</p>
                          <p className="text-xs text-muted-foreground">{emp.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs font-mono bg-muted px-2 py-0.5 rounded">
                        {emp.employeeId || "—"}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm">{emp.designation || "—"}</TableCell>
                    {/* Multiple HRMS role badges */}
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {(emp.hrmsRoles ?? [emp.role]).map(slug => (
                          <span
                            key={slug}
                            className={`text-xs px-2 py-0.5 rounded-full font-medium ${getRoleBadgeClass(slug)}`}
                          >
                            {getRoleName(slug)}
                          </span>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {emp.dateOfJoining ? formatDate(emp.dateOfJoining) : "—"}
                    </TableCell>
                    <TableCell>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${STATUS_COLORS[emp.employeeStatus || "active"] || "bg-gray-100"}`}>
                        {(emp.employeeStatus || "active").replace("_", " ")}
                      </span>
                    </TableCell>
                    <TableCell>
                      {isAdmin && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openEdit(emp)}>
                              <Edit className="h-4 w-4 mr-2" /> Edit
                            </DropdownMenuItem>
                            {emp.id !== currentUser?.id && (
                              <>
                                <DropdownMenuSeparator />
                                {emp.isActive ? (
                                  <DropdownMenuItem className="text-orange-600" onClick={() => handleDeactivate(emp)}>
                                    <PowerOff className="h-4 w-4 mr-2" /> Deactivate
                                  </DropdownMenuItem>
                                ) : (
                                  <DropdownMenuItem className="text-green-600" onClick={() => handleActivate(emp)}>
                                    <Power className="h-4 w-4 mr-2" /> Activate
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem className="text-destructive" onClick={() => handleDelete(emp)}>
                                  <Trash2 className="h-4 w-4 mr-2" /> Delete Permanently
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </ScrollableTable>
          )}
        </CardContent>
      </Card>

      {/* Create / Edit Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editEmployee ? "Edit Employee" : "Add New Employee"}</DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-4 py-2">
            <div className="space-y-1">
              <Label>First Name <span className="text-red-500">*</span></Label>
              <Input value={form.firstName} onChange={e => setForm({ ...form, firstName: e.target.value })} placeholder="John" />
            </div>
            <div className="space-y-1">
              <Label>Last Name <span className="text-red-500">*</span></Label>
              <Input value={form.lastName} onChange={e => setForm({ ...form, lastName: e.target.value })} placeholder="Doe" />
            </div>
            <div className="space-y-1">
              <Label>Email <span className="text-red-500">*</span></Label>
              <Input
                type="email"
                value={form.email}
                onChange={e => setForm({ ...form, email: e.target.value })}
                placeholder="john@company.com"
                disabled={!!editEmployee}
              />
            </div>
            <div className="space-y-1">
              <Label>Phone</Label>
              <Input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="+91 9876543210" />
            </div>

            {!editEmployee && (
              <div className="space-y-1">
                <Label>Password <span className="text-red-500">*</span></Label>
                <Input
                  type="password"
                  value={form.password}
                  onChange={e => setForm({ ...form, password: e.target.value })}
                  placeholder="Set initial password"
                />
              </div>
            )}

            <div className="space-y-1">
              <Label>Designation</Label>
              <Input value={form.designation} onChange={e => setForm({ ...form, designation: e.target.value })} placeholder="Senior Engineer" />
            </div>

            {/* HRMS Roles — users.roles (multiple, dynamic) */}
            <div className="space-y-2 col-span-2">
              <Label>
                HRMS Role / Department
                <span className="ml-1 text-xs text-muted-foreground">(select one)</span>
              </Label>
              {hrmsRoles.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No roles found. Create roles at <strong>HRMS → Roles</strong> first.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-3 border rounded-lg bg-muted/30">
                  {hrmsRoles.map(r => {
                    const checked = form.hrmsRoles.includes(r.slug)
                    return (
                      <label
                        key={r.slug}
                        className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer border transition-colors ${
                          checked ? "bg-white border-primary/40 shadow-sm" : "border-transparent hover:bg-white"
                        }`}
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={() => toggleHrmsRole(r.slug)}
                        />
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full font-medium ${COLOR_CLASS[r.color] ?? "bg-gray-100 text-gray-700"}`}
                        >
                          {r.name}
                        </span>
                      </label>
                    )
                  })}
                </div>
              )}
              {form.hrmsRoles.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Selected: {form.hrmsRoles.map(s => getRoleName(s)).join(", ")}
                </p>
              )}
            </div>

            {/* Permissions — show after HRMS role selected (not for worker) */}
            {form.hrmsRoles.length > 0 && !form.hrmsRoles.every(r => r === 'worker') && (
              <div className="space-y-2 col-span-2 border-t pt-4">
                <div>
                  <Label className="text-base font-semibold">Permissions</Label>
                  <p className="text-xs text-muted-foreground mt-1">
                    Auto-filled from role defaults — adjust as needed. Changes here apply only to this employee and do not affect the role.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2 p-3 bg-gray-50 border rounded-lg max-h-52 overflow-y-auto">
                  {FeatureModulesDropdown.filter(m => m.key !== 'OTHER').map(module => (
                    <div key={module.key} className="flex items-center space-x-2 hover:bg-white p-2 rounded transition-colors">
                      <Checkbox
                        id={`perm-${module.key}`}
                        checked={form.permissions.includes(module.key)}
                        onCheckedChange={(checked) => {
                          setForm(prev => ({
                            ...prev,
                            permissions: checked
                              ? [...prev.permissions, module.key]
                              : prev.permissions.filter(p => p !== module.key),
                          }))
                        }}
                      />
                      <label htmlFor={`perm-${module.key}`} className="text-sm font-medium cursor-pointer flex-1">
                        {module.label}
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1">
              <Label>Date of Joining</Label>
              <DatePicker
                value={form.dateOfJoining ? new Date(form.dateOfJoining + "T12:00:00") : undefined}
                onChange={date => setForm({ ...form, dateOfJoining: date ? date.toISOString().split("T")[0] : "" })}
              />
            </div>
            <div className="space-y-1">
              <Label>Gender</Label>
              <Select
                value={form.gender || "not_specified"}
                onValueChange={v => setForm({ ...form, gender: v === "not_specified" ? "" : v })}
              >
                <SelectTrigger><SelectValue placeholder="Select gender" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="not_specified">Not specified</SelectItem>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1 col-span-2">
              <Label>Employee Status</Label>
              <Select value={form.employeeStatus} onValueChange={v => setForm({ ...form, employeeStatus: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                  <SelectItem value="on_leave">On Leave</SelectItem>
                  <SelectItem value="resigned">Resigned</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Manager */}
            <div className="space-y-1 col-span-2">
              <Label>Assigned Manager</Label>
              <Select value={form.managerId || "none"} onValueChange={v => setForm({ ...form, managerId: v === "none" ? "" : v })}>
                <SelectTrigger><SelectValue placeholder="Select manager" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No manager</SelectItem>
                  {employees.filter(e => e.role === "manager").map(e => (
                    <SelectItem key={e.id} value={e.id}>{e.firstName} {e.lastName}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Shift Timing */}
            <div className="space-y-1">
              <Label>Shift Start</Label>
              <Input type="time" value={form.shiftStart} onChange={e => setForm({ ...form, shiftStart: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label>Shift End</Label>
              <Input type="time" value={form.shiftEnd} onChange={e => setForm({ ...form, shiftEnd: e.target.value })} />
            </div>

            {/* Office assignment */}
            <div className="space-y-1 col-span-2">
              <Label className="text-sm font-medium">Office / Branch</Label>
              <p className="text-xs text-muted-foreground">
                Used to validate attendance check-in location.{" "}
                {offices.length === 0 && (
                  <>
                    No offices exist yet — create one in{" "}
                    <strong>HRMS → Offices</strong> first.
                  </>
                )}
              </p>
            </div>
            <div className="space-y-1 col-span-2">
              <Select
                value={form.officeId || "none"}
                onValueChange={(v) => handleOfficeChange(v === "none" ? "" : v)}
                disabled={offices.length === 0}
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={
                      offices.length === 0
                        ? "No offices available"
                        : "Select office"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No office assigned</SelectItem>
                  {offices.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.name}
                      {o.address ? ` — ${o.address}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {form.officeId && (
                <p className="text-xs text-muted-foreground">
                  {form.officeLatitude && form.officeLongitude ? (
                    <>
                      Lat {form.officeLatitude}, Lng {form.officeLongitude},
                      Radius {form.officeRadius}m
                    </>
                  ) : (
                    <>No GPS coordinates — attendance location validation is skipped for this office.</>
                  )}
                </p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {editEmployee ? "Update Employee" : "Create Employee"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Confirm Dialog */}
      <AlertDialog open={confirmDialog.open} onOpenChange={open => setConfirmDialog(p => ({ ...p, open }))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmDialog.title}</AlertDialogTitle>
            <AlertDialogDescription>{confirmDialog.description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => { confirmDialog.action(); setConfirmDialog(p => ({ ...p, open: false })) }}
              className={confirmDialog.variant === "destructive" ? "bg-destructive hover:bg-destructive/90" : ""}
            >
              Confirm
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <PlanWarningDialog
        open={isPlanWarningOpen}
        onOpenChange={setIsPlanWarningOpen}
        action="add an employee"
      />
    </div>
  )
}
