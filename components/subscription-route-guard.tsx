"use client"

import { useEffect, useState } from "react"
import { useSubscription } from "@/hooks/use-subscription"
import { isSubscriptionActive } from "@/lib/utils/subscription-utils"
import { PlanWarningDialog } from "@/components/plan-warning-dialog"
import { FeatureModule } from "@/lib/enums/feature-module"

interface SubscriptionRouteGuardProps {
  children: React.ReactNode
  requiredFeature?: FeatureModule
  action?: string
  allowProceed?: boolean
}

// Routes that require active subscription
const RESTRICTED_ROUTES = [
  '/projects/new',
  '/enquiries/new', 
  '/invoices/new',
  '/purchase-orders/new',
  '/suppliers/new',
  '/clients/new',
  '/items/new',
  '/maintenance/new',
  '/users/new',
  '/ai-sql',
  '/accounts'
]

export function SubscriptionRouteGuard({ 
  children, 
  requiredFeature,
  action = "access this feature",
  allowProceed = false 
}: SubscriptionRouteGuardProps) {
  const { subscription, loading } = useSubscription()
  const [showWarning, setShowWarning] = useState(false)
  const [isRestricted, setIsRestricted] = useState(false)

  useEffect(() => {
    if (loading) return

    const currentPath = window.location.pathname
    const isRestrictedRoute = RESTRICTED_ROUTES.some(route => 
      currentPath.startsWith(route)
    )

    if (isRestrictedRoute && !isSubscriptionActive(subscription)) {
      setIsRestricted(true)
      setShowWarning(true)
    } else {
      setIsRestricted(false)
      setShowWarning(false)
    }
  }, [subscription, loading])

  const handleProceed = () => {
    setShowWarning(false)
    // Allow user to proceed but they'll hit feature limits
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[200px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  return (
    <>
      {children}
      <PlanWarningDialog
        open={showWarning}
        onOpenChange={setShowWarning}
        feature={requiredFeature}
        action={action}
        onProceed={allowProceed ? handleProceed : undefined}
        allowProceed={allowProceed}
      />
    </>
  )
}