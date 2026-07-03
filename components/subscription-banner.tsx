"use client"

import { useState } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { AlertTriangle, Clock, CreditCard, X } from "lucide-react"
import { useSubscription } from "@/hooks/use-subscription"
import Link from "next/link"

export function SubscriptionBanner() {
  const { subscription, loading } = useSubscription()
  const [dismissed, setDismissed] = useState(false)

  if (loading || !subscription || dismissed) return null

  // Don't show banner for starter plan or active subscriptions with more than 7 days
  if (subscription.plan === "Starter" || 
      (subscription.isActive && subscription.daysRemaining > 7)) {
    return null
  }

  let alertType: "default" | "destructive" = "default"
  let icon = Clock
  let title = ""
  let message = ""
  let actionText = ""
  let actionHref = ""

  if (subscription.isExpired && subscription.gracePeriodDays > 0) {
    // In grace period
    alertType = "destructive"
    icon = AlertTriangle
    title = "Subscription Expired"
    message = `Your subscription expired but you have ${subscription.gracePeriodDays} days left in your grace period. Renew now to avoid service interruption.`
    actionText = "Renew Subscription"
    actionHref = "/payment/checkout?plan=" + subscription.plan.toLowerCase()
  } else if (subscription.isExpired) {
    // Completely expired
    alertType = "destructive"
    icon = AlertTriangle
    title = "Subscription Suspended"
    message = "Your subscription has expired and your account has been suspended. Renew your subscription to restore access."
    actionText = "Renew Now"
    actionHref = "/payment/checkout?plan=" + subscription.plan.toLowerCase()
  } else if (subscription.daysRemaining <= 7) {
    // Expiring soon
    alertType = "default"
    icon = Clock
    title = `Subscription Expiring Soon`
    message = `Your ${subscription.plan} subscription expires in ${subscription.daysRemaining} day${subscription.daysRemaining !== 1 ? 's' : ''}. Renew now to avoid interruption.`
    actionText = "Renew Subscription"
    actionHref = "/payment/checkout?plan=" + subscription.plan.toLowerCase()
  }

  if (!title) return null

  return (
    <Alert variant={alertType} className="relative">
      <icon className="h-4 w-4" />
      <AlertDescription className="flex items-center justify-between pr-8">
        <div className="flex items-center gap-3">
          <div>
            <span className="font-medium">{title}</span>
            <div className="flex items-center gap-2 mt-1">
              <Badge variant="outline" className="text-xs">
                {subscription.plan} Plan
              </Badge>
              <span className="text-sm">{message}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link href={actionHref}>
            <Button size="sm" variant={alertType === "destructive" ? "default" : "outline"}>
              <CreditCard className="h-3 w-3 mr-1" />
              {actionText}
            </Button>
          </Link>
        </div>
      </AlertDescription>
      <Button
        variant="ghost"
        size="sm"
        className="absolute right-2 top-2 h-6 w-6 p-0"
        onClick={() => setDismissed(true)}
      >
        <X className="h-3 w-3" />
      </Button>
    </Alert>
  )
}
