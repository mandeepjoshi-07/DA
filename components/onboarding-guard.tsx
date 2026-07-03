"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/AuthContext"

interface OnboardingGuardProps {
  children: React.ReactNode
}

export function OnboardingGuard({ children }: OnboardingGuardProps) {
  const { user, loading }:any = useAuth()
  const router = useRouter()

  useEffect(() => {
    // Don't redirect while user data is loading
    if (loading) return

    // If no user, redirect to login
    if (!user && !loading) {
      router.push("/auth/login")
      return
    }

    // If user exists but company onboarding is not completed, redirect to onboarding
    if (user.company && !user.company.onboardingCompleted) {
      router.push("/onboarding")
      return
    }
  }, [user, loading, router])

  // Show loading while checking
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  // Don't render children if user needs onboarding
  if (user && user.company && !user.company.onboardingCompleted) {
    return null
  }

  return <>{children}</>
}
