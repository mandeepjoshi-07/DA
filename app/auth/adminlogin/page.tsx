"use client"

import type React from "react"

import { useState, Suspense, useEffect } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { PasswordInput } from "@/components/ui/password-input"
import { Building2, ArrowLeft, Info, AlertCircle } from "lucide-react"
import Link from "next/link"
import { useAuth } from "@/contexts/AuthContext"
import api from "@/lib/axios"
import { adminLoginSchema, type AdminLoginInput } from "@/lib/validations/auth.validation"
import { PublicHeader } from "@/components/public-header"
import { useNotifications } from "@/hooks/use-notifications"

// Main component that uses useSearchParams

export default function LoginPageContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { login, user } = useAuth()
  const { saveTokenToServer, requestPermission } = useNotifications()
  const message = searchParams.get("message")
  const isLogout = searchParams.get("logout") === "true"

  // When redirected here after session expiry, clear all stale auth data
  useEffect(() => {
    if (!isLogout) return
    const cleanup = async () => {
      const theme = localStorage.getItem("da-theme")
      localStorage.clear()
      if (theme) localStorage.setItem("da-theme", theme)
      sessionStorage.clear()
      document.cookie = "authToken=; path=/; max-age=0"
      document.cookie = "refreshToken=; path=/; max-age=0"
      try {
        const token = localStorage.getItem('authToken')
        await fetch("/api/auth/logout", { method: "POST", credentials: "include", headers: token ? { Authorization: `Bearer ${token}` } : {} })
      } catch { /* ignore */ }
      // Replace URL so the logout param doesn't persist on refresh
      router.replace("/auth/adminlogin")
    }
    cleanup()
  }, [isLogout, router])

  const [formData, setFormData] = useState({
    email: "",
    password: "",
    rememberMe: false,
  })

  // Separate loading states for each button
  const [loadingStates, setLoadingStates] = useState({
    signIn: false,
    superAdminDemo: false,
    tenantDemo: false,
    clientDemo: false,
  })

  const [error, setError] = useState<string | null>(null)
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})

  const validateForm = (data: AdminLoginInput) => {
    try {
      adminLoginSchema.parse(data)
      setFormErrors({})
      return true
    } catch (error: any) {
      const errors: Record<string, string> = {}
      if (error.errors) {
        error.errors.forEach((err: any) => {
          if (err.path && err.path.length > 0) {
            errors[err.path[0]] = err.message
          }
        })
      }
      setFormErrors(errors)
      return false
    }
  }

  const clearFieldError = (field: string) => {
    setFormErrors(prev => {
      const newErrors = { ...prev }
      delete newErrors[field]
      return newErrors
    })
  }

  // Helper function to update FCM token after successful admin login
  const updateFCMTokenAfterLogin = async () => {
    try {
      // Wait for user object to be available
      let attempts = 0
      const maxAttempts = 10

      while (!user?.id && attempts < maxAttempts) {
        await new Promise(resolve => setTimeout(resolve, 200))
        attempts++
      }

      if (!user?.id) {
        console.warn('⚠️ User ID not available for FCM token update')
        return
      }

      // Request notification permission if not already granted
      const permissionGranted = await requestPermission()

      if (permissionGranted) {
        // Save FCM token to server
        const tokenSaved = await saveTokenToServer(user.id)
        if (tokenSaved) {
          console.log('📱 FCM token updated successfully after admin login')
        } else {
          console.warn('⚠️ Failed to save FCM token to server')
        }
      } else {
        console.log('📱 Notification permission not granted')
      }
    } catch (fcmError) {
      console.error('Error updating FCM token after admin login:', fcmError)
      // Don't fail login if FCM token update fails
    }
  }

  const handleInputChange = (field: string, value: string | boolean) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    // Clear error when user starts typing
    if (error) setError(null)
    clearFieldError(field)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setFormErrors({})

    // Validate form before submission
    if (!validateForm(formData)) {
      return
    }

    setLoadingStates(prev => ({ ...prev, signIn: true }))

    try {
      const success = await login(formData.email, formData.password)

      if (success) {
        // Update FCM token after successful admin login
        await updateFCMTokenAfterLogin()

        // Redirection is now handled by the auth context based on user role
        // No need to manually redirect here
      } else {
        setError("Login failed. Please check your credentials.")
      }
    } catch (error: any) {
      console.error("Login error:", {
        message: error?.message,
        status: error?.response?.status,
        data: error?.response?.data,
        config: error?.config,
        isAxiosError: error?.isAxiosError,
        code: error?.code
      })
      setError("Login failed. Please try again.")
    } finally {
      setLoadingStates(prev => ({ ...prev, signIn: false }))
    }
  }

  const handleDemoLogin = async (email: string, password: string, buttonType: 'superAdminDemo' | 'tenantDemo' | 'clientDemo') => {
    setFormData({
      email,
      password,
      rememberMe: false,
    })

    // Set loading state for the specific button
    setLoadingStates(prev => ({ ...prev, [buttonType]: true }))
    setError(null)

    try {
      const success = await login(email, password)

      if (success) {
        // Update FCM token after successful demo login
        await updateFCMTokenAfterLogin()

        // Redirection is now handled by the auth context based on user role
        // No need to manually redirect here
      } else {
        setError("Demo login failed. Please try again.")
      }
    } catch (error: any) {
      console.error("Demo login error:", {
        message: error?.message,
        status: error?.response?.status,
        data: error?.response?.data,
        config: error?.config,
        isAxiosError: error?.isAxiosError,
        code: error?.code
      })
      setError("Demo login failed. Please try again.")
    } finally {
      setLoadingStates(prev => ({ ...prev, [buttonType]: false }))
    }
  }

  // Check if any button is loading
  const isAnyLoading = Object.values(loadingStates).some(loading => loading)

  return (
    <div className="min-h-screen bg-gray-50">
      <PublicHeader showSignInButton={false} />
      <div className="flex items-center justify-center py-12 px-4">
        <div className="max-w-md w-full">
          {/* Header */}
          <div className="text-center mb-8">
            {/* <Link href="/" className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-700 mb-4">
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link> */}
            <div className="flex items-center justify-center gap-2 mb-4">
              {/* <img src="/logo.png" alt="Duct Architect Logo" className="main_Big_Logo" /> */}
              {/* <span className="text-2xl font-bold">Duct Architect</span> */}
            </div>
            <h1 className="text-3xl font-bold text-gray-900">Welcome Back</h1>
            <p className="text-gray-600 mt-2">Sign in to your account</p>
          </div>

          {/* Success Message */}
          {message && (
            <Alert className="mb-6">
              <Info className="h-4 w-4" />
              <AlertDescription>{message}</AlertDescription>
            </Alert>
          )}

          {/* Error Message */}
          {error && (
            <Alert variant="destructive" className="mb-6">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <Card className="relative">
            {isAnyLoading && (
              <div className="absolute inset-0 bg-white/50 backdrop-blur-[1px] z-10 rounded-lg" />
            )}
            <CardHeader>
              <CardTitle>Sign In</CardTitle>
              <CardDescription>Enter your credentials to access your account</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email Address</Label>
                  <Input
                    id="email"
                    type="text"
                    value={formData.email}
                    onChange={(e) => handleInputChange("email", e.target.value)}
                    placeholder="john@acmehvac.com"
                    disabled={isAnyLoading}
                    className={formErrors.email ? "border-red-500" : ""}
                  />
                  {formErrors.email && <p className="text-sm text-red-500">{formErrors.email}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <PasswordInput
                    id="password"
                    value={formData.password}
                    onValueChange={(value) => handleInputChange("password", value)}
                    placeholder="••••••••"
                    disabled={isAnyLoading}
                    showPasswordToggle={true}
                    showValidation={false}
                    className={formErrors.password ? "border-red-500" : ""}
                  />
                  {formErrors.password && <p className="text-sm text-red-500">{formErrors.password}</p>}
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="remember"
                      checked={formData.rememberMe}
                      onCheckedChange={(checked: any) => handleInputChange("rememberMe", checked as boolean)}
                      disabled={isAnyLoading}
                    />
                    <Label htmlFor="remember" className="text-sm">
                      Remember me
                    </Label>
                  </div>
                  <Link href="/auth/forgot-password" className="text-sm text-blue-600 hover:underline">
                    Forgot password?
                  </Link>
                </div>

                <Button type="submit" className="w-full" size="lg" disabled={isAnyLoading}>
                  {loadingStates.signIn ? (
                    <div className="flex items-center gap-2">
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                      Signing In...
                    </div>
                  ) : (
                    "Sign In"
                  )}
                </Button>
              </form>

              <div className="mt-6">
                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-gray-300" />
                  </div>
                  <div className="relative flex justify-center text-sm">
                    <span className="px-2 bg-white text-gray-500">Demo Accounts</span>
                  </div>
                </div>
                <div className="mt-4 space-y-2">
                  <Button
                    variant="outline"
                    className="w-full text-sm bg-transparent"
                    onClick={() => handleDemoLogin("admin@ductarchitect.com", "password123", "superAdminDemo")}
                    disabled={isAnyLoading}
                  >
                    {loadingStates.superAdminDemo ? (
                      <div className="flex items-center gap-2">
                        <div className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
                        Loading...
                      </div>
                    ) : (
                      "Super Admin Demo"
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full text-sm bg-transparent"
                    onClick={() => handleDemoLogin("demo@acmehvac.com", "password123", "tenantDemo")}
                    disabled={isAnyLoading}
                  >
                    {loadingStates.tenantDemo ? (
                      <div className="flex items-center gap-2">
                        <div className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
                        Loading...
                      </div>
                    ) : (
                      "Tenant Demo"
                    )}
                  </Button>

                  {/* add button for client login microlentsystem@gmail.com
Admin@123 */}
                  <Button
                    variant="outline"
                    className="w-full text-sm bg-transparent"
                    onClick={() => handleDemoLogin("microlentsystem@gmail.com", "Admin@123", "clientDemo")}
                    disabled={isAnyLoading}
                  >
                    {loadingStates.clientDemo ? (
                      <div className="flex items-center gap-2">
                        <div className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
                        Loading...
                      </div>
                    ) : (
                      "Client Demo"
                    )}
                  </Button>

                </div>
              </div>

              {/* <div className="mt-6 text-center">
              <p className="text-sm text-gray-600">
                Don't have an account?{" "}
                <Link href="/auth/register" className="text-blue-600 hover:underline">
                  Sign up here
                </Link>
              </p>
            </div> */}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

