"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AlertTriangle, CreditCard, Clock, X } from "lucide-react"
import { useSubscription } from "@/hooks/use-subscription"
import { FeatureModule } from "@/lib/enums/feature-module"
import { isSubscriptionActive, getSubscriptionStatusMessage } from "@/lib/utils/subscription-utils"
import Link from "next/link"

interface PlanWarningDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  feature?: FeatureModule
  action?: string // e.g., "create project", "add user", etc.
  onProceed?: () => void // Optional callback if action should proceed despite warning
  allowProceed?: boolean // Whether to show a "Proceed Anyway" button
}

export function PlanWarningDialog({
  open,
  onOpenChange,
  feature,
  action = "perform this action",
  onProceed,
  allowProceed = false
}: PlanWarningDialogProps) {
  const { subscription, limits, loading } = useSubscription()
  const [warningType, setWarningType] = useState<'expired' | 'grace' | 'limit' | 'feature' | null>(null)
  const [warningMessage, setWarningMessage] = useState("")
  
  useEffect(() => {
    if (!subscription || loading) return

    // Use utility function to properly check if subscription is active
    if (!isSubscriptionActive(subscription)) {
      if (subscription.gracePeriodDays > 0) {
        setWarningType('grace')
        setWarningMessage(
          `Your plan expired ${Math.abs(subscription.daysRemaining)} days ago.`
        )
      } else {
        setWarningType('expired')
        setWarningMessage("Your plan has expired. Please renew to continue using premium features.")
      }
      return
    }

    // Check feature access if feature is specified
    if (feature) {
      const featureLabel = getFeatureLabel(feature)

      // For now, we'll assume all features are available in active plans
      // You can extend this logic based on your plan structure
      if (!isSubscriptionActive(subscription)) {
        setWarningType('feature')
        setWarningMessage(`Your current plan does not include access to ${featureLabel}. Please upgrade to continue.`)
        return
      }
    }

    // Check usage limits
    if (limits) {
      // This would need to be enhanced based on current usage counts
      // For now, we'll just show if limits exist
      setWarningType(null)
    }

    setWarningType(null)
  }, [subscription, limits, loading, feature])

  const getFeatureLabel = (featureModule: FeatureModule): string => {
    const featureLabels: Record<FeatureModule, string> = {
      [FeatureModule.DASHBOARD]: "Dashboard Management",
      [FeatureModule.PROJECTS]: "Project Management",
      [FeatureModule.ENQUIRIES]: "Enquiry Management",
      [FeatureModule.FINANCIAL]: "Financial Management",
      [FeatureModule.OPERATIONS]: "Operation Management",
      [FeatureModule.MANAGEMENT]: "User Management",
      [FeatureModule.MOBILE_APP]: "Mobile App Access",
      [FeatureModule.WORKER_TRACKING]: "Worker Tracking",
      [FeatureModule.SUPPLIERS]: "Supplier Management",
      [FeatureModule.PURCHASE_ORDERS]: "Purchase Orders",
      [FeatureModule.RECEIVING]: "Receiving Orders",
      [FeatureModule.INVENTORY]: "Inventory Management",
      [FeatureModule.MAINTENANCE]: "Maintenance Management",
      [FeatureModule.ACCOUNTS]: "Accounts Management",
      [FeatureModule.AI_ASSISTANT]: "AI Assistant",
      [FeatureModule.OTHER]: "Other Features"
    }as any
    return featureLabels[featureModule] || "This Feature"
  }

  const getWarningIcon = () => {
    switch (warningType) {
      case 'expired':
        return <X className="h-6 w-6 text-red-500" />
      case 'grace':
        return <Clock className="h-6 w-6 text-orange-500" />
      case 'limit':
      case 'feature':
        return <AlertTriangle className="h-6 w-6 text-yellow-500" />
      default:
        return <AlertTriangle className="h-6 w-6 text-yellow-500" />
    }
  }

  const getWarningColor = () => {
    switch (warningType) {
      case 'expired':
        return "border-red-500/40 bg-red-500/10 text-red-400"
      case 'grace':
        return "border-orange-500/40 bg-orange-500/10 text-orange-400"
      case 'limit':
      case 'feature':
        return "border-yellow-500/40 bg-yellow-500/10 text-yellow-400"
      default:
        return "border-yellow-500/40 bg-yellow-500/10 text-yellow-400"
    }
  }

  if (loading || !warningType) {
    return null
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Plan Limitation
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <Alert className={getWarningColor()}>
            <AlertDescription className="text-sm font-medium">
              {warningMessage}
            </AlertDescription>
          </Alert>

          <div className="text-sm text-muted-foreground">
            <p>
              You are trying to {action}. {warningType === 'expired' ? 'This action is not available with an expired plan.' : 'This may not be available with your current plan.'}
            </p>
          </div>
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="w-full sm:w-auto"
          >
            Cancel
          </Button>

          {allowProceed && onProceed && warningType !== 'expired' && (
            <Button
              variant="secondary"
              onClick={() => {
                onProceed()
                onOpenChange(false)
              }}
              className="w-full sm:w-auto"
            >
              Proceed Anyway
            </Button>
          )}

          <Link href="/billing" className="w-full sm:w-auto">
            <Button className="w-full flex items-center gap-2">
              <CreditCard className="h-4 w-4" />
              {warningType === 'expired' ? 'Renew Plan' : 'Upgrade Plan'}
            </Button>
          </Link>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}