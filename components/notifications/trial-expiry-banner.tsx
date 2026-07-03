"use client"

import { useState, useEffect } from "react"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { X, Clock, CreditCard, AlertTriangle } from "lucide-react"
import { useRouter } from "next/navigation"

interface TrialStatus {
  isTrialExpired: boolean
  daysUntilExpiry: number | null
  trialEndDate: string | null
  plan: string
}

export function TrialExpiryBanner() {
  const { formatDate } = useFormatting()
  const [trialStatus, setTrialStatus] = useState<TrialStatus | null>(null)
  const [dismissed, setDismissed] = useState(false)
  const [loading, setLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    checkTrialStatus()
  }, [])

  const checkTrialStatus = async () => {
    try {
      const response = await fetch('/api/subscription/status')
      const data = await response.json()

      if (data.success && data.subscription) {
        setTrialStatus({
          isTrialExpired: data.subscription.isTrialExpired,
          daysUntilExpiry: data.subscription.daysUntilExpiry,
          trialEndDate: data.subscription.trialEndDate,
          plan: data.subscription.plan
        })
      }
    } catch (error) {
      console.error('Error checking trial status:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleUpgrade = () => {
    router.push('/pricing')
  }

  const handleDismiss = () => {
    setDismissed(true)
  }

  // Don't show if loading, dismissed, or no trial status
  if (loading || dismissed || !trialStatus) {
    return null
  }

  // Show expired trial banner (critical)
  if (trialStatus.isTrialExpired) {
    return (
      <div className="bg-red-50 border-b border-red-200 p-4">
        <Alert className="border-red-200 bg-red-50">
          <AlertTriangle className="h-4 w-4 text-red-600" />
          <AlertDescription className="flex items-center justify-between w-full">
            <div className="flex items-center gap-2">
              <span className="text-red-800 font-medium">
                Your {trialStatus.plan} trial has expired.
              </span>
              <span className="text-red-700">
                Please upgrade to continue using the service.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button 
                size="sm" 
                onClick={handleUpgrade}
                className="bg-red-600 hover:bg-red-700 text-white"
              >
                <CreditCard className="mr-2 h-3 w-3" />
                Upgrade Now
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  // Show trial ending soon banner (warning - within 7 days)
  if (trialStatus.daysUntilExpiry !== null && trialStatus.daysUntilExpiry <= 7) {
    const isUrgent = trialStatus.daysUntilExpiry <= 3
    const bgColor = isUrgent ? "bg-orange-50 border-orange-200" : "bg-yellow-50 border-yellow-200"
    const textColor = isUrgent ? "text-orange-800" : "text-yellow-800"
    const iconColor = isUrgent ? "text-orange-600" : "text-yellow-600"
    const buttonColor = isUrgent ? "bg-orange-600 hover:bg-orange-700" : "bg-yellow-600 hover:bg-yellow-700"

    return (
      <div className={`${bgColor} border-b p-3`}>
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Clock className={`h-4 w-4 ${iconColor}`} />
            <div className="flex items-center gap-2">
              <span className={`text-sm font-medium ${textColor}`}>
                Your {trialStatus.plan} trial expires in {trialStatus.daysUntilExpiry} day{trialStatus.daysUntilExpiry !== 1 ? 's' : ''}
              </span>
              {trialStatus.trialEndDate && (
                <span className={`text-xs ${textColor} opacity-75`}>
                  (on {formatDate(trialStatus.trialEndDate)})
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button 
              size="sm" 
              onClick={handleUpgrade}
              className={`${buttonColor} text-white`}
            >
              <CreditCard className="mr-2 h-3 w-3" />
              Upgrade Now
            </Button>
            <Button 
              size="sm" 
              variant="ghost" 
              onClick={handleDismiss}
              className={`${textColor} hover:bg-black/5`}
            >
              <X className="h-3 w-3" />
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return null
}