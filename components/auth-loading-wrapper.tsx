"use client"

import { useAuth } from "@/contexts/AuthContext"
import { GlobalLoading } from "@/components/ui/global-loading"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"

interface AuthLoadingWrapperProps {
  children: React.ReactNode
}

export function AuthLoadingWrapper({ children }: AuthLoadingWrapperProps) {
  const { loading, logoutLoading } = useAuth()
  const pathname = usePathname()
  const [isClient, setIsClient] = useState(false)

  // Ensure we're on the client side before showing loading state
  useEffect(() => {
    setIsClient(true)
  }, [])


  // Don't show global loading on auth pages to avoid conflicts
  const isAuthPage = pathname?.startsWith('/auth/')
  
  // Only render loading state on client side to prevent hydration mismatch
  if (!isClient) {
    return <>{children}</>
  }
  
  // Show logout loading with priority over regular loading
  // This provides immediate feedback before redirect
  if (logoutLoading) {
    return (
      <div className="min-h-screen">
        <GlobalLoading message="Redirecting to login..." />
      </div>
    )
  }
  
  if (loading && !isAuthPage) {
    return <GlobalLoading message="" />
  }

  return <>{children}</>
}
