import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/AuthContext"
import { isSuperAdmin } from "@/lib/utils"

export function useSuperAdmin() {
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
      
      if (!isSuperAdmin(user)) {
        // User is not super admin, redirect to dashboard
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
    isSuperAdmin: isSuperAdmin(user)
  }
}

export function useSuperAdminRedirect() {
  const { user, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && user && !isSuperAdmin(user)) {
      router.push('/dashboard')
    }
  }, [user, loading, router])

  return { user, loading, isSuperAdmin: isSuperAdmin(user) }
}
