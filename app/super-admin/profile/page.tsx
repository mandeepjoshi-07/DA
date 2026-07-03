"use client"

import { useState, useEffect } from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { toast } from "sonner"
import PhoneInput from "@/components/common/PhoneInput"
import {
  User,
  MapPin,
  Calendar,
  Shield,
  Key,
  Bell,
  Save,
  Upload,
  CheckCircle,
  AlertTriangle,
  Clock,
  Activity,
} from "lucide-react"

// Import services and validation
import { superAdminProfileService } from "@/lib/services/super-admin-profile.service"
import {
  updateSuperAdminProfileSchema,
  changeSuperAdminPasswordSchema,
  superAdminSecuritySettingsSchema,
  type UpdateSuperAdminProfileFormData,
  type ChangeSuperAdminPasswordFormData,
  type SuperAdminSecuritySettingsFormData,
} from "@/lib/validations/super-admin-profile.validation"

export default function SuperAdminProfilePage() {
  const [isLoading, setIsLoading] = useState(false)
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle")
  const [activityLog, setActivityLog] = useState<any[]>([])

  // Profile form
  const profileForm = useForm<UpdateSuperAdminProfileFormData>({
    resolver: zodResolver(updateSuperAdminProfileSchema as any),
    mode: "onChange", // Enable real-time validation
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
    },
  })

  // Password form
  const passwordForm = useForm<ChangeSuperAdminPasswordFormData>({
    resolver: zodResolver(changeSuperAdminPasswordSchema as any),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  })

  // Security settings form
  const securityForm = useForm<SuperAdminSecuritySettingsFormData>({
    resolver: zodResolver(superAdminSecuritySettingsSchema as any),
    defaultValues: {
      twoFactorEnabled: true,
      emailNotifications: true,
      smsNotifications: false,
      loginAlerts: true,
      sessionTimeout: 30,
      allowedIPs: "",
    },
  })

  // Load initial data
  useEffect(() => {
    const loadData = async () => {
      try {
        setIsLoading(true)

        // Load profile data
        const profile: any = await superAdminProfileService.getProfile();
        profileForm.reset({
          firstName: profile.data.firstName,
          lastName: profile.data.lastName,
          email: profile.data.email,
          phone: profile.data.phone || "",
        })

        // Trigger validation after form is populated
        setTimeout(() => {
          profileForm.trigger()
        }, 100)

        // // Load security settings
        const res: any = await superAdminProfileService.getSecuritySettings();
        const securitySettings = res.data;
        securityForm.reset({
          twoFactorEnabled: securitySettings.twoFactorEnabled,
          emailNotifications: securitySettings.emailNotifications,
          smsNotifications: securitySettings.smsNotifications,
          loginAlerts: securitySettings.loginAlerts,
          sessionTimeout: securitySettings.sessionTimeout,
          allowedIPs: securitySettings.allowedIPs || "",
        })

        // Load activity log
        const activities: any = await superAdminProfileService.getRecentActivity();
        setActivityLog(activities.data || []);
      } catch (error) {
        console.error("Error loading profile data:", error)
        toast.error("Failed to load profile data")
      } finally {
        setIsLoading(false)
      }
    }

    loadData()
  }, [profileForm, securityForm])

  const handleSaveProfile = async (data: UpdateSuperAdminProfileFormData) => {
    // Additional validation check
    if (!data.phone || data.phone.trim() === "") {
      toast.error("Phone number is required")
      return
    }

    try {
      setIsLoading(true)
      setSaveStatus("saving")

      await superAdminProfileService.updateProfile(data)

      setSaveStatus("saved")
      toast.success("Profile updated successfully")

      // Reset status after 3 seconds
      setTimeout(() => setSaveStatus("idle"), 3000)
    } catch (error) {
      setSaveStatus("error")
      toast.error("Failed to update profile")
    } finally {
      setIsLoading(false)
    }
  }

  const handleChangePassword = async (data: ChangeSuperAdminPasswordFormData) => {
    try {
      setIsLoading(true)
      setSaveStatus("saving")

      await superAdminProfileService.changePassword(data)

      setSaveStatus("saved")
      passwordForm.reset()
      toast.success("Password changed successfully")

      // Reset status after 3 seconds
      setTimeout(() => setSaveStatus("idle"), 3000)
    } catch (error) {
      setSaveStatus("error")
      toast.error("Failed to change password")
    } finally {
      setIsLoading(false)
    }
  }

  const handleSaveSecuritySettings = async (data: SuperAdminSecuritySettingsFormData) => {
    try {
      setIsLoading(true)
      setSaveStatus("saving")

      await superAdminProfileService.updateSecuritySettings(data)

      setSaveStatus("saved")
      toast.success("Security settings updated successfully")

      // Reset status after 3 seconds
      setTimeout(() => setSaveStatus("idle"), 3000)
    } catch (error) {
      setSaveStatus("error")
      toast.error("Failed to update security settings")
    } finally {
      setIsLoading(false)
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "success":
        return <CheckCircle className="h-4 w-4 text-green-600" />
      case "failed":
        return <AlertTriangle className="h-4 w-4 text-red-600" />
      case "warning":
        return <AlertTriangle className="h-4 w-4 text-orange-600" />
      default:
        return <Clock className="h-4 w-4 text-gray-600" />
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Profile Settings</h1>
          <p className="text-muted-foreground">Manage your account settings and preferences</p>
        </div>
        <div className="flex items-center gap-2">
          {saveStatus === "saved" && (
            <Badge variant="secondary" className="bg-green-100 text-green-800">
              <CheckCircle className="h-3 w-3 mr-1" />
              Saved
            </Badge>
          )}
          {saveStatus === "saving" && (
            <Badge variant="secondary">
              <Clock className="h-3 w-3 mr-1 animate-spin" />
              Saving...
            </Badge>
          )}
        </div>
      </div>

      <Tabs defaultValue="profile" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="profile" className="flex items-center gap-2">
            <User className="h-4 w-4" />
            Profile
          </TabsTrigger>
          <TabsTrigger value="security" className="flex items-center gap-2">
            <Shield className="h-4 w-4" />
            Security
          </TabsTrigger>
          <TabsTrigger value="notifications" className="flex items-center gap-2">
            <Bell className="h-4 w-4" />
            Notifications
          </TabsTrigger>
          <TabsTrigger value="activity" className="flex items-center gap-2">
            <Activity className="h-4 w-4" />
            Activity
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                Personal Information
              </CardTitle>
              <CardDescription>Update your personal details and contact information</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <form onSubmit={profileForm.handleSubmit(handleSaveProfile)}>
                <div className="grid grid-cols-2 gap-6">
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

                <div className="grid grid-cols-2 gap-6 mt-2">
                  <div className="space-y-2">
                    <Label htmlFor="email">Email Address <span className="text-red-500">*</span></Label>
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
                  <div className="space-y-2">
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
                        <div className="space-y-2 mt-3">
                          <PhoneInput
                            label="Phone Number"
                            value={field.value || ""}
                            onChange={(value) => {
                              field.onChange(value)
                              profileForm.trigger("phone") // Trigger validation immediately
                            }}
                            placeholder="Enter your phone number"
                            required={true}
                            showFlags={true}
                            autoDetectCountry={true}
                            error={fieldState.error?.message}
                            showSuccessMessage={false}
                          />
                          {fieldState.error && (
                            <p className="text-sm text-red-500">{fieldState.error.message}</p>
                          )}
                        </div>
                      )}
                    />
                  </div>
                </div>


                <div className="flex justify-end mt-2">
                  <Button
                    type="submit"
                    disabled={isLoading || !profileForm.formState.isValid}
                  >
                    <Save className="h-4 w-4 mr-2" />
                    Save Changes
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Security Settings
              </CardTitle>
              <CardDescription>Manage your account security and access controls</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <Alert>
                <Shield className="h-4 w-4" />
                <AlertDescription>
                  As a super administrator, enhanced security measures are required for your account.
                </AlertDescription>
              </Alert>

              <form onSubmit={securityForm.handleSubmit(handleSaveSecuritySettings)}>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Two-Factor Authentication</Label>
                      <p className="text-sm text-muted-foreground">Add an extra layer of security to your account</p>
                    </div>
                    <Switch
                      checked={securityForm.watch("twoFactorEnabled")}
                      onCheckedChange={(checked) => securityForm.setValue("twoFactorEnabled", checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Login Alerts</Label>
                      <p className="text-sm text-muted-foreground">Get notified of new login attempts</p>
                    </div>
                    <Switch
                      checked={securityForm.watch("loginAlerts")}
                      onCheckedChange={(checked) => securityForm.setValue("loginAlerts", checked)}
                    />
                  </div>
                </div>

                <Separator />

                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="sessionTimeout">Session Timeout (minutes)</Label>
                    <Input
                      id="sessionTimeout"
                      type="number"
                      {...securityForm.register("sessionTimeout", { valueAsNumber: true })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="allowedIPs">Allowed IP Addresses</Label>
                    <Textarea
                      id="allowedIPs"
                      {...securityForm.register("allowedIPs")}
                      placeholder="Enter IP addresses or ranges, separated by commas"
                      rows={3}
                    />
                    <p className="text-xs text-muted-foreground">Leave empty to allow access from any IP address</p>
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <Button variant="outline" type="button">
                    <Key className="h-4 w-4 mr-2" />
                    Change Password
                  </Button>
                  <Button type="submit" disabled={isLoading}>
                    <Save className="h-4 w-4 mr-2" />
                    Save Security Settings
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-5 w-5" />
                Notification Preferences
              </CardTitle>
              <CardDescription>Choose how you want to be notified about system events</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Email Notifications</Label>
                    <p className="text-sm text-muted-foreground">Receive notifications via email</p>
                  </div>
                  <Switch
                    checked={securityForm.watch("emailNotifications")}
                    onCheckedChange={(checked) => securityForm.setValue("emailNotifications", checked)}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <Label>SMS Notifications</Label>
                    <p className="text-sm text-muted-foreground">Receive critical alerts via SMS</p>
                  </div>
                  <Switch
                    checked={securityForm.watch("smsNotifications")}
                    onCheckedChange={(checked) => securityForm.setValue("smsNotifications", checked)}
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <Button onClick={securityForm.handleSubmit(handleSaveSecuritySettings)} disabled={isLoading}>
                  <Save className="h-4 w-4 mr-2" />
                  Save Preferences
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="activity" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5" />
                Recent Activity
              </CardTitle>
              <CardDescription>View your recent account activity and login history</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {activityLog?.map((activity) => (
                  <div key={activity.id || Date.now()} className="flex items-start gap-4 p-4 border rounded-lg">
                    <div className="mt-1">{getStatusIcon(activity.status)}</div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <h4 className="font-medium">{activity.action}</h4>
                        <Badge variant={activity.status === "success" ? "secondary" : "destructive"}>
                          {activity.status}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">{activity.description}</p>
                      <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {activity.timestamp}
                        </span>
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {activity.ip}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
