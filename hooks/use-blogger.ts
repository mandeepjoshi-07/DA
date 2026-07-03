"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/AuthContext"

export function useBlogger() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const [isAuthorized, setIsAuthorized] = useState(false)

  useEffect(() => {
    if (!loading) {
      if (!user) {
        // No user, redirect to login
        router.push('/auth/login')
        return
      }
      
      const normalizedRole = user.role?.toLowerCase() || ''
      if (normalizedRole !== 'blogger') {
        // User is not blogger, redirect to dashboard
           router.push('/dashboard')
        return
      }
      
      // User is authorized
       setIsAuthorized(true)
    }
  }, [user, loading, router])

  return {
    user,
    loading,
    isAuthorized,
    isBlogger: (user?.role?.toLowerCase() || '') === 'blogger'
  }
}
