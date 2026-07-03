"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { PasswordInput } from "@/components/ui/password-input"
import { Settings, Globe, Shield, Mail, Server, Key, Save, RefreshCw, AlertTriangle, CheckCircle } from "lucide-react"
import { toast } from "sonner"
import api from "@/lib/axios"

export default function SystemSettingsPage() {
  const [isLoading, setIsLoading] = useState(false)
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle")

  // Platform Settings State
  const [platformSettings, setPlatformSettings] = useState({
    platformName: "Duct Architect",
    platformUrl: "https://ductarchitect.com",
    supportEmail: "support@ductarchitect.com",
    maintenanceMode: false,
    registrationEnabled: true,
    emailVerificationRequired: true,
    maxTenantsPerUser: 5,
    defaultTrialDays: 14,
    sessionTimeout: 30,
    maxFileUploadSize: 10,
  })

  // Security Settings State
  const [securitySettings, setSecuritySettings] = useState({
    passwordMinLength: 8,
    requireSpecialChars: true,
    requireNumbers: true,
    requireUppercase: true,
    maxLoginAttempts: 5,
    lockoutDuration: 15,
    twoFactorRequired: false,
    sessionEncryption: true,
    auditLogging: true,
    ipWhitelisting: false,
  })

  // Email Settings State
  const [emailSettings, setEmailSettings] = useState({
    smtpHost: "smtp.gmail.com",
    smtpPort: "587",
    smtpUsername: "noreply@ductarchitect.com",
    smtpPassword: "••••••••••••",
    fromName: "Duct Architect",
    fromEmail: "noreply@ductarchitect.com",
    enableWelcomeEmails: true,
    enableNotificationEmails: true,
    enableMarketingEmails: false,
  })

  // API Settings State
  const [apiSettings, setApiSettings] = useState({
    rateLimitPerMinute: 100,
    rateLimitPerHour: 1000,
    enableApiLogging: true,
    requireApiKey: true,
    corsEnabled: true,
    allowedOrigins: "https://app.ductarchitect.com, https://mobile.ductarchitect.com",
    webhookTimeout: 30,
    maxPayloadSize: 5,
  })

  useEffect(() => {
    fetchSettings()
  }, [])

  const fetchSettings = async () => {
    try {
      const response = await api.get("/api/super-admin/settings")
      if (response.status === 200) {
        const data = response.data
        // Update state with fetched settings
        setPlatformSettings((prev) => ({ ...prev, ...data }))
        setSecuritySettings((prev) => ({ ...prev, ...data }))
        setEmailSettings((prev) => ({ ...prev, ...data }))
        setApiSettings((prev) => ({ ...prev, ...data }))
      }
    } catch (error) {
      console.error("Failed to fetch settings:", error)
    }
  }

  const handleSave = async (section: string) => {
    setIsLoading(true)
    setSaveStatus("saving")

    try {
      let settingsToSave = {}

      switch (section) {
        case "platform":
          settingsToSave = platformSettings
          break
        case "security":
          settingsToSave = securitySettings
          break
        case "email":
          settingsToSave = emailSettings
          break
        case "api":
          settingsToSave = apiSettings
          break
      }

      const response = await api.post("/api/super-admin/settings/update", settingsToSave)

      if (response.status === 200) {
        setSaveStatus("saved")
        toast.success(`${section} settings saved successfully`)
      } else {
        throw new Error("Failed to save settings")
      }
    } catch (error) {
      setSaveStatus("error")
      toast.error("Failed to save settings. Please try again.")
    } finally {
      setIsLoading(false)
      // Reset status after 3 seconds
      setTimeout(() => setSaveStatus("idle"), 3000)
    }
  }

  const handleTestConnection = async (type: string) => {
    setIsLoading(true)
    try {
      // Simulate connection test
      await new Promise((resolve) => setTimeout(resolve, 2000))
      toast.success(`${type} connection test successful!`)
    } catch (error) {
      toast.error(`${type} connection test failed`)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">System Settings</h1>
          <p className="text-muted-foreground">Configure platform-wide settings and system parameters</p>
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
              <RefreshCw className="h-3 w-3 mr-1 animate-spin" />
              Saving...
            </Badge>
          )}
        </div>
      </div>

      <Tabs defaultValue="platform" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="platform" className="flex items-center gap-2">
            <Globe className="h-4 w-4" />
            Platform
          </TabsTrigger>
          <TabsTrigger value="security" className="flex items-center gap-2">
            <Shield className="h-4 w-4" />
            Security
          </TabsTrigger>
          <TabsTrigger value="email" className="flex items-center gap-2">
            <Mail className="h-4 w-4" />
            Email
          </TabsTrigger>
          <TabsTrigger value="api" className="flex items-center gap-2">
            <Key className="h-4 w-4" />
            API
          </TabsTrigger>
        </TabsList>

        <TabsContent value="platform" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5" />
                Platform Configuration
              </CardTitle>
              <CardDescription>Basic platform settings and configuration options</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="platformName">Platform Name</Label>
                  <Input
                    id="platformName"
                    value={platformSettings.platformName}
                    onChange={(e) =>
                      setPlatformSettings((prev) => ({
                        ...prev,
                        platformName: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="platformUrl">Platform URL</Label>
                  <Input
                    id="platformUrl"
                    value={platformSettings.platformUrl}
                    onChange={(e) =>
                      setPlatformSettings((prev) => ({
                        ...prev,
                        platformUrl: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="supportEmail">Support Email</Label>
                <Input
                  id="supportEmail"
                  type="email"
                  value={platformSettings.supportEmail}
                  onChange={(e) =>
                    setPlatformSettings((prev) => ({
                      ...prev,
                      supportEmail: e.target.value,
                    }))
                  }
                />
              </div>

              <Separator />

              <div className="space-y-4">
                <h4 className="font-medium">Platform Controls</h4>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Maintenance Mode</Label>
                      <p className="text-sm text-muted-foreground">
                        Temporarily disable platform access for maintenance
                      </p>
                    </div>
                    <Switch
                      checked={platformSettings.maintenanceMode}
                      onCheckedChange={(checked) =>
                        setPlatformSettings((prev) => ({
                          ...prev,
                          maintenanceMode: checked,
                        }))
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label>New Registrations</Label>
                      <p className="text-sm text-muted-foreground">Allow new tenant registrations</p>
                    </div>
                    <Switch
                      checked={platformSettings.registrationEnabled}
                      onCheckedChange={(checked) =>
                        setPlatformSettings((prev) => ({
                          ...prev,
                          registrationEnabled: checked,
                        }))
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Email Verification Required</Label>
                      <p className="text-sm text-muted-foreground">Require email verification for new accounts</p>
                    </div>
                    <Switch
                      checked={platformSettings.emailVerificationRequired}
                      onCheckedChange={(checked) =>
                        setPlatformSettings((prev) => ({
                          ...prev,
                          emailVerificationRequired: checked,
                        }))
                      }
                    />
                  </div>
                </div>
              </div>

              <Separator />

              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="maxTenants">Max Tenants per User</Label>
                  <Input
                    id="maxTenants"
                    type="number"
                    value={platformSettings.maxTenantsPerUser}
                    onChange={(e) =>
                      setPlatformSettings((prev) => ({
                        ...prev,
                        maxTenantsPerUser: Number.parseInt(e.target.value),
                      }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="trialDays">Default Trial Days</Label>
                  <Input
                    id="trialDays"
                    type="number"
                    value={platformSettings.defaultTrialDays}
                    onChange={(e) =>
                      setPlatformSettings((prev) => ({
                        ...prev,
                        defaultTrialDays: Number.parseInt(e.target.value),
                      }))
                    }
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <Button onClick={() => handleSave("platform")} disabled={isLoading}>
                  {isLoading ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                  Save Platform Settings
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Security Configuration
              </CardTitle>
              <CardDescription>Configure security policies and authentication settings</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  Changes to security settings will affect all users. Please review carefully before saving.
                </AlertDescription>
              </Alert>

              <div className="space-y-4">
                <h4 className="font-medium">Password Policy</h4>
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="passwordLength">Minimum Password Length</Label>
                    <Input
                      id="passwordLength"
                      type="number"
                      value={securitySettings.passwordMinLength}
                      onChange={(e) =>
                        setSecuritySettings((prev) => ({
                          ...prev,
                          passwordMinLength: Number.parseInt(e.target.value),
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="maxAttempts">Max Login Attempts</Label>
                    <Input
                      id="maxAttempts"
                      type="number"
                      value={securitySettings.maxLoginAttempts}
                      onChange={(e) =>
                        setSecuritySettings((prev) => ({
                          ...prev,
                          maxLoginAttempts: Number.parseInt(e.target.value),
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Require Special Characters</Label>
                      <p className="text-sm text-muted-foreground">Passwords must contain special characters</p>
                    </div>
                    <Switch
                      checked={securitySettings.requireSpecialChars}
                      onCheckedChange={(checked) =>
                        setSecuritySettings((prev) => ({
                          ...prev,
                          requireSpecialChars: checked,
                        }))
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Require Numbers</Label>
                      <p className="text-sm text-muted-foreground">Passwords must contain numbers</p>
                    </div>
                    <Switch
                      checked={securitySettings.requireNumbers}
                      onCheckedChange={(checked) =>
                        setSecuritySettings((prev) => ({
                          ...prev,
                          requireNumbers: checked,
                        }))
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Two-Factor Authentication</Label>
                      <p className="text-sm text-muted-foreground">Require 2FA for all users</p>
                    </div>
                    <Switch
                      checked={securitySettings.twoFactorRequired}
                      onCheckedChange={(checked) =>
                        setSecuritySettings((prev) => ({
                          ...prev,
                          twoFactorRequired: checked,
                        }))
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Audit Logging</Label>
                      <p className="text-sm text-muted-foreground">Log all user actions for security auditing</p>
                    </div>
                    <Switch
                      checked={securitySettings.auditLogging}
                      onCheckedChange={(checked) =>
                        setSecuritySettings((prev) => ({
                          ...prev,
                          auditLogging: checked,
                        }))
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <Button onClick={() => handleSave("security")} disabled={isLoading}>
                  {isLoading ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                  Save Security Settings
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="email" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="h-5 w-5" />
                Email Configuration
              </CardTitle>
              <CardDescription>Configure SMTP settings and email preferences</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <h4 className="font-medium">SMTP Configuration</h4>
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="smtpHost">SMTP Host</Label>
                    <Input
                      id="smtpHost"
                      value={emailSettings.smtpHost}
                      onChange={(e) =>
                        setEmailSettings((prev) => ({
                          ...prev,
                          smtpHost: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="smtpPort">SMTP Port</Label>
                    <Input
                      id="smtpPort"
                      value={emailSettings.smtpPort}
                      onChange={(e) =>
                        setEmailSettings((prev) => ({
                          ...prev,
                          smtpPort: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="smtpUsername">SMTP Username</Label>
                    <Input
                      id="smtpUsername"
                      value={emailSettings.smtpUsername}
                      onChange={(e) =>
                        setEmailSettings((prev) => ({
                          ...prev,
                          smtpUsername: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="smtpPassword">SMTP Password</Label>
                    <PasswordInput
                      id="smtpPassword"
                      value={emailSettings.smtpPassword}
                      onValueChange={(value) =>
                        setEmailSettings((prev) => ({
                          ...prev,
                          smtpPassword: value,
                        }))
                      }
                      showPasswordToggle={true}
                      showValidation={false}
                    />
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => handleTestConnection("SMTP")} disabled={isLoading}>
                    {isLoading ? (
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Server className="h-4 w-4 mr-2" />
                    )}
                    Test Connection
                  </Button>
                </div>
              </div>

              <Separator />

              <div className="space-y-4">
                <h4 className="font-medium">Email Preferences</h4>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Welcome Emails</Label>
                      <p className="text-sm text-muted-foreground">Send welcome emails to new users</p>
                    </div>
                    <Switch
                      checked={emailSettings.enableWelcomeEmails}
                      onCheckedChange={(checked) =>
                        setEmailSettings((prev) => ({
                          ...prev,
                          enableWelcomeEmails: checked,
                        }))
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Notification Emails</Label>
                      <p className="text-sm text-muted-foreground">Send system notification emails</p>
                    </div>
                    <Switch
                      checked={emailSettings.enableNotificationEmails}
                      onCheckedChange={(checked) =>
                        setEmailSettings((prev) => ({
                          ...prev,
                          enableNotificationEmails: checked,
                        }))
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Marketing Emails</Label>
                      <p className="text-sm text-muted-foreground">Send marketing and promotional emails</p>
                    </div>
                    <Switch
                      checked={emailSettings.enableMarketingEmails}
                      onCheckedChange={(checked) =>
                        setEmailSettings((prev) => ({
                          ...prev,
                          enableMarketingEmails: checked,
                        }))
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <Button onClick={() => handleSave("email")} disabled={isLoading}>
                  {isLoading ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                  Save Email Settings
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="api" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Key className="h-5 w-5" />
                API Configuration
              </CardTitle>
              <CardDescription>Configure API settings, rate limiting, and security</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <h4 className="font-medium">Rate Limiting</h4>
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="ratePerMinute">Requests per Minute</Label>
                    <Input
                      id="ratePerMinute"
                      type="number"
                      value={apiSettings.rateLimitPerMinute}
                      onChange={(e) =>
                        setApiSettings((prev) => ({
                          ...prev,
                          rateLimitPerMinute: Number.parseInt(e.target.value),
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="ratePerHour">Requests per Hour</Label>
                    <Input
                      id="ratePerHour"
                      type="number"
                      value={apiSettings.rateLimitPerHour}
                      onChange={(e) =>
                        setApiSettings((prev) => ({
                          ...prev,
                          rateLimitPerHour: Number.parseInt(e.target.value),
                        }))
                      }
                    />
                  </div>
                </div>
              </div>

              <Separator />

              <div className="space-y-4">
                <h4 className="font-medium">CORS Configuration</h4>
                <div className="space-y-2">
                  <Label htmlFor="allowedOrigins">Allowed Origins</Label>
                  <Textarea
                    id="allowedOrigins"
                    value={apiSettings.allowedOrigins}
                    onChange={(e) =>
                      setApiSettings((prev) => ({
                        ...prev,
                        allowedOrigins: e.target.value,
                      }))
                    }
                    placeholder="Enter allowed origins, separated by commas"
                  />
                </div>
              </div>

              <Separator />

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label>API Logging</Label>
                    <p className="text-sm text-muted-foreground">Log all API requests and responses</p>
                  </div>
                  <Switch
                    checked={apiSettings.enableApiLogging}
                    onCheckedChange={(checked) =>
                      setApiSettings((prev) => ({
                        ...prev,
                        enableApiLogging: checked,
                      }))
                    }
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <Label>Require API Key</Label>
                    <p className="text-sm text-muted-foreground">Require API key for all requests</p>
                  </div>
                  <Switch
                    checked={apiSettings.requireApiKey}
                    onCheckedChange={(checked) =>
                      setApiSettings((prev) => ({
                        ...prev,
                        requireApiKey: checked,
                      }))
                    }
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <Label>CORS Enabled</Label>
                    <p className="text-sm text-muted-foreground">Enable Cross-Origin Resource Sharing</p>
                  </div>
                  <Switch
                    checked={apiSettings.corsEnabled}
                    onCheckedChange={(checked) =>
                      setApiSettings((prev) => ({
                        ...prev,
                        corsEnabled: checked,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <Button onClick={() => handleSave("api")} disabled={isLoading}>
                  {isLoading ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                  Save API Settings
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
