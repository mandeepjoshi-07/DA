"use client"

import { ReactNode } from "react"
import { SubscriptionGuard } from "@/components/auth/subscription-guard"
import { TrialExpiryBanner } from "@/components/notifications/trial-expiry-banner"

interface MainLayoutWithSubscriptionProps {
  children: ReactNode
}

export function MainLayoutWithSubscription({ children }: MainLayoutWithSubscriptionProps) {
  // Define paths that should be accessible even with expired trial
  const allowedPaths = [
    '/pricing',
    '/billing',
    '/subscription',
    '/profile',
    '/settings/billing',
    '/logout'
  ]

  return (
    <SubscriptionGuard allowedPaths={allowedPaths}>
      <div className="min-h-screen bg-background">
        {/* Trial expiry banner - shows at top of all pages */}
        <TrialExpiryBanner />
        
        {/* Main content */}
        <main>
          {children}
        </main>
      </div>
    </SubscriptionGuard>
  )
}