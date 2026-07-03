"use client"

import React from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { AlertTriangle, Users, FolderOpen, X, Clock } from "lucide-react"
import { useSubscription } from "@/hooks/use-subscription"

interface UpgradeModalProps {
  isOpen: boolean
  onClose: () => void
  featureName: string
  currentCount: number
  limit: number | null
  onUpgrade: () => void
}

const featureIcons = {
  Projects: FolderOpen,
  Users: Users,
}

export function UpgradeModal({
  isOpen,
  onClose,
  featureName,
  currentCount,
  limit,
  onUpgrade
}: UpgradeModalProps) {
  const { subscription, loading: subscriptionLoading } = useSubscription()
  const IconComponent = featureIcons[featureName as keyof typeof featureIcons] || AlertTriangle

  // Check subscription status first - priority check
  // Use same logic as billing page: check endDate/nextBilling against current date
  // Also check daysRemaining (negative means expired) and gracePeriodDays
  const isExpired = React.useMemo(() => {
    if (!subscription || subscriptionLoading) return false
    
    // Check if endDate has passed (same logic as billing page)
    if (subscription.endDate) {
      const endDate = new Date(subscription.endDate)
      const currentDate = new Date()
      if (currentDate > endDate) {
        return true
      }
    }
    
    // Also check daysRemaining (negative means expired)
    if (subscription.daysRemaining !== undefined && subscription.daysRemaining < 0) {
      return true
    }
    
    return false
  }, [subscription, subscriptionLoading])

  // Check if in grace period (expired but still within grace period)
  const isInGracePeriod = React.useMemo(() => {
    if (!subscription || !isExpired) return false
    return subscription.gracePeriodDays > 0
  }, [subscription, isExpired])

  // Determine which message to show
  const showExpiredMessage = isExpired && !subscriptionLoading
  // Get expired message based on grace period
  const getExpiredMessage = () => {
    if (isInGracePeriod && subscription) {
      return `Your plan expired ${Math.abs(subscription.daysRemaining || 0)} days ago.`
    }
    return "Your plan has expired. Please renew to continue using premium features."
  }

  // Get icon and styling for expired state
  const getExpiredIcon = () => {
    if (isInGracePeriod) {
      return <Clock className="h-5 w-5 text-orange-600" />
    }
    return <X className="h-5 w-5 text-red-600" />
  }

  const getExpiredIconBg = () => {
    if (isInGracePeriod) {
      return "bg-orange-100"
    }
    return "bg-red-100"
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className={`flex h-10 w-10 items-center justify-center rounded-full ${showExpiredMessage ? getExpiredIconBg() : "bg-orange-100"}`}>
              {showExpiredMessage ? getExpiredIcon() : <IconComponent className="h-5 w-5 text-orange-600" />}
            </div>
            <div>
              <DialogTitle className="text-lg font-semibold">
                {showExpiredMessage 
                  ? (isInGracePeriod ? "Plan Expired" : "Plan Expired")
                  : `${featureName} Limit Reached`}
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                {showExpiredMessage 
                  ? getExpiredMessage()
                  : `You've reached your plan's limit for ${featureName.toLowerCase()}`}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>
        
        {!showExpiredMessage && (
          <div className="py-4">
            <div className="rounded-lg border bg-muted/50 p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Current Usage:</span>
                <span className="font-medium">
                  {currentCount} of {limit || 0} {featureName.toLowerCase()}
                </span>
              </div>
              {limit && (
                <div className="mt-2">
                  <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div 
                      className="bg-orange-500 transition-all duration-300"
                      style={{ width: `${Math.min(100, (currentCount / limit) * 100)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
            
            <div className="mt-4 text-sm text-muted-foreground">
              <p>
                To create more {featureName.toLowerCase()}, you'll need to upgrade your plan. 
                You can also delete existing {featureName.toLowerCase()} to free up space.
              </p>
            </div>
          </div>
        )}

        {showExpiredMessage && (
          <div className="py-4">
            <div className="text-sm text-muted-foreground">
              <p>
                You are trying to create a new {featureName.toLowerCase()}. This action is not available with an expired plan.
              </p>
            </div>
          </div>
        )}

        <DialogFooter className="flex-col sm:flex-row gap-2">
          <Button onClick={onClose} className="w-full sm:w-auto border border-gray-300 hover:bg-gray-50 bg-white" variant="secondary">
            Cancel
          </Button>
          <Button onClick={onUpgrade} className="w-full sm:w-auto">
            {showExpiredMessage ? "Renew Plan" : "Upgrade Plan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
