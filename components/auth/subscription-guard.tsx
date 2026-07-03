"use client"

import { useEffect, useState } from "react"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Loader2, CreditCard, Clock, AlertTriangle } from "lucide-react"
import { SubscriptionStatus } from "@/lib/constants/plan-constants"

interface SubscriptionData {
  plan: string
  planId: string
  status: string
  isTrialExpired: boolean
  trialEndDate: string | null
  daysUntilExpiry: number | null
  requiresPayment: boolean
  latestPayment: any
}

interface SubscriptionGuardProps {
  children: React.ReactNode
  allowedPaths?: string[] // Paths that should be accessible even with expired trial
}

export function SubscriptionGuard({ children, allowedPaths = [] }: SubscriptionGuardProps) {
  const { formatDate } = useFormatting()
  const [subscription, setSubscription] = useState<SubscriptionData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  useEffect(() => {
    checkSubscriptionStatus()
  }, [])

  const checkSubscriptionStatus = async () => {
    try {
      const response = await fetch('/api/subscription/status')
      const data = await response.json()

      if (data.success) {
        setSubscription(data.subscription)
      } else {
        setError(data.error || 'Failed to check subscription status')
      }
    } catch (error) {
      console.error('Error checking subscription:', error)
      setError('Failed to check subscription status')
    } finally {
      setLoading(false)
    }
  }

  const handleUpgrade = () => {
    router.push('/pricing')
  }

  const handleBilling = () => {
    router.push('/billing')
  }

  // Show loading state
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Checking subscription status...</p>
        </div>
      </div>
    )
  }

  // Show error state
  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Error
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">{error}</p>
            <Button onClick={checkSubscriptionStatus} className="w-full">
              Try Again
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Check if current path is allowed even with expired trial
  const currentPath = typeof window !== 'undefined' ? window.location.pathname : ''
  const isAllowedPath = allowedPaths.some(path => currentPath.startsWith(path))

  // Block access if trial expired and not on allowed path
  if (subscription?.isTrialExpired && subscription?.requiresPayment && !isAllowedPath) {
    return (
      <div className="flex items-center justify-center min-h-screen p-4">
        <Card className="w-full max-w-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <CreditCard className="h-5 w-5" />
              Trial Expired
            </CardTitle>
            <CardDescription>
              Your free Basic Plan trial has expired
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                Your free Basic Plan trial has expired. Please purchase a plan to continue using the service.
              </AlertDescription>
            </Alert>

            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                <strong>Current Plan:</strong> {subscription.plan}
              </p>
              {subscription.trialEndDate && (
                <p className="text-sm text-muted-foreground">
                  <strong>Trial Ended:</strong> {formatDate(subscription.trialEndDate)}
                </p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <Button onClick={handleUpgrade} className="flex-1">
                <CreditCard className="mr-2 h-4 w-4" />
                View Plans & Upgrade
              </Button>
              <Button onClick={handleBilling} variant="outline" className="flex-1">
                Manage Billing
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Show trial warning if trial is ending soon (within 7 days)
  const showTrialWarning = subscription?.status === SubscriptionStatus.FREE_TRIAL && 
                           subscription?.daysUntilExpiry !== null && 
                           subscription.daysUntilExpiry <= 7

  return (
    <>
      {showTrialWarning && (
        <div className="bg-orange-50 border-b border-orange-200 p-3">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-orange-600" />
              <span className="text-sm text-orange-800">
                Your free trial expires in {subscription.daysUntilExpiry} day{subscription.daysUntilExpiry !== 1 ? 's' : ''}
              </span>
            </div>
            <Button size="sm" onClick={handleUpgrade} className="bg-orange-600 hover:bg-orange-700">
              Upgrade Now
            </Button>
          </div>
        </div>
      )}
      {children}
    </>
  )
}