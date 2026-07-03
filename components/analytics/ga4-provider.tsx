'use client'

import { createContext, useContext, useEffect, ReactNode, Suspense } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { 
  initializeGA4, 
  trackPageView, 
  getCurrentPageData, 
  isGA4Enabled,
  GA4PageView 
} from '@/lib/analytics'

interface GA4ContextType {
  trackPageView: (pageData: GA4PageView) => void
  isEnabled: boolean
}

const GA4Context = createContext<GA4ContextType | undefined>(undefined)

interface GA4ProviderProps {
  children: ReactNode
}

// Component that uses useSearchParams - needs to be wrapped in Suspense
function GA4Tracker() {
  const pathname = usePathname()
  const searchParams = useSearchParams()

  // Track page views on route changes
  useEffect(() => {
    if (!isGA4Enabled()) return

    const pageData = getCurrentPageData()
    
    // Add section and category based on pathname
    const section = getSectionFromPathname(pathname)
    const category = getCategoryFromPathname(pathname)
    
    trackPageView({
      ...pageData,
      content_group1: section,
      content_group2: category,
    })
  }, [pathname, searchParams])

  return null
}

export function GA4Provider({ children }: GA4ProviderProps) {
  // Initialize GA4 on mount
  useEffect(() => {
    if (isGA4Enabled()) {
      initializeGA4()
    }
  }, [])

  const contextValue: GA4ContextType = {
    trackPageView,
    isEnabled: isGA4Enabled(),
  }

  return (
    <GA4Context.Provider value={contextValue}>
      {children}
    </GA4Context.Provider>
  )
}

// Hook to use GA4 context
export function useGA4() {
  const context = useContext(GA4Context)
  if (context === undefined) {
    throw new Error('useGA4 must be used within a GA4Provider')
  }
  return context
}

// Helper functions to categorize pages
function getSectionFromPathname(pathname: string): string {
  if (pathname.startsWith('/dashboard')) return 'Dashboard'
  if (pathname.startsWith('/workers')) return 'Workers'
  if (pathname.startsWith('/admin')) return 'Admin'
  if (pathname.startsWith('/super-admin')) return 'Super Admin'
  if (pathname.startsWith('/auth')) return 'Authentication'
  if (pathname.startsWith('/payment')) return 'Payment'
  if (pathname.startsWith('/hvac-calculator')) return 'Calculator'
  if (pathname.startsWith('/free-hvac-duct-size-calculator')) return 'Calculator'
  if (pathname.startsWith('/about')) return 'About'
  if (pathname.startsWith('/contact')) return 'Contact'
  if (pathname.startsWith('/help')) return 'Help'
  if (pathname.startsWith('/faq')) return 'FAQ'
  if (pathname.startsWith('/blog')) return 'Blog'
  if (pathname.startsWith('/careers')) return 'Careers'
  if (pathname.startsWith('/community')) return 'Community'
  if (pathname.startsWith('/privacy')) return 'Legal'
  if (pathname.startsWith('/terms')) return 'Legal'
  if (pathname === '/') return 'Home'
  return 'Other'
}

function getCategoryFromPathname(pathname: string): string {
  if (pathname.startsWith('/projects')) return 'Projects'
  if (pathname.startsWith('/items')) return 'Inventory'
  if (pathname.startsWith('/users')) return 'Users'
  if (pathname.startsWith('/workers')) return 'Workers'
  if (pathname.startsWith('/maintenance')) return 'Maintenance'
  if (pathname.startsWith('/reports')) return 'Reports'
  if (pathname.startsWith('/settings')) return 'Settings'
  if (pathname.startsWith('/workers/dashboard')) return 'Worker Dashboard'
  if (pathname.startsWith('/workers/projects')) return 'Worker Projects'
  if (pathname.startsWith('/workers/tasks')) return 'Worker Tasks'
  if (pathname.startsWith('/workers/attendance')) return 'Associates Attendance'
  if (pathname.startsWith('/workers/sessions')) return 'Worker Sessions'
  if (pathname.startsWith('/workers/time-tracking')) return 'Worker Time Tracking'
  if (pathname.startsWith('/workers/map')) return 'Worker Map'
  if (pathname.startsWith('/workers/location')) return 'Worker Location'
  if (pathname.startsWith('/admin/users')) return 'User Management'
  if (pathname.startsWith('/admin/companies')) return 'Company Management'
  if (pathname.startsWith('/admin/subscriptions')) return 'Subscription Management'
  if (pathname.startsWith('/super-admin')) return 'Super Admin'
  if (pathname.startsWith('/auth/login')) return 'Login'
  if (pathname.startsWith('/auth/register')) return 'Registration'
  if (pathname.startsWith('/auth/forgot-password')) return 'Password Reset'
  if (pathname.startsWith('/payment')) return 'Payment'
  if (pathname.startsWith('/hvac-calculator')) return 'HVAC Calculator'
  if (pathname.startsWith('/free-hvac-duct-size-calculator')) return 'Free Calculator'
  return 'General'
}
