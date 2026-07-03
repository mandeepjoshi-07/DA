"use client"

import type React from "react"
import { createContext, useContext, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import api from "@/lib/axios"
import { useApiErrorHandler } from "@/hooks/use-api-error-handler"

interface Company {
  id: string
  name: string
  email: string
  phone?: string
  address?: string
  website?: string
  logoUrl?: string
  subscriptionPlan: string
  billingCycle: string
  status: string
  onboardingCompleted: boolean
}

interface User {
  id: string
  email: string
  firstName: string
  lastName: string
  phone?: string
  role: string
  company: Company | null
  usertype?: string
  paid?: string
  userSubs?: boolean
  isActive: boolean
  permissions?: string[]
}

interface AuthContextType {
  user: User | null
  loading: boolean
  logoutLoading: boolean
  login: (email: string, password: string) => Promise<boolean>
  logout: () => void
  refreshUser: () => Promise<void>
  isAuthenticated: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [logoutLoading, setLogoutLoading] = useState(false)
  const [isClient, setIsClient] = useState(false)
  const router = useRouter()
  const { handleError } = useApiErrorHandler()

  // Ensure we're on the client side
  useEffect(() => {
    setIsClient(true)
  }, [])

  const isAuthenticated = !!user

  // Helper function to save user data to localStorage
  const saveUserToStorage = (userData: User) => {
    try {
      localStorage.setItem('user', JSON.stringify(userData))
    } catch (error) {
      console.error("Failed to save user data to localStorage:", error)
    }
  }

  // Helper function to get user data from localStorage
  const getUserFromStorage = (): User | null => {
    try {
      const userData = localStorage.getItem('user')
      return userData ? JSON.parse(userData) : null
    } catch (error) {
      console.error("Failed to get user data from localStorage:", error)
      return null
    }
  }

  // Helper function to clear user data from localStorage on logout.
  // Preserve the theme key so next-themes can apply the saved theme on
  // next login *before* React hydrates — no light→dark flash.
  const clearUserFromStorage = () => {
    try {
      // Save the keys we want to keep across logout.
      const preserved: Array<[string, string | null]> = [
        ["da-theme", localStorage.getItem("da-theme")],
      ]
      localStorage.removeItem("user")
      localStorage.clear()
      // Restore preserved keys.
      for (const [k, v] of preserved) {
        if (v !== null) localStorage.setItem(k, v)
      }
      sessionStorage.clear()
      document.cookie = "authToken=; path=/; max-age=0"
    } catch (error) {
      console.error("Failed to clear user data from localStorage:", error)
    }
  }

  // Helper function to set auth token in cookies for middleware access
  const setAuthTokenCookie = (token: string) => {
    try {
      // Set cookie with httpOnly: false so client can access it
      document.cookie = `authToken=${token}; path=/; max-age=${7 * 24 * 60 * 60}; SameSite=Lax`
    } catch (error) {
      console.error("Failed to set auth token cookie:", error)
    }
  }


  // Helper function to redirect based on user role
  const redirectBasedOnRole = (userRole: string) => {
    // Normalize role to lowercase for comparison
    const normalizedRole = userRole?.toLowerCase() || ''
    console.log('Redirecting based on role:', userRole, 'normalized:', normalizedRole)

    // Use replace to avoid back button issues on initial login
    if (normalizedRole === 'super-admin' || normalizedRole === 'super_admin') {
      router.replace('/super-admin/dashboard')
    } else if (normalizedRole === 'blogger') {
      console.log('Redirecting blogger to /blogger/blogs')
      router.replace('/blogger/blogs')
    } else if (normalizedRole === 'worker') {
      router.replace('/workers/dashboard')
    } else {
      router.replace('/dashboard')
    }
  }

  useEffect(() => {
    // Only run on client side to prevent hydration mismatch
    if (!isClient) {
      return
    }

    const initAuth = async () => {
      try {
        // Check if token exists in localStorage
        const token = localStorage.getItem('authToken')
        if (token) {
          // Try to get user data from localStorage first
          const storedUser = getUserFromStorage()
          if (storedUser) {
            setUser(storedUser)
            // check if user is not superadmin/blogger and then check isactive and onboarding check and redirect on the pricing and onboarding page. 
            const normalizedStoredRole = storedUser.role?.toLowerCase() || ''
            if (normalizedStoredRole !== 'super-admin' && normalizedStoredRole !== 'super_admin' && normalizedStoredRole !== 'blogger') {
              if (!storedUser.isActive) {
                router.push('/pricing')
              } else if (!storedUser.company?.onboardingCompleted) {
                router.push('/onboarding')
              }
            }
            setLoading(false);
          } else {
            // If no stored user data, try to refresh from API
            await refreshUser()
          }
        } else {
          // No token found, user is not authenticated
          setUser(null)
          setLoading(false)
        }
      } catch (error) {
        console.error("Failed to refresh user:", error)
        // Clear invalid token and user data
        localStorage.removeItem('authToken')
        clearUserFromStorage()
        setUser(null)
        setLoading(false)
      }
    }

    // Only show loading if there's actually something to check
    const token = localStorage.getItem('authToken')
    if (!token) {
      // No token to check, set loading to false immediately
      setLoading(false)
      return
    }

    // Add a small delay to prevent flash of loading state for very fast auth checks
    const timer = setTimeout(() => {
      initAuth()
    }, 100)

    return () => clearTimeout(timer)
  }, [isClient])

  const login = async (email: string, password: string): Promise<boolean> => {
    try {
      // Don't set global loading to true during login to avoid conflicts
      // The login form will handle its own loading state
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      })

      const data = await response.json()

      if (response.ok && data.success) {
        const { user: userData, token } = data.data

        // Store token in localStorage
        localStorage.setItem('authToken', token)

        // Store token in cookie for middleware access
        setAuthTokenCookie(token)

        // Store user data in localStorage
        saveUserToStorage(userData)

        // Set user data in state
        setUser(userData)
        // Normal redirect based on user role if no payment required

        // check if user is not superadmin/blogger and then check isactive and onboarding check and redirect on the pricing and onboarding page. 
        const normalizedRole = userData.role?.toLowerCase() || ''

        
        // Workers should always go to workers dashboard
        if (normalizedRole === 'worker') {
          router.replace('/workers/dashboard')
        } else if (normalizedRole !== 'super-admin' && normalizedRole !== 'super_admin' && normalizedRole !== 'blogger') {
          if (!userData.isActive) {
            router.replace('/pricing')
          } else if (!userData.company?.onboardingCompleted) {
            router.replace('/onboarding')
          } else {
            router.replace('/dashboard')
          }
        } else {
          // Use setTimeout to ensure state is updated before redirect
          setTimeout(() => {
            redirectBasedOnRole(userData.role)
          }, 100)
        }

        return true
      } else {
        // Handle non-successful responses
        if (response.status === 400 && data.requiresEmailVerification === true) {
          // Create an error object that matches the expected format
          const error = new Error(data.error || 'Email verification required')
            ; (error as any).response = {
              status: response.status,
              data: data
            }
          throw error // Re-throw the error so the login page can handle it
        }

        return false
      }
    } catch (error: any) {
      // Check if it's an email verification error
      if (error?.response?.status === 400 && error?.response?.data?.requiresEmailVerification === true) {
        // Don't return false immediately, let the login page handle the email verification UI
        // The login page will show the verification message and resend button
        throw error // Re-throw the error so the login page can handle it
      }

      return false
    }
  }

  const logout = async () => {
    try {
      setLogoutLoading(true)
      const token = localStorage.getItem('authToken')
      // Send token in Authorization header so server can blacklist it
      fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      }).catch(() => {})
      clearUserFromStorage()
      localStorage.removeItem('authToken')
      document.cookie = 'authToken=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;'
      window.location.href = "/auth/login?logout=true"
    } catch (error) {
      console.error("Logout error:", error)
      const token = localStorage.getItem('authToken')
      fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      }).catch(() => {})
      clearUserFromStorage()
      localStorage.removeItem('authToken')
      document.cookie = 'authToken=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;'
      window.location.href = "/auth/login?logout=true"
    }
  }

  const refreshUser = async () => {
    try {
      setLoading(true)
      const response = await api.get("/api/auth/me")
      if (response.data.success) {
        // handle proper data
        //@ts-ignore
        const { user, company, plan } = response.data.data;
        const userData = { ...user, company: company, plan: plan }
        // Update localStorage with fresh user data
        saveUserToStorage(userData)

        // Ensure token cookie is set for middleware access
        const token = localStorage.getItem('authToken')
        if (token) {
          setAuthTokenCookie(token)
        }

        setUser(userData);

        if (userData.role !== 'super-admin' && userData.role !== 'super_admin') {
          if (!userData.isActive) {
            router.push('/pricing')
          } else if (!userData.company?.onboardingCompleted) {
            router.push('/onboarding')
          }
          // If both conditions are met, user stays on current page
        }
      }
    } catch (error: any) {
      console.error("Failed to refresh user:", error)
      // Use the error handler hook for consistent error handling
      handleError(error)
      throw error
    } finally {
      setLoading(false)
    }
  }

  const value: AuthContextType = {
    user,
    loading: isClient ? loading : false, // Don't show loading during SSR
    logoutLoading: isClient ? logoutLoading : false, // Don't show logout loading during SSR
    login,
    logout,
    refreshUser,
    isAuthenticated,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
