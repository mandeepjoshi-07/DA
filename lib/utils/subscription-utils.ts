/**
 * Utility functions for subscription status validation
 */

interface SubscriptionStatus {
  isActive?: boolean
  isExpired?: boolean
  status?: string
  isTrialExpired?: boolean
  daysUntilExpiry?: number | null
  requiresPayment?: boolean
}

/**
 * Determines if a subscription should be considered active for feature access
 * This includes:
 * - Regular active subscriptions
 * - Free trials that haven't expired
 * - Grace period subscriptions
 */
export function isSubscriptionActive(subscription: SubscriptionStatus | null | undefined): boolean {
  if (!subscription) return false

  // If explicitly marked as active, it's active
  if (subscription.isActive === true) return true

  // Special handling for Free Trial status
  if (subscription.status === "Free Trial" && !subscription.isTrialExpired) {
    return true
  }

  // Check for other active statuses
  const activeStatuses = ["Active", "Free Trial"]
  if (activeStatuses.includes(subscription.status || "")) {
    return !subscription.isTrialExpired
  }

  return false
}

/**
 * Determines if a subscription requires immediate payment/renewal
 */
export function requiresPayment(subscription: SubscriptionStatus | null | undefined): boolean {
  if (!subscription) return true

  return subscription.requiresPayment === true || subscription.isTrialExpired === true
}

/**
 * Gets a user-friendly status message for the subscription
 */
export function getSubscriptionStatusMessage(subscription: SubscriptionStatus | null | undefined): string {
  if (!subscription) return "No subscription found"

  if (subscription.status === "Free Trial") {
    if (subscription.isTrialExpired) {
      return "Free trial has expired"
    }
    if (subscription.daysUntilExpiry !== null && subscription.daysUntilExpiry !== undefined) {
      const days = subscription.daysUntilExpiry
      if (days <= 0) {
        return "Free trial expires today"
      } else if (days === 1) {
        return "Free trial expires in 1 day"
      } else {
        return `Free trial expires in ${days} days`
      }
    }
    return "Free trial is active"
  }

  if (subscription.isExpired) {
    return "Subscription has expired"
  }

  if (subscription.isActive) {
    return "Subscription is active"
  }

  return subscription.status || "Unknown status"
}

/**
 * Determines if a user should see upgrade prompts
 */
export function shouldShowUpgradePrompt(subscription: SubscriptionStatus | null | undefined): boolean {
  if (!subscription) return true

  // Show upgrade prompt for expired trials or subscriptions
  if (subscription.isTrialExpired || subscription.isExpired) {
    return true
  }

  // Show upgrade prompt for free plans (but not during active free trial)
  if (subscription.status === "Free") {
    return true
  }

  return false
}