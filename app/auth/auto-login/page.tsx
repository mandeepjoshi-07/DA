"use client"

import { useEffect, useState } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { useAuth } from "@/contexts/AuthContext"
import { Loader2 } from "lucide-react"

export default function AutoLoginPage() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { refreshUser } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = searchParams.get('token')
    
    if (!token) {
      setError("Missing authentication token")
      setLoading(false)
      return
    }

    const performAutoLogin = async () => {
      try {
        // Verify token and get user data
        const response = await fetch('/api/auth/verify-token', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ token }),
        })

        const data = await response.json()

        if (response.ok && data.success) {
          const { user: userData } = data.data

          console.log('Auto-login - Received user data:', {
            id: userData.id,
            email: userData.email,
            role: userData.role,
            companyId: userData.companyId,
            isActive: userData.isActive,
            company: userData.company
          })

          // IMPORTANT: Store token FIRST before any other operations
          localStorage.setItem('authToken', token)

          // Store token in cookie for middleware access (7 days)
          document.cookie = `authToken=${token}; path=/; max-age=${7 * 24 * 60 * 60}; SameSite=Lax`

          // Store user data in localStorage with all company details
          const fullUserData = {
            ...userData,
            company: userData.company || null
          }
          localStorage.setItem('user', JSON.stringify(fullUserData))

          // Determine redirect path based on role BEFORE calling refreshUser
          // IMPORTANT: Tenant users (admin, owner, etc.) go to /dashboard
          // Only super-admin goes to /super-admin/dashboard
          const normalizedRole = userData.role?.toLowerCase() || ''
          
          console.log('Auto-login - Normalized role:', normalizedRole, 'User email:', userData.email)
          
          let redirectPath = '/dashboard' // Default for tenant users (admin, owner, etc.)
          
          if (normalizedRole === 'super-admin' || normalizedRole === 'super_admin') {
            redirectPath = '/super-admin/dashboard'
          } else if (normalizedRole === 'blogger') {
            redirectPath = '/blogger/dashboard'
          } else if (normalizedRole === 'worker') {
            // Workers should always go to workers dashboard
            redirectPath = '/workers/dashboard'
          } else {
            // For tenant users (admin, owner, etc.), check status
            if (!userData.isActive) {
              redirectPath = '/pricing'
            } else if (!userData.company?.onboardingCompleted) {
              redirectPath = '/onboarding'
            } else {
              redirectPath = '/dashboard' // Tenant admin panel - THIS IS WHERE ADMIN USERS GO
            }
          }
          
          console.log('Auto-login - Will redirect to:', redirectPath, 'for role:', normalizedRole)
          
          // IMPORTANT: For admin users, we MUST redirect to /dashboard, not /super-admin/dashboard
          // The redirectPath is already determined correctly above
          
          // Ensure token and user data are fully stored before redirect
          // Use a small delay to ensure cookie is set in browser
          setLoading(false)
          
          // Use window.location.replace for a hard redirect that can't be intercepted
          // This ensures admin users go to /dashboard, not /super-admin/dashboard
          // The token is already in localStorage and cookie, so middleware will read it correctly
          setTimeout(() => {
            console.log('Auto-login - Executing hard redirect to:', redirectPath, 'for role:', normalizedRole)
            window.location.replace(redirectPath)
          }, 200)
        } else {
          setError(data.error || "Invalid authentication token")
          setLoading(false)
        }
      } catch (err: any) {
        console.error("Auto login error:", err)
        setError("Failed to authenticate. Please try again.")
        setLoading(false)
      }
    }

    performAutoLogin()
  }, [searchParams, router, refreshUser])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-blue-600 mb-4" />
          <p className="text-gray-600">Logging you in...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center max-w-md p-6">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-red-800 font-medium mb-2">Authentication Failed</p>
            <p className="text-red-600 text-sm">{error}</p>
          </div>
        </div>
      </div>
    )
  }

  return null
}

