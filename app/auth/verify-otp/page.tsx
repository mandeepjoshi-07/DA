"use client"

import type React from "react"

import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import Link from "next/link"
import { ArrowLeft, Shield, Loader2, RotateCcw } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { verifyOTPSchema, type VerifyOTPInput } from "@/lib/validations/auth.validation"
import { authService } from "@/lib/services/auth.service"

export default function VerifyOTPPage() {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [isResending, setIsResending] = useState(false)
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)
  const [email, setEmail] = useState("")
  const [countdown, setCountdown] = useState(0)
  const otpRefs = useRef<(HTMLInputElement | null)[]>([])

  const form = useForm<VerifyOTPInput>({
    resolver: zodResolver(verifyOTPSchema),
    defaultValues: {
      email: "",
      otp: "",
    },
  })

  useEffect(() => {
    // Get email from sessionStorage
    const storedEmail = sessionStorage.getItem("resetEmail")
    if (!storedEmail) {
      router.push("/auth/forgot-password")
      return
    }
    setEmail(storedEmail)
    form.setValue("email", storedEmail)
  }, [form, router])

  useEffect(() => {
    // Countdown timer for resend button
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000)
      return () => clearTimeout(timer)
    }
  }, [countdown])

  const handleOTPChange = (index: number, value: string) => {
    if (value.length > 1) return

    const newOTP = form.getValues("otp").split("")
    newOTP[index] = value
    const otpString = newOTP.join("")

    form.setValue("otp", otpString)

    // Auto-focus next input
    if (value && index < 5) {
      otpRefs.current[index + 1]?.focus()
    }

    // Auto-submit when OTP is complete
    if (otpString.length === 6 && /^\d{6}$/.test(otpString)) {
      form.handleSubmit(onSubmit)()
    }
  }

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !form.getValues("otp")[index] && index > 0) {
      otpRefs.current[index - 1]?.focus()
    }
  }

  const onSubmit = async (data: VerifyOTPInput) => {
    try {
      setIsLoading(true)
      setMessage(null)
  
      const response = await authService.verifyOTP(data)
  
      if (response.success) {
        setMessage({
          type: "success",
          text: response.message as string,
        })
  
        // Store verified email and OTP for reset password
        sessionStorage.setItem("verifiedEmail", data.email)
        sessionStorage.setItem("verifiedOTP", data.otp)
  
        // Redirect to reset password after 1 second
        setTimeout(() => {
          router.push("/auth/reset-password")
        }, 1000)
      } else {
        setMessage({
          type: "error",
          text: response.message || "Invalid OTP. Please try again.",
        })
      }
    } catch (error: any) {
      setMessage({
        type: "error",
        text: error.message || "Invalid OTP. Please try again.",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleResendOTP = async () => {
    try {
      setIsResending(true)
      setMessage(null)

      const response = await authService.resendOTP(email)

      setMessage({
        type: "success",
        text: response.message as string,
      })

      // Clear current OTP
      form.setValue("otp", "")
      otpRefs.current[0]?.focus()

      // Start countdown
      setCountdown(60)
    } catch (error: any) {
      setMessage({
        type: "error",
        text: error.message || "Failed to resend OTP. Please try again.",
      })
    } finally {
      setIsResending(false)
    }
  }

  const otpValue = form.watch("otp")

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <Link
            href="/auth/forgot-password"
            className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900 mb-8"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Email
          </Link>
        </div>

        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mb-4">
              <Shield className="w-6 h-6 text-green-600" />
            </div>
            <CardTitle className="text-2xl font-bold">Verify OTP</CardTitle>
            <CardDescription>
              We've sent a 6-digit code to <strong>{email}</strong>. Enter it below to verify your identity.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {message && (
              <Alert
                className={`mb-6 ${message.type === "error" ? "border-red-200 bg-red-50" : "border-green-200 bg-green-50"}`}
              >
                <AlertDescription className={message.type === "error" ? "text-red-800" : "text-green-800"}>
                  {message.text}
                </AlertDescription>
              </Alert>
            )}

            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <FormField
                  control={form.control}
                  name="otp"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Enter 6-digit OTP</FormLabel>
                      <FormControl>
                        <div className="flex gap-2 justify-center">
                          {[0, 1, 2, 3, 4, 5].map((index) => (
                            <Input
                              key={index}
                              ref={(el) => (otpRefs.current[index] = el) as any}
                              type="text"
                              inputMode="numeric"
                              maxLength={1}
                              value={otpValue[index] || ""}
                              onChange={(e) => handleOTPChange(index, e.target.value)}
                              onKeyDown={(e) => handleKeyDown(index, e)}
                              className="w-12 h-12 text-center text-lg font-semibold"
                              disabled={isLoading}
                            />
                          ))}
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Button type="submit" className="w-full h-11" disabled={isLoading || otpValue.length !== 6}>
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    "Verify OTP"
                  )}
                </Button>
              </form>
            </Form>

            <div className="mt-6 text-center">
              <p className="text-sm text-gray-600 mb-3">Didn't receive the code?</p>
              <Button
                variant="outline"
                onClick={handleResendOTP}
                disabled={isResending || countdown > 0}
                className="w-full"
              >
                {isResending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Resending...
                  </>
                ) : countdown > 0 ? (
                  `Resend in ${countdown}s`
                ) : (
                  <>
                    <RotateCcw className="w-4 h-4 mr-2" />
                    Resend OTP
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
