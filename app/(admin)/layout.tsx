"use client"

import type React from "react"
import { useEffect, useState } from "react"
import { SidebarProvider } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/app-sidebar"
import { Header } from "@/components/header"
import { AuthProvider } from "@/contexts/AuthContext"
import { FeatureLimitsProvider } from "@/contexts/FeatureLimitsContext"
import { NavPreferencesProvider } from "@/contexts/NavPreferencesContext"
import { AuthLoadingWrapper } from "@/components/auth-loading-wrapper"
import { ThemeSync } from "@/components/theme-sync"
import { useSubscription } from "@/hooks/use-subscription"
import { isSubscriptionActive } from "@/lib/utils/subscription-utils"
import { useAuth } from "@/contexts/AuthContext"
import { usePathname, useRouter } from "next/navigation"

// Route → required permission mapping
const ROUTE_PERMISSIONS: Record<string, string> = {
  '/projects':             'PROJECTS',
  '/enquiries':            'ENQUIRIES',
  '/invoices':             'FINANCIAL',
  '/reports':              'FINANCIAL',
  '/items':                'INVENTORY',
  '/inventory':            'INVENTORY',
  '/suppliers':            'SUPPLIERS',
  '/purchase-orders':      'PURCHASE_ORDERS',
  '/po-payments':          'PURCHASE_ORDERS',
  '/receiving':            'RECEIVING',
  '/procurement-projects': 'INVENTORY',
  '/stock-out':            'INVENTORY',
  '/maintenance':          'OPERATIONS',
  '/maintenance-flow/billing': 'OPERATIONS',
  '/premium-calculator':   'OPERATIONS',
  '/users':                'MANAGEMENT',
  '/clients':              'MANAGEMENT',
  '/notifications':        'MANAGEMENT',
  '/attendance':           'WORKER_TRACKING',
  '/tracking':             'WORKER_TRACKING',
  '/ai-sql':               'AI_ASSISTANT',
  '/accounts':             'ACCOUNTS',
  '/hrms':                 'HRMS',
  '/amc/register':         'AMC_FULL',
  '/amc/assignments':      'AMC_FULL',
  '/amc/billing':          'AMC_FULL',
  '/amc/contacts':         'AMC_FULL',
  '/amc':                  'AMC_SERVICE',
  '/maintenance-flow':     'OPERATIONS',
}

// Routes that require an active subscription — expired plan → redirect to /billing
// Dashboard, billing, settings, profile are always accessible
const SUBSCRIPTION_REQUIRED_ROUTES = [
  // '/projects',
  // '/enquiries',
  // '/invoices',
  // '/reports',
  // '/items',
  // '/inventory',
  // '/suppliers',
  // '/purchase-orders',
  // '/receiving',
  // '/procurement-projects',
  // '/stock-out',
  // '/maintenance',  // handled via PlanWarningDialog in page
  '/premium-calculator',
  // '/quotations',   // handled via PlanWarningDialog in page
  // '/users',
  // '/clients',
  // '/notifications',
  // '/attendance',
  // '/tracking',
  // '/ai-sql',
  // '/accounts',
  // '/hrms',
]


// Mock function to check subscription features
const checkFeatureAccess = (feature: string) => {
  // In a real app, this would check the user's subscription plan
  const userPlan = "professional" // This would come from user context/API

  const featureMatrix = {
    starter: ["projects", "calculator", "basic-inventory"],
    professional: ["projects", "calculator", "basic-inventory", "layout", "recommendations", "invoices", "reports"],
    enterprise: [
      "projects",
      "calculator",
      "basic-inventory",
      "layout",
      "recommendations",
      "invoices",
      "reports",
      "tracking",
      "geofencing",
    ],
  }

  return featureMatrix[userPlan as keyof typeof featureMatrix]?.includes(feature) || false
}

// Admin Layout Content Component (needs to be inside providers)
function AdminLayoutContent({ children }: { children: React.ReactNode }) {
  const [hasTrackingAccess, setHasTrackingAccess] = useState(false)
  const { subscription, loading: subscriptionLoading } = useSubscription()
  const { user, loading: authLoading } = useAuth()
  const pathname = usePathname()
  const router = useRouter()

  // // Onboarding check - redirect to onboarding if not completed
  useEffect(() => {
    if (authLoading || !user) return
    
    // Skip onboarding check for onboarding page itself
    if (pathname === '/onboarding') return
    
    // Check if onboarding is completed
    const company = (user as any)?.company
    if (company && !company.onboardingCompleted) {
      router.replace('/onboarding')
    }
  }, [user, authLoading, pathname, router])

  // Permission guard (role-based)
  useEffect(() => {
    if (authLoading || !user) return
    const isAdminRole = ['super_admin', 'superAdmin', 'admin', 'owner'].includes(user.role)
    if (isAdminRole) return

    const perms: string[] = (() => {
      const p = (user as any)?.permissions
      if (Array.isArray(p)) return p.map((x: any) => String(x).toUpperCase())
      if (typeof p === 'string') { try { return (JSON.parse(p) as any[]).map((x: any) => String(x).toUpperCase()) } catch { return [] } }
      return []
    })()

    // Find matching route permission
    const matchedRoute = Object.keys(ROUTE_PERMISSIONS).find(route =>
      pathname === route || pathname.startsWith(route + '/')
    )

    if (matchedRoute) {
      const required = ROUTE_PERMISSIONS[matchedRoute]
      if (!perms.includes(required)) {
        router.replace('/access-denied')
      }
    }
  }, [pathname, user, authLoading])

  // Subscription expiry guard — redirect any restricted route to /billing when plan is expired
  useEffect(() => {
    if (subscriptionLoading || !subscription) return
    if (isSubscriptionActive(subscription)) return

    const isRestricted = SUBSCRIPTION_REQUIRED_ROUTES.some(route =>
      pathname === route || pathname.startsWith(route + '/')
    )
    if (isRestricted) {
      router.replace('/billing')
    }
  }, [pathname, subscription, subscriptionLoading])

  useEffect(() => {
    setHasTrackingAccess(checkFeatureAccess("tracking"))
  }, [])

  // Check if subscription allows access to features
  const hasSubscriptionAccess = isSubscriptionActive(subscription)

  return (
    <SidebarProvider>
      {/* Pulls the user's saved theme on login and applies it. */}
      <ThemeSync />

      <div className="flex flex-col md:flex-row min-h-screen w-full bg-sidebar">
        <AppSidebar
          hasTrackingAccess={hasTrackingAccess}
          subscription={subscription}
          subscriptionLoading={subscriptionLoading}
          hasSubscriptionAccess={hasSubscriptionAccess}
        />
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-white dark:bg-background md:rounded-tl-3xl md:rounded-bl-3xl h-screen">
          <div className="sticky top-0 z-50">
            <Header subscription={subscription} />
          </div>
          <main className="flex-1 overflow-auto p-6 bg-white dark:bg-background">{children}</main>
        </div>
      </div>
    </SidebarProvider>
  )
}


export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <AuthProvider>
     
        <AuthLoadingWrapper>
          <FeatureLimitsProvider>
            <NavPreferencesProvider>
              <AdminLayoutContent>{children}</AdminLayoutContent>
            </NavPreferencesProvider>
          </FeatureLimitsProvider>
        </AuthLoadingWrapper>
     
    </AuthProvider>
  )
}