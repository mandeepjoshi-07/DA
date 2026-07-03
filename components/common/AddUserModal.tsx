"use client"

import { useState, useEffect } from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Loader2, TriangleAlert } from "lucide-react"
import { toast } from "sonner"
import { createUserSchema, type CreateUserFormData } from "@/lib/validations/user.validation"
import { FeatureModulesDropdown } from "@/lib/enums/feature-module"
import { PasswordInput } from "@/components/ui/password-input"
import PhoneInput from "@/components/common/PhoneInput"
import { getDefaultPermissions } from "@/lib/constants/role-permissions"
import api from "@/lib/axios"
import { useAuth } from "@/contexts/AuthContext"
import { detectCountryFromPhone } from "@/lib/utils/phone-validation"

interface AddUserModalProps {
  open: boolean
  onClose: () => void
  onUserCreated: (user: { id: string; firstName: string; lastName: string; email: string }) => void
  defaultRole?: string
  lockRole?: boolean
  title?: string
  allowedRoles?: string[]
}

export function AddUserModal({ open, onClose, onUserCreated, defaultRole, lockRole, title, allowedRoles }: AddUserModalProps) {
  const [submitting, setSubmitting] = useState(false)
  const { user } = useAuth()
  const defaultPhoneCountry = user?.phone ? detectCountryFromPhone(user.phone) ?? undefined : undefined
  const [hrmsRoles, setHrmsRoles] = useState<{ slug: string; name: string; defaultPermissions: string[] }[]>([])
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([])
  const [limitChecking, setLimitChecking] = useState(false)
  const [limitBlocked, setLimitBlocked] = useState(false)
  const [limitInfo, setLimitInfo] = useState<{ current: number; max: number } | null>(null)

  useEffect(() => {
    fetch("/api/hrms/roles")
      .then(r => r.json())
      .then(d => { if (d.success) setHrmsRoles(d.data) })
      .catch(() => {})
  }, [])

  // Check user limit whenever modal opens
  useEffect(() => {
    if (!open) return
    setLimitBlocked(false)
    setLimitInfo(null)
    setLimitChecking(true)
    api.get("/api/admin/users?page=1&pageSize=1", { suppressErrorToast: true } as any)
      .then(r => {
        if (r.data?.success) {
          const { userLimit, allUsersCount } = r.data.stats || {}
          if (userLimit != null && allUsersCount >= userLimit) {
            setLimitBlocked(true)
            setLimitInfo({ current: allUsersCount, max: userLimit })
          }
        }
      })
      .catch(() => {})
      .finally(() => setLimitChecking(false))
  }, [open])

  const form = useForm<CreateUserFormData>({
    resolver: zodResolver(createUserSchema),
    mode: "onChange",
    defaultValues: { name: "", email: "", role: defaultRole ?? "", phone: "", department: "" },
  })

  const getDefaultPermissionsForRole = (role: string): string[] => {
    const hrmsRole = hrmsRoles.find(r => r.slug === role)
    if (hrmsRole?.defaultPermissions?.length) return hrmsRole.defaultPermissions
    return getDefaultPermissions(role)
  }

  const watchedRole = form.watch("role")

  // Apply defaultRole when modal opens (after hrmsRoles may have loaded)
  useEffect(() => {
    if (open && defaultRole) {
      form.setValue("role", defaultRole)
      setSelectedPermissions(getDefaultPermissionsForRole(defaultRole))
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultRole, hrmsRoles])

  const handleClose = () => {
    form.reset({ name: "", email: "", role: defaultRole ?? "", phone: "", department: "" })
    setSelectedPermissions([])
    onClose()
  }

  const handleSubmit = async (data: CreateUserFormData) => {
    try {
      setSubmitting(true)
      const payload = {
        ...data,
        permissions: data.role !== "worker" ? selectedPermissions : undefined,
      }
      const response = await api.post("/api/admin/users", payload)
      if (response.status === 200 && response.data?.success) {
        const created = response.data.data
        toast.success("User added successfully")
        onUserCreated({
          id: created.id,
          firstName: created.firstName,
          lastName: created.lastName,
          email: created.email,
        })
        handleClose()
      } else {
        toast.error(response.data?.error || "Failed to create user")
      }
    } catch (error: any) {
      const msg = error?.response?.data?.error || "Failed to create user"
      toast.error(msg)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={open => { if (!open) handleClose() }}>
      <DialogContent className="sm:max-w-[650px] flex flex-col max-h-[90vh] p-0 gap-0">
        {/* Static Header */}
        <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
          <DialogTitle>{title ?? "Add New User"}</DialogTitle>
        </DialogHeader>

        {/* Limit Check Loading / Blocked / Form */}
        {limitChecking ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : limitBlocked ? (
          <div className="flex flex-col items-center justify-center px-6 py-10 gap-4 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-red-100 dark:bg-red-500/20">
              <TriangleAlert className="h-7 w-7 text-red-600 dark:text-red-400" />
            </div>
            <div>
              <p className="text-base font-semibold text-foreground">User Limit Reached</p>
              {limitInfo && (
                <p className="text-sm text-muted-foreground mt-1">
                  Your plan allows a maximum of <strong>{limitInfo.max}</strong> users. You currently have <strong>{limitInfo.current}</strong> users.
                </p>
              )}
              <p className="text-sm text-muted-foreground mt-2">
                Please contact your super admin or support team to increase your user limit.
              </p>
            </div>
            <Button variant="outline" onClick={handleClose}>Close</Button>
          </div>
        ) : (
          /* Scrollable Body + Footer */
          <form onSubmit={form.handleSubmit(handleSubmit)} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Name */}
              <div className="space-y-2">
                <Label htmlFor="u-name">Full Name <span className="text-red-500">*</span></Label>
                <Input
                  id="u-name"
                  {...form.register("name")}
                  placeholder="Enter full name"
                  className={form.formState.errors.name ? "border-red-500" : ""}
                />
                {form.formState.errors.name && (
                  <p className="text-sm text-red-500">{form.formState.errors.name.message}</p>
                )}
              </div>

              {/* Email */}
              <div className="space-y-2">
                <Label htmlFor="u-email">Email <span className="text-red-500">*</span></Label>
                <Input
                  id="u-email"
                  type="email"
                  {...form.register("email")}
                  placeholder="Enter email address"
                  className={form.formState.errors.email ? "border-red-500" : ""}
                />
                {form.formState.errors.email && (
                  <p className="text-sm text-red-500">{form.formState.errors.email.message}</p>
                )}
              </div>

              {/* Password */}
              <div className="space-y-2">
                <Label htmlFor="u-password">Password <span className="text-red-500">*</span></Label>
                <PasswordInput
                  id="u-password"
                  {...form.register("password")}
                  placeholder="Set an initial password"
                  showValidation={true}
                  className={form.formState.errors.password ? "border-red-500" : ""}
                />
                {form.formState.errors.password && (
                  <p className="text-sm text-red-500">{form.formState.errors.password.message}</p>
                )}
              </div>

              {/* Role */}
              <div className="space-y-2">
                <Label htmlFor="u-role">Role <span className="text-red-500">*</span></Label>
                <Controller
                  control={form.control}
                  name="role"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      disabled={lockRole}
                      onValueChange={val => {
                        field.onChange(val)
                        setSelectedPermissions(getDefaultPermissionsForRole(val))
                      }}
                    >
                      <SelectTrigger className={`bg-background border-border text-foreground ${form.formState.errors.role ? "border-red-500" : ""} ${lockRole ? "opacity-60 cursor-not-allowed" : ""}`}>
                        <SelectValue placeholder="Select a role" />
                      </SelectTrigger>
                      <SelectContent className="bg-card border-border">
                        {hrmsRoles.length > 0 ? (
                          hrmsRoles
                            .filter(r => !allowedRoles || allowedRoles.includes(r.slug))
                            .map(r => <SelectItem key={r.slug} value={r.slug} className="text-foreground hover:bg-accent">{r.name}</SelectItem>)
                        ) : (
                          <>
                            {(!allowedRoles || allowedRoles.includes('admin')) && <SelectItem value="admin" className="text-foreground hover:bg-accent">Admin</SelectItem>}
                            {(!allowedRoles || allowedRoles.includes('manager')) && <SelectItem value="manager" className="text-foreground hover:bg-accent">Manager</SelectItem>}
                            {(!allowedRoles || allowedRoles.includes('user')) && <SelectItem value="user" className="text-foreground hover:bg-accent">User</SelectItem>}
                            {(!allowedRoles || allowedRoles.includes('technician')) && <SelectItem value="technician" className="text-foreground hover:bg-accent">Technician</SelectItem>}
                            {(!allowedRoles || allowedRoles.includes('worker')) && <SelectItem value="worker" className="text-foreground hover:bg-accent">Associate</SelectItem>}
                          </>
                        )}
                      </SelectContent>
                    </Select>
                  )}
                />
                {form.formState.errors.role && (
                  <p className="text-sm text-red-500">{form.formState.errors.role.message}</p>
                )}
              </div>

              {/* Phone */}
              <div className="space-y-2 mt-1">
                <Controller
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <PhoneInput
                      label="Phone Number"
                      value={field.value || ""}
                      onChange={field.onChange}
                      placeholder="Enter phone number"
                      error={form.formState.errors.phone?.message}
                      showFlags={true}
                      autoDetectCountry={true}
                      defaultCountry={defaultPhoneCountry}
                    />
                  )}
                />
              </div>

              {/* Department */}
              <div className="space-y-2">
                <Label htmlFor="u-dept">Department (Optional)</Label>
                <Input
                  id="u-dept"
                  {...form.register("department")}
                  placeholder="Enter department"
                />
              </div>
            </div>

            {/* Permissions — hide for worker / super_admin */}
            {watchedRole && watchedRole !== "worker" && watchedRole !== "super_admin" && (
              <div className="space-y-3 border-t pt-4">
                <div>
                  <Label className="text-base font-semibold">Permissions</Label>
                  <p className="text-xs text-muted-foreground mt-1">
                    Auto-filled from role defaults — adjust as needed.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2 p-4 bg-gray-50 border rounded-lg">
                  {FeatureModulesDropdown.filter(m => m.key !== "OTHER").map(module => (
                    <label key={module.key} className="flex items-center gap-2 text-sm cursor-pointer hover:bg-white p-1.5 rounded">
                      <input
                        type="checkbox"
                        className="rounded"
                        checked={selectedPermissions.includes(module.key)}
                        onChange={e => {
                          setSelectedPermissions(prev =>
                            e.target.checked
                              ? [...prev, module.key]
                              : prev.filter(p => p !== module.key)
                          )
                        }}
                      />
                      {module.label}
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Static Footer */}
          <DialogFooter className="px-6 py-4 border-t shrink-0">
            <Button type="button" variant="outline" onClick={handleClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Add User
            </Button>
          </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
