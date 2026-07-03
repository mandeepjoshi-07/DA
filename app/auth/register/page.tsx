"use client"

import type React from "react"

import { useState, useRef } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { PasswordInput } from "@/components/ui/password-input"
import PhoneInput from "@/components/common/PhoneInput"
import { CheckCircle, AlertCircle } from "lucide-react"
import Link from "next/link"
import { toast } from "sonner"
import ReCAPTCHA from "react-google-recaptcha"

const TypedLink = Link as any
import api from "@/lib/axios"
import { z } from "zod"
import { registerSchema, type RegisterInput } from "@/lib/validations/register.validation"
import { useAuth } from "@/contexts/AuthContext"
import { PublicHeader } from "@/components/public-header"


export default function RegisterPageContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { refreshUser } = useAuth()

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: searchParams.get("email") || "",
    password: "",
    confirmPassword: "",
    phone: "",
    agreeToTerms: false,
  })

  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [validationErrors, setValidationErrors] = useState<z.ZodError | null>(null)
  const [recaptchaToken, setRecaptchaToken] = useState<string | null>(null)
  const [isResendingEmail, setIsResendingEmail] = useState(false)
  const [resendSuccess, setResendSuccess] = useState(false)
  const recaptchaRef = useRef<ReCAPTCHA>(null)

  const handleInputChange = (field: string, value: string | boolean) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    // Clear errors when user starts typing
    if (error) setError(null)
    if (validationErrors) {
      setValidationErrors(null)
    }
  }


  const handleBlur = (field: string) => {
    // Validate only the current field on blur
    try {
      // Create a simple validation for individual fields
      const fieldValue = formData[field as keyof typeof formData]

      if (field === 'firstName' && (!fieldValue || fieldValue.toString().trim().length < 2)) {
        throw new z.ZodError([{ path: [field], message: "First name is required", code: "custom" }])
      }
      if (field === 'lastName' && (!fieldValue || fieldValue.toString().trim().length < 2)) {
        throw new z.ZodError([{ path: [field], message: "Last name is required", code: "custom" }])
      }
      if (field === 'email' && (!fieldValue || !fieldValue.toString().includes('@'))) {
        throw new z.ZodError([{ path: [field], message: "Email address is required", code: "custom" }])
      }
      if (field === 'password' && (!fieldValue || fieldValue.toString().length < 8)) {
        throw new z.ZodError([{ path: [field], message: "Password is required", code: "custom" }])
      }
      if (field === 'confirmPassword' && (!fieldValue || fieldValue !== formData.password)) {
        throw new z.ZodError([{ path: [field], message: "Please confirm your password", code: "custom" }])
      }
      if (field === 'agreeToTerms' && !fieldValue) {
        throw new z.ZodError([{ path: [field], message: "You must agree to the terms and conditions", code: "custom" }])
      }

      // Clear field error if validation passes
      clearFieldError(field)
    } catch (error) {
      if (error instanceof z.ZodError) {
        // Show error for the current field only
        const fieldErrors = error.issues.filter(issue => issue.path[0] === field)
        if (fieldErrors.length > 0) {
          setValidationErrors(prev => {
            if (!prev) return new z.ZodError(fieldErrors)
            const existingErrors = prev.issues.filter(issue => issue.path[0] !== field)
            return new z.ZodError([...existingErrors, ...fieldErrors])
          })
        }
      }
    }
  }

  const getFieldError = (fieldPath: string) => {
    if (!validationErrors) return undefined
    return validationErrors.issues.find((issue) => issue.path.join(".") === fieldPath)?.message
  }

  const clearFieldError = (fieldPath: string) => {
    if (!validationErrors) return
    const newErrors = validationErrors.issues.filter((issue) => issue.path.join(".") !== fieldPath)
    if (newErrors.length === 0) {
      setValidationErrors(null)
    } else {
      setValidationErrors(new z.ZodError(newErrors))
    }
  }

  const handleRecaptchaChange = (token: string | null) => {
    setRecaptchaToken(token)
    // Clear error when user completes captcha
    if (token && error) setError(null)
  }

  const handleResendVerificationEmail = async () => {
    setIsResendingEmail(true)
    setResendSuccess(false)
    setError(null)

    try {
      const response = await fetch('/api/auth/send-verification-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: formData.email }),
      })

      const data = await response.json()

      if (data.success) {
        setResendSuccess(true)
        toast.success("Verification email sent successfully!")
      } else {
        setError(data.error || "Failed to send verification email")
        toast.error(data.error || "Failed to send verification email")
      }
    } catch (error) {
      console.error("Resend verification email error:", error)
      setError("Failed to send verification email. Please try again.")
      toast.error("Failed to send verification email. Please try again.")
    } finally {
      setIsResendingEmail(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setValidationErrors(null)

    // Validate form data using Zod
    try {
      registerSchema.parse(formData)
    } catch (error) {
      if (error instanceof z.ZodError) {
        setValidationErrors(error)
        return
      }
    }

    // Validate reCAPTCHA
    if (!recaptchaToken) {
      setError("Please complete the reCAPTCHA verification")
      return
    }

    setIsLoading(true)

    try {
      const requestConfig = {
        suppressErrorToast: true, // Suppress axios interceptor toast, we handle errors manually
      }

      const requestData = {
        email: formData.email,
        password: formData.password,
        firstName: formData.firstName,
        lastName: formData.lastName,
        companyName: " ", // Placeholder, will be filled during onboarding
        companyEmail: formData.email, // Using same email for company
        phone: formData.phone,
        plan: "free", // Default to free plan, user will select plan later
        recaptchaToken: recaptchaToken,
      }

      const response = await api.post("/api/auth/register", requestData, requestConfig as any)
      const data = response.data

      if (data.success) {
        setSuccess(true)

        // Check if email verification is required
        if (data.data.requiresEmailVerification) {
          // Show success message about email verification
          setSuccess(true)
          // Don't redirect, let the success UI handle the message
        } else {
          // Handle authentication like the login function does (fallback)
          const { user: userData, token } = data.data

         

          // Update the auth context to reflect the authenticated state
          try {
            await refreshUser()
          } catch (error) {
            console.warn("Failed to refresh user context, but authentication was successful:", error)
          }

          // Redirect to pricing page for plan selection
          setTimeout(() => {
            router.push("/pricing")
          }, 1200)
        }
      } else {
        throw new Error(data.error || "Registration failed")
      }
    } catch (error: any) {
      console.error("Registration error:", error)
      let errorMessage = "Registration failed. Please try again."

      if (error.response?.status === 409) {
        // Handle 409 Conflict - email or phone already exists
        const apiError = error.response.data.error
        if (apiError.includes("phone number already exists") || apiError.includes("User with this phone number already exists")) {
          errorMessage = "An account with this phone number already exists. Please use a different phone number or try signing in."
        } else {
          errorMessage = "An account with this email address already exists. Please use a different email or try signing in."
        }
      } else if (error.response?.data?.error) {
        // Handle specific API errors
        const apiError = error.response.data.error
        if (apiError.includes("email already exists") || apiError.includes("User with this email already exists")) {
          errorMessage = "An account with this email address already exists. Please use a different email or try signing in."
        } else if (apiError.includes("phone number already exists") || apiError.includes("User with this phone number already exists")) {
          errorMessage = "An account with this phone number already exists. Please use a different phone number or try signing in."
        } else if (apiError.includes("password")) {
          errorMessage = "Password requirements not met. Please check your password and try again."
        } else if (apiError.includes("email")) {
          errorMessage = "Please enter a valid email address."
        } else {
          errorMessage = apiError
        }
      } else if (error.message) {
        errorMessage = error.message
      }

      setError(errorMessage)
      toast.error(errorMessage)
      
      // Reset reCAPTCHA on error
      if (recaptchaRef.current) {
        recaptchaRef.current.reset()
        setRecaptchaToken(null)
      }
    } finally {
      setIsLoading(false)
    }
  }

  // Success state
  if (success) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center py-12 px-4">
        <div className="max-w-md w-full">
          <Card>
            <CardHeader className="text-center">
              <div className="mx-auto mb-4 w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                <CheckCircle className="h-6 w-6 text-green-600" />
              </div>
              <CardTitle>Registration Successful!</CardTitle>
              <CardDescription>
                Welcome to Duct Architect, <strong>{formData.firstName}</strong>!
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center space-y-4">
              <div className="bg-blue-50 p-4 rounded-lg">
                <p className="text-sm text-blue-700">
                  Your account has been created successfully! Please check your email and click the verification link to activate your account.
                </p>
              </div>
              
              {resendSuccess && (
                <div className="bg-green-50 p-4 rounded-lg">
                  <p className="text-sm text-green-700">
                    ✅ Verification email sent successfully! Please check your inbox.
                  </p>
                </div>
              )}
              
              {error && (
                <div className="bg-red-50 p-4 rounded-lg">
                  <p className="text-sm text-red-700">
                    ❌ {error}
                  </p>
                </div>
              )}
              <div className="space-y-2">
                <p className="text-sm text-gray-600">
                  <strong>Next Step:</strong> Check your email and verify your account
                </p>
                <p className="text-xs text-gray-500">
                  Didn't receive the email? Check your spam folder or{" "}
                  <button 
                    onClick={handleResendVerificationEmail} 
                    className="text-blue-600 hover:underline"
                    disabled={isResendingEmail}
                  >
                    {isResendingEmail ? "Sending..." : "try again"}
                  </button>
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }


  // Registration Form
  return (
    <div className="min-h-screen bg-gray-50">
      <PublicHeader showSignInButton={false} />
      <div className="flex items-center justify-center py-12 px-4">
        <div className="max-w-2xl w-full">
          {/* Header */}
          <div className="text-center mb-8">


            <h1 className="text-3xl font-bold text-gray-900">Start Your Journey Here</h1>
            <p className="text-gray-600 mt-2">Start free today and explore without limits. No credit card needed.</p>
          </div>

          {/* Error Message */}
          {error && (
            <Alert variant="destructive" className="mb-6">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}



          <Card>
            <CardHeader>

            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-6">


                {/* Personal Information */}
                <div className="space-y-4">
                  {/* <h3 className="text-lg font-semibold">Account Owner Information</h3> */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="firstName">
                        First Name <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        id="firstName"
                        value={formData.firstName}
                        onChange={(e) => {
                          handleInputChange("firstName", e.target.value)
                          clearFieldError("firstName")
                        }}
                        onBlur={() => handleBlur("firstName")}
                        placeholder="Enter your first name"
                        disabled={isLoading}
                        className={`${getFieldError("firstName") ? "border-red-500" : "border-gray-300"}`}
                      />
                      {getFieldError("firstName") && (
                        <p className="text-sm text-red-600">{getFieldError("firstName")}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="lastName">
                        Last Name <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        id="lastName"
                        value={formData.lastName}
                        onChange={(e) => {
                          handleInputChange("lastName", e.target.value)
                          clearFieldError("lastName")
                        }}
                        onBlur={() => handleBlur("lastName")}
                        placeholder="Enter your last name"
                        disabled={isLoading}
                        className={`${getFieldError("lastName") ? "border-red-500" : "border-gray-300"}`}
                      />
                      {getFieldError("lastName") && (
                        <p className="text-sm text-red-600">{getFieldError("lastName")}</p>
                      )}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">
                      Email Address <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="email"
                      type="text"
                      value={formData.email}
                      onChange={(e) => {
                        handleInputChange("email", e.target.value)
                        clearFieldError("email")
                      }}
                      onBlur={() => handleBlur("email")}
                      placeholder="Enter your business email address"
                      disabled={isLoading}
                      className={`${getFieldError("email") ? "border-red-500" : "border-gray-300"}`}
                    />
                    {getFieldError("email") && (
                      <p className="text-sm text-red-600">{getFieldError("email")}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <PhoneInput
                      label="Phone Number"
                      value={formData.phone}
                      onChange={(value) => {
                        handleInputChange("phone", value)
                        clearFieldError("phone")
                      }}
                      placeholder="Enter your phone number"
                      disabled={isLoading}
                      required={true}
                      error={getFieldError("phone")}
                      showFlags={true}
                      autoDetectCountry={false}
                      defaultCountry={null}
                      showSuccessMessage={true}
                    />
                  </div>
                </div>


                {/* Password */}
                <div className="space-y-4">
                  {/* <h3 className="text-lg font-semibold">Security</h3> */}
                  <div className="grid grid-cols-1 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="password">
                        Password <span className="text-red-500">*</span>
                      </Label>
                      <PasswordInput
                        id="password"
                        value={formData.password}
                        onValueChange={(value) => {
                          handleInputChange("password", value)
                          clearFieldError("password")
                        }}
                        placeholder="Create a strong password"
                        disabled={isLoading}
                        showPasswordToggle={true}
                        autoComplete="new-password"
                        // showValidation={true}
                        className={getFieldError("password") ? "border-red-500" : ""}
                      />
                      {getFieldError("password") && (
                        <p className="text-sm text-red-600">{getFieldError("password")}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="confirmPassword">
                        Confirm Password <span className="text-red-500">*</span>
                      </Label>
                      <PasswordInput
                        id="confirmPassword"
                        value={formData.confirmPassword}
                        onValueChange={(value) => {
                          handleInputChange("confirmPassword", value)
                          clearFieldError("confirmPassword")
                        }}
                        placeholder="Confirm your password"
                        disabled={isLoading}
                        showPasswordToggle={true}
                        showValidation={false}
                        autoComplete="new-password"
                        className={getFieldError("confirmPassword") ? "border-red-500" : ""}
                      />
                      {getFieldError("confirmPassword") && (
                        <p className="text-sm text-red-600">{getFieldError("confirmPassword")}</p>
                      )}
                    </div>
                  </div>
                </div>


                {/* Terms and Conditions */}
                <div className="space-y-2">
                  <div className="flex items-center space-x-3">
                    <Checkbox
                      id="terms"
                      checked={formData.agreeToTerms}
                      onCheckedChange={(checked: any) => {
                        handleInputChange("agreeToTerms", checked as boolean)
                        clearFieldError("agreeToTerms")
                      }}
                      disabled={isLoading}
                      className={`cursor-pointer ${getFieldError("agreeToTerms") ? "border-red-500" : ""}`}
                    />
                    <Label
                      htmlFor="terms"
                      className="text-sm cursor-pointer flex-1 leading-relaxed"
                    >
                      I agree to the{" "}
                      <TypedLink href="/terms" className="text-blue-600 hover:underline">
                        Terms of Service
                      </TypedLink>{" "}
                      and{" "}
                      <TypedLink href="/privacy" className="text-blue-600 hover:underline">
                        Privacy Policy
                      </TypedLink>
                      <span className="text-red-500"> *</span>
                    </Label>
                  </div>
                  {getFieldError("agreeToTerms") && (
                    <p className="text-sm text-red-600">{getFieldError("agreeToTerms")}</p>
                  )}
                </div>

                {/* reCAPTCHA */}
                <div className="flex justify-center">
                  <ReCAPTCHA
                    ref={recaptchaRef}
                    sitekey={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY!}
                    onChange={handleRecaptchaChange}
                    onExpired={() => setRecaptchaToken(null)}
                    onError={() => setRecaptchaToken(null)}
                  />
                </div>

                <Button type="submit" className="w-full"  disabled={isLoading}>
                  {isLoading ? "Creating Account..." : "Create Account"}
                </Button>
              </form>

              <div className="mt-6 text-center">
                <p className="text-sm text-gray-600">
                  Already have an account?{" "}
                  <TypedLink href="/auth/login" className="text-blue-600 hover:underline">
                    Sign in
                  </TypedLink>
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
} 