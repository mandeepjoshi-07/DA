"use client"

import { useState, useEffect } from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Switch } from "@/components/ui/switch"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"

import {
  User,
  Shield,
  Bell,
  Key,
  Save,
  Upload,
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react"
import { PasswordInput } from "@/components/ui/password-input"
import PhoneInput from "@/components/common/PhoneInput"
import { toast, showErrorToast } from "@/lib/utils/toast"
import { profileService } from "@/lib/services/profile.service"
import {
  updateProfileSchema,
  changePasswordSchema,
  notificationPreferencesSchema,
  securitySettingsSchema,
  type UpdateProfileFormData,
  type ChangePasswordFormData,
  type NotificationPreferencesFormData,
  type SecuritySettingsFormData,
} from "@/lib/validations/profile.validation"

export default function ProfilePage() {
  const [activeTab, setActiveTab] = useState("personal")
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(true)

  // Profile form
  const profileForm = useForm<UpdateProfileFormData>({
    resolver: zodResolver(updateProfileSchema),
    mode: "onChange", // Validate on change for better UX
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      company: "",
    },
  })

  // Password form
  const passwordForm = useForm<ChangePasswordFormData>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  })

  // Notification form
  const notificationForm = useForm<NotificationPreferencesFormData>({
    resolver: zodResolver(notificationPreferencesSchema),
    defaultValues: {
      emailNotifications: true,
      smsNotifications: false,
      projectUpdates: true,
      invoiceReminders: true,
      maintenanceAlerts: true,
      systemUpdates: false,
      marketingEmails: false,
    },
  })

  // Security form
  const securityForm = useForm<SecuritySettingsFormData>({
    resolver: zodResolver(securitySettingsSchema),
    defaultValues: {
      twoFactorEnabled: false,
      sessionTimeout: "30",
      loginAlerts: true,
    },
  })

  // Load initial data
  useEffect(() => {
    const loadData = async () => {
      try {
        setIsLoading(true)

        // Load profile data
        const profile:any = await profileService.getProfile()
        profileForm.reset({
          firstName: profile.data.firstName,
          lastName: profile.data.lastName,
          email: profile.data.email,
          phone: profile.data.phone || "",
          company: profile.data.company || "",
        })
        
        // Trigger validation after form is populated
        setTimeout(() => {
          profileForm.trigger()
          // Specifically trigger phone validation
          profileForm.trigger("phone")
        }, 100)

        // Load notification preferences
        const notifications:any = await profileService.getNotificationPreferences()
        notificationForm.reset(notifications.data)

        // Load security settings
        const security:any = await profileService.getSecuritySettings()
        securityForm.reset(security.data);

      } catch (error) {
        toast.error("Failed to load profile data")
        console.error("Error loading profile data:", error)
      } finally {
        setIsLoading(false)
      }
    }

    loadData()
  }, [profileForm, notificationForm, securityForm])


  const handleProfileUpdate = async (data: UpdateProfileFormData) => {
    // Additional validation check
    if (!data.phone || data.phone.trim() === "") {
      toast.error("Phone number is required")
      return
    }
    
    try {
      const response: any = await profileService.updateProfile(data)
      if (response.success) {
        toast.success("Profile updated successfully!")
      } else {
        showErrorToast(response.message || "Failed to update profile")
      }
    } catch (error) {
      showErrorToast("Failed to update profile")
      console.error("Error updating profile:", error)
    }
  }

  const handlePasswordChange = async (data: ChangePasswordFormData) => {
    try {
      const response:any = await profileService.changePassword(data)
      if (response.success) {
        toast.success("Password changed successfully!")
        passwordForm.reset()
      } else {
        toast.error(response.message || "Failed to change password")
      }
    } catch (error) {
      toast.error("Failed to change password")
      console.error("Error changing password:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleNotificationUpdate = async (data: NotificationPreferencesFormData) => {
    try {
      await profileService.updateNotificationPreferences(data)
      toast.success("Notification preferences updated!")
    } catch (error) {
      toast.error("Failed to update notification preferences")
      console.error("Error updating notifications:", error)
    }
  }

  const handleSecurityUpdate = async (data: SecuritySettingsFormData) => {
    try {
      await profileService.updateSecuritySettings(data)
      toast.success("Security settings updated!")
    } catch (error) {
      toast.error("Failed to update security settings")
      console.error("Error updating security settings:", error)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  const profileData = profileForm.getValues()
  
  // Debug: Log form state
  console.log("Profile form state:", {
    isValid: profileForm.formState.isValid,
    errors: profileForm.formState.errors,
    phoneValue: profileForm.watch("phone"),
    isSubmitting: profileForm.formState.isSubmitting
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Profile Settings</h1>
        <p className="text-muted-foreground">Manage your account settings and preferences</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="personal">Personal Info</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
        </TabsList>

        {/* Personal Information Tab */}
        <TabsContent value="personal" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                Personal Information
              </CardTitle>
              <CardDescription>Update your personal information and contact details</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={profileForm.handleSubmit(handleProfileUpdate)} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="firstName">First Name <span className="text-red-500">*</span></Label>
                    <Input
                      id="firstName"
                      {...profileForm.register("firstName")}
                      placeholder="Enter your first name"
                    />
                    {profileForm.formState.errors.firstName && (
                      <p className="text-sm text-red-500">{profileForm.formState.errors.firstName.message}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="lastName">Last Name <span className="text-red-500">*</span></Label>
                    <Input
                      id="lastName"
                      {...profileForm.register("lastName")}
                      placeholder="Enter your last name"
                    />
                    {profileForm.formState.errors.lastName && (
                      <p className="text-sm text-red-500">{profileForm.formState.errors.lastName.message}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email">Email <span className="text-red-500">*</span></Label>
                  <Input
                    id="email"
                    type="email"
                    {...profileForm.register("email")}
                    placeholder="Enter your email address"
                  />
                  {profileForm.formState.errors.email && (
                    <p className="text-sm text-red-500">{profileForm.formState.errors.email.message}</p>
                  )}
                </div>

                <Controller
                  control={profileForm.control}
                  name="phone"
                  rules={{
                    required: "Phone number is required",
                    validate: (value) => {
                      if (!value || value.trim() === "") {
                        return "Phone number is required"
                      }
                      if (!/^[+]?[1-9][\d]{0,15}$/.test(value.replace(/[\s\-()]/g, ""))) {
                        return "Please enter a valid phone number with country code"
                      }
                      return true
                    }
                  }}
                  render={({ field, fieldState }) => (
                    <div className="space-y-2">
                      <PhoneInput
                        label="Phone Number"
                        value={field.value || ""}
                        onChange={(value) => {
                          field.onChange(value)
                          // Trigger validation immediately
                          profileForm.trigger("phone")
                        }}
                        placeholder="Enter your phone number"
                        required={true}
                        showFlags={true}
                        autoDetectCountry={true}
                        error={fieldState.error?.message}
                        showSuccessMessage={false}
                      />
                      {/* {fieldState.error && (
                        <p className="text-sm text-red-500">{fieldState.error.message}</p>
                      )} */}
                    </div>
                  )}
                />

                <div className="space-y-2">
                  <Label htmlFor="company">Company</Label>
                  <Input
                    id="company"
                    {...profileForm.register("company")}
                    placeholder="Enter your company name"
                    disabled
                  />
                  <p className="text-sm text-muted-foreground">Company information is managed by your administrator</p>
                </div>

                <Button
                  type="submit"
                  className="flex items-center gap-2"
                  disabled={profileForm.formState.isSubmitting || !profileForm.formState.isValid}
                >
                  {profileForm.formState.isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Save Changes
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Security Tab */}
        <TabsContent value="security" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Key className="h-5 w-5" />
                Change Password
              </CardTitle>
              <CardDescription>Update your password to keep your account secure</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={passwordForm.handleSubmit(handlePasswordChange)} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="currentPassword">Current Password</Label>
                  <PasswordInput
                    id="currentPassword"
                    {...passwordForm.register("currentPassword")}
                    placeholder="Enter your current password"
                    showPasswordToggle={true}
                    showValidation={false}
                  />
                  {passwordForm.formState.errors.currentPassword && (
                    <p className="text-sm text-red-500">{passwordForm.formState.errors.currentPassword.message}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="newPassword">New Password</Label>
                  <PasswordInput
                    id="newPassword"
                    {...passwordForm.register("newPassword")}
                    placeholder="Enter your new password"
                    showPasswordToggle={true}
                    showValidation={true}
                  />
                  {passwordForm.formState.errors.newPassword && (
                    <p className="text-sm text-red-500">{passwordForm.formState.errors.newPassword.message}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">Confirm New Password</Label>
                  <PasswordInput
                    id="confirmPassword"
                    {...passwordForm.register("confirmPassword")}
                    placeholder="Confirm your new password"
                    showPasswordToggle={true}
                    showValidation={false}
                  />
                  {passwordForm.formState.errors.confirmPassword && (
                    <p className="text-sm text-red-500">{passwordForm.formState.errors.confirmPassword.message}</p>
                  )}
                </div>

                <Button
                  type="submit"
                  className="flex items-center gap-2"
                  disabled={passwordForm.formState.isSubmitting}
                >
                  {passwordForm.formState.isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Key className="h-4 w-4" />
                  )}
                  Change Password
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Security Settings
              </CardTitle>
              <CardDescription>Configure additional security features for your account</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={securityForm.handleSubmit(handleSecurityUpdate)} className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Two-Factor Authentication</Label>
                    <p className="text-sm text-muted-foreground">
                      Add an extra layer of security to your account
                    </p>
                  </div>
                  <Switch
                    checked={securityForm.watch("twoFactorEnabled")}
                    onCheckedChange={(checked) => securityForm.setValue("twoFactorEnabled", checked)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="sessionTimeout">Session Timeout (minutes)</Label>
                  <select 
                    value={securityForm.watch("sessionTimeout")} 
                    onChange={(e) => securityForm.setValue("sessionTimeout", e.target.value)}
                    className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="" disabled>Select timeout</option>
                    <option value="15">15 minutes</option>
                    <option value="30">30 minutes</option>
                    <option value="60">1 hour</option>
                    <option value="120">2 hours</option>
                    <option value="480">8 hours</option>
                  </select>
                  {securityForm.formState.errors.sessionTimeout && (
                    <p className="text-sm text-red-500">{securityForm.formState.errors.sessionTimeout.message}</p>
                  )}
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Login Alerts</Label>
                    <p className="text-sm text-muted-foreground">
                      Get notified of new login attempts to your account
                    </p>
                  </div>
                  <Switch
                    checked={securityForm.watch("loginAlerts")}
                    onCheckedChange={(checked) => securityForm.setValue("loginAlerts", checked)}
                  />
                </div>

                <Button
                  type="submit"
                  className="flex items-center gap-2"
                  disabled={securityForm.formState.isSubmitting}
                >
                  {securityForm.formState.isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Save Security Settings
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Notifications Tab */}
        <TabsContent value="notifications" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-5 w-5" />
                Notification Preferences
              </CardTitle>
              <CardDescription>Choose how and when you want to be notified</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={notificationForm.handleSubmit(handleNotificationUpdate)} className="space-y-4">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Email Notifications</Label>
                      <p className="text-sm text-muted-foreground">Receive notifications via email</p>
                    </div>
                    <Switch
                      checked={notificationForm.watch("emailNotifications")}
                      onCheckedChange={(checked) => notificationForm.setValue("emailNotifications", checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>SMS Notifications</Label>
                      <p className="text-sm text-muted-foreground">Receive notifications via SMS</p>
                    </div>
                    <Switch
                      checked={notificationForm.watch("smsNotifications")}
                      onCheckedChange={(checked) => notificationForm.setValue("smsNotifications", checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Project Updates</Label>
                      <p className="text-sm text-muted-foreground">Notifications about project progress and changes</p>
                    </div>
                    <Switch
                      checked={notificationForm.watch("projectUpdates")}
                      onCheckedChange={(checked) => notificationForm.setValue("projectUpdates", checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Invoice Reminders</Label>
                      <p className="text-sm text-muted-foreground">Reminders about pending and overdue invoices</p>
                    </div>
                    <Switch
                      checked={notificationForm.watch("invoiceReminders")}
                      onCheckedChange={(checked) => notificationForm.setValue("invoiceReminders", checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Maintenance Alerts</Label>
                      <p className="text-sm text-muted-foreground">Alerts about scheduled and overdue maintenance</p>
                    </div>
                    <Switch
                      checked={notificationForm.watch("maintenanceAlerts")}
                      onCheckedChange={(checked) => notificationForm.setValue("maintenanceAlerts", checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>System Updates</Label>
                      <p className="text-sm text-muted-foreground">
                        Notifications about system updates and new features
                      </p>
                    </div>
                    <Switch
                      checked={notificationForm.watch("systemUpdates")}
                      onCheckedChange={(checked) => notificationForm.setValue("systemUpdates", checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Marketing Emails</Label>
                      <p className="text-sm text-muted-foreground">Promotional emails and product updates</p>
                    </div>
                    <Switch
                      checked={notificationForm.watch("marketingEmails")}
                      onCheckedChange={(checked) => notificationForm.setValue("marketingEmails", checked)}
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  className="flex items-center gap-2"
                  disabled={notificationForm.formState.isSubmitting}
                >
                  {notificationForm.formState.isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Save Notification Preferences
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

      </Tabs>
    </div>
  )
}
