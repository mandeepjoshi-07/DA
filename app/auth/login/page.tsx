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
import { loginSchema, type LoginInput } from "@/lib/validations/auth.validation"
import { PublicHeader } from "@/components/public-header"
import { useNotifications } from "@/hooks/use-notifications"

// Main component that uses useSearchParams

export default function LoginPageContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { login, user } = useAuth()
  const { saveTokenToServer, requestPermission, token } = useNotifications()
  const message = searchParams.get("message")
  const isLogout = searchParams.get("logout") === "true"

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
    clientDemo2: false,
  })

  const [error, setError] = useState<string | null>(null)
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [requiresEmailVerification, setRequiresEmailVerification] = useState(false)
  const [userEmail, setUserEmail] = useState<string | null>(null)
  const [isResendingEmail, setIsResendingEmail] = useState(false)
  const [resendSuccess, setResendSuccess] = useState(false)

  // Handle logout process when redirected from logout
  useEffect(() => {
    if (isLogout) {
      const performLogout = async () => {
        setIsLoggingOut(true)

        try {
          // Clear local storage and cookies
          localStorage.removeItem('authToken')
          document.cookie = 'authToken=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;'
          localStorage.removeItem('user')

          // Call logout API
          try {
            await api.post("/api/auth/logout")
          } catch (apiError) {
            console.error("Logout API error:", apiError)
            // Continue even if API fails
          }

          // Show success message and redirect to clean login URL
          setTimeout(() => {
            setIsLoggingOut(false)
            router.replace("/auth/login?message=logged-out")
          }, 1500)

        } catch (error) {
          console.error("Logout error:", error)
          setIsLoggingOut(false)
          router.replace("/auth/login")
        }
      }

      performLogout()
    }
  }, [isLogout, router])

  const validateForm = (data: LoginInput) => {
    try {
      loginSchema.parse(data)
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

  const handleResendVerificationEmail = async () => {
    if (!userEmail) return

    setIsResendingEmail(true)
    setResendSuccess(false)
    setError(null)

    try {
      const response = await fetch('/api/auth/send-verification-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: userEmail }),
      })

      const data = await response.json()

      if (data.success) {
        setResendSuccess(true)
        setError(null)
      } else {
        setError(data.error || "Failed to send verification email")
      }
    } catch (error) {
      console.error("Resend verification email error:", error)
      setError("Failed to send verification email. Please try again.")
    } finally {
      setIsResendingEmail(false)
    }
  }

  // Updates FCM token in the background after successful login.
  // Reads user from localStorage (freshly written by login()) to avoid stale closure.
  // Must NOT be awaited at the call site — runs fire-and-forget so it never delays navigation.
  const updateFCMTokenAfterLogin = () => {
    ;(async () => {
      try {
        const stored = localStorage.getItem('user')
        if (!stored) return
        const userData = JSON.parse(stored)
        if (!userData?.id) return

        const permissionGranted = await requestPermission()
        if (permissionGranted) {
          await saveTokenToServer(userData.id)
        }
      } catch {
        // Never block or surface login errors for FCM
      }
    })()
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
    setRequiresEmailVerification(false)
    setResendSuccess(false)

    // Validate form before submission
    if (!validateForm(formData)) {
      return
    }

    setLoadingStates(prev => ({ ...prev, signIn: true }))

    try {
      const success = await login(formData.email, formData.password)

      if (success) {
        updateFCMTokenAfterLogin()
      } else {
        setError("Login failed. Please check your credentials.")
      }
    } catch (error: any) {
      const status = error?.response?.status
      const errorData = error?.response?.data

      // Handle email verification error (can come from AuthContext or direct API call)
      if (status === 400 && errorData?.requiresEmailVerification === true) {
        setRequiresEmailVerification(true)
        setUserEmail(errorData?.userEmail || formData.email)
        setError("Please verify your email address before signing in. Check your inbox for the verification link.")
        return
      }

      // Reset email verification state for other errors
      setRequiresEmailVerification(false)

      // Handle other error types
      switch (status) {
        case 401:
          setError("Invalid email or password. Please check your credentials and try again.")
          break
        case 422:
          setError(errorData?.message || "Invalid request. Please check your input and try again.")
          break
        case 400:
          setError(errorData?.message || "Invalid request. Please check your input and try again.")
          break
        default:
          if (status >= 500) {
            setError("Server error. Please try again later.")
          } else {
            setError("Login failed. Please try again.")
          }
      }
    } finally {
      setLoadingStates(prev => ({ ...prev, signIn: false }))
    }
  }

  const handleDemoLogin = async (email: string, password: string, buttonType: 'superAdminDemo' | 'tenantDemo' | 'clientDemo' | 'clientDemo2') => {
    setFormData({
      email,
      password,
      rememberMe: false,
    })

    // Set loading state for the specific button
    setLoadingStates(prev => ({ ...prev, [buttonType]: true }))
    setError(null)
    setRequiresEmailVerification(false)
    setResendSuccess(false)

    try {
      const success = await login(email, password)

      if (success) {
        updateFCMTokenAfterLogin()
      } else {
        setError("Demo login failed. Please try again.")
      }
    } catch (error: any) {
      const status = error?.response?.status
      const errorData = error?.response?.data

      // Handle email verification error for demo accounts
      if (status === 400 && errorData?.requiresEmailVerification === true) {
        setRequiresEmailVerification(true)
        setUserEmail(errorData?.userEmail || email)
        setError("Please verify your email address before signing in. Check your inbox for the verification link.")
        return
      }

      // Reset email verification state for other errors
      setRequiresEmailVerification(false)

      // Handle other error types
      switch (status) {
        case 401:
          setError("Demo account credentials are invalid. Please try again.")
          break
        case 400:
          setError(errorData?.message || "Demo login failed. Please try again.")
          break
        default:
          if (status >= 500) {
            setError("Server error. Please try again later.")
          } else {
            setError("Demo login failed. Please try again.")
          }
      }
    } finally {
      setLoadingStates(prev => ({ ...prev, [buttonType]: false }))
    }
  }

  // Check if any button is loading
  const isAnyLoading = Object.values(loadingStates).some(loading => loading)

  // Show logout loading state
  if (isLoggingOut) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-background flex items-center justify-center transition-colors">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <h2 className="text-xl font-semibold text-gray-900 dark:text-foreground mb-2">Signing out...</h2>
          <p className="text-gray-600 dark:text-muted-foreground">Please wait while we log you out securely.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-background">
      <PublicHeader showSignInButton={false} />
      <div className="flex items-center justify-center py-10 px-4">
        <div className="max-w-md w-full">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="flex items-center justify-center gap-2 mb-4"></div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-foreground">Welcome Back</h1>
            <p className="text-gray-600 dark:text-muted-foreground mt-2">Sign in to your account</p>
          </div>

          {/* Success Message */}
          {message && (
            <Alert className={`mb-6 ${message === 'logged-out' ? 'border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950' : ''}`}>
              <Info className="h-4 w-4" />
              <AlertDescription>
                {message === 'logged-out'
                  ? 'You have been successfully logged out. Please sign in again to continue.'
                  : message
                }
              </AlertDescription>
            </Alert>
          )}

          {/* Error Message */}
          {error && !requiresEmailVerification && (
            <Alert variant="destructive" className="mb-6">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Email Verification Required */}
          {requiresEmailVerification && (
            <div className={`mb-4 p-3 rounded-md ${resendSuccess
              ? 'bg-green-50 border border-green-200 dark:bg-green-950 dark:border-green-800'
              : 'bg-amber-50 border border-amber-200 dark:bg-amber-950 dark:border-amber-800'}`}>
              {error && requiresEmailVerification && !isResendingEmail && (
                <p className="text-sm text-red-600 dark:text-red-400 mb-2">{error}</p>
              )}

              {isResendingEmail && (
                <p className="text-sm text-amber-700 dark:text-amber-400 mb-2">
                  <div className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent mr-2" />
                  Sending verification email...
                </p>
              )}

              {resendSuccess && (
                <p className="text-sm text-green-700 dark:text-green-400 mb-2">
                  ✅ Verification email sent! Please check your inbox.
                </p>
              )}

              <div className="flex items-center gap-3">
                <button
                  onClick={handleResendVerificationEmail}
                  disabled={isResendingEmail}
                  className="text-sm text-amber-700 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300 underline disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isResendingEmail ? "Sending..." : "Resend verification email"}
                </button>

                <button
                  onClick={() => {
                    setRequiresEmailVerification(false)
                    setUserEmail(null)
                    setError(null)
                    setResendSuccess(false)
                    setFormData(prev => ({ ...prev, email: "", password: "" }))
                  }}
                  disabled={isResendingEmail}
                  className="text-sm text-gray-600 dark:text-muted-foreground hover:text-gray-800 dark:hover:text-foreground underline disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Try different email
                </button>
              </div>
            </div>
          )}

          <Card className="relative">
            {isAnyLoading && (
              <div className="absolute inset-0 bg-white/50 dark:bg-background/50 backdrop-blur-[1px] z-10 rounded-lg" />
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
                    autoComplete="email"
                    className={formErrors.email ? "border-red-500 dark:border-red-500 focus-visible:ring-red-500" : ""}
                  />
                  {formErrors.email && <p className="text-sm text-red-500 dark:text-red-400">{formErrors.email}</p>}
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
                    autoComplete="current-password"
                    className={formErrors.password ? "border-red-500 dark:border-red-500 focus-visible:ring-red-500" : ""}
                  />
                  {formErrors.password && <p className="text-sm text-red-500 dark:text-red-400">{formErrors.password}</p>}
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
                  <Link href="/auth/forgot-password" className="text-sm text-blue-600 dark:text-blue-400 hover:underline">
                    Forgot password?
                  </Link>
                </div>

                <Button type="submit" className="w-full" disabled={isAnyLoading}>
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

              <div className="mt-4"></div>

              <div className="mt-6 text-center space-y-2">
                <p className="text-sm text-gray-600 dark:text-muted-foreground">
                  Don't have an account?{" "}
                  <Link href="/auth/register" className="text-blue-600 dark:text-blue-400 hover:underline">
                    Sign up here
                  </Link>
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
} 