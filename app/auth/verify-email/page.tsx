"use client"

import { useState, useEffect, useRef, Suspense } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {  CheckCircle, XCircle, Loader2 } from "lucide-react"
import Link from "next/link"

// Main component that uses useSearchParams
function VerifyEmailPageContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const email = searchParams.get("email")

  const [verificationStatus, setVerificationStatus] = useState<"loading" | "success" | "error">("loading")
  const [message, setMessage] = useState("")
  const verificationInitiated = useRef(false)

  useEffect(() => {
    // Prevent double calls by checking if verification has already been initiated
    if (email && !verificationInitiated.current) {
      verificationInitiated.current = true
      verifyEmail(email)
    } else if (!email) {
      setVerificationStatus("error")
      setMessage("Invalid verification link. Please check your email for the correct link.")
    }
  }, [email])

  const verifyEmail = async (userEmail: string) => {
    try {
      const response = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: userEmail }),
      })

      const data = await response.json()

      if (data.success) {
        setVerificationStatus("success")
        setMessage(data.message || "Your email has been successfully verified! You can now sign in to your account.")
      } else {
        setVerificationStatus("error")
        setMessage(data.error || "Verification failed. Please try again or contact support.")
      }
    } catch (error) {
      console.error("Email verification error:", error)
      setVerificationStatus("error")
      setMessage("Verification failed. Please try again or contact support.")
    }
  }

  const handleContinueToLogin = () => {
    router.push("/auth/login?message=Email verified successfully! Please sign in.")
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center py-12 px-4">
      <div className="max-w-md w-full">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-2 mb-4">
           <img src="/logo.png" alt="Duct Architect Logo" className="main_Big_Logo" />
            {/* <span className="text-2xl font-bold">Duct Architect</span> */}
          </div>
          <h1 className="text-3xl font-bold text-gray-900">Email Verification</h1>
        </div>

        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 w-12 h-12 rounded-full flex items-center justify-center">
              {verificationStatus === "loading" && (
                <div className="bg-blue-100">
                  <Loader2 className="h-6 w-6 text-blue-600 animate-spin" />
                </div>
              )}
              {verificationStatus === "success" && (
                <div className="bg-green-100">
                  <CheckCircle className="h-6 w-6 text-green-600" />
                </div>
              )}
              {verificationStatus === "error" && (
                <div className="bg-red-100">
                  <XCircle className="h-6 w-6 text-red-600" />
                </div>
              )}
            </div>

            <CardTitle>
              {verificationStatus === "loading" && "Verifying Your Email..."}
              {verificationStatus === "success" && "Email Verified!"}
              {verificationStatus === "error" && "Verification Failed"}
            </CardTitle>

            <CardDescription>{email && `Email: ${email}`}</CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="text-center">
              <p className="text-sm text-gray-600">{message}</p>
            </div>

            <div className="space-y-2">
              {verificationStatus === "success" && (
                <Button onClick={handleContinueToLogin} className="w-full">
                  Continue to Login
                </Button>
              )}

              {verificationStatus === "error" && (
                <div className="space-y-2">
                  <Link href="/auth/register" className="block">
                    <Button className="w-full">Create New Account</Button>
                  </Link>
                  <Link href="/auth/login" className="block">
                    <Button variant="outline" className="w-full bg-transparent">
                      Back to Login
                    </Button>
                  </Link>
                </div>
              )}

              {verificationStatus === "loading" && (
                <Button disabled className="w-full">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Verifying...
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <VerifyEmailPageContent />
    </Suspense>
  )
}
