"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { CreditCard, Clock, AlertCircle, CheckCircle } from "lucide-react"
import { useAuth } from "@/contexts/AuthContext"
import { PaymentStatus, getUserAccessLevel } from "@/lib/payment-status"

interface PaymentGateProps {
  children: React.ReactNode
  requiredPlan?: string
}

export function PaymentGate({ children, requiredPlan }: PaymentGateProps) {
  const { user } = useAuth()
  const router = useRouter()
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [accessLevel, setAccessLevel] = useState<any>(null)

  useEffect(() => {
    if (!user) return

    const checkPaymentStatus = async () => {
      try {
        // Get user's payment tracking
        const response = await fetch("/api/payment/track")
        const data = await response.json()

        if (data.success && data.data.length > 0) {
          const latestPayment = data.data[0]
          setPaymentStatus(latestPayment.status as PaymentStatus)
        } else {
          setPaymentStatus(PaymentStatus.PENDING)
        }

        // Check access level
        const userPlan = user.company?.subscriptionPlan || "free"
        const companyStatus = user.company?.status || "Pending"
        const access = getUserAccessLevel(userPlan, paymentStatus || PaymentStatus.PENDING, companyStatus)
        setAccessLevel(access)

      } catch (error) {
        console.error("Error checking payment status:", error)
        setPaymentStatus(PaymentStatus.PENDING)
      } finally {
        setLoading(false)
      }
    }

    checkPaymentStatus()
  }, [user, paymentStatus])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  // If user needs payment completion, show payment gate
  if (accessLevel?.needsPayment) {
    return <PaymentRequiredGate 
      user={user} 
      paymentStatus={paymentStatus} 
      accessLevel={accessLevel}
      requiredPlan={requiredPlan}
    />
  }

  // If user has limited access, show trial notice
  if (accessLevel?.trialDaysLeft) {
    return <TrialNoticeGate 
      user={user} 
      accessLevel={accessLevel}
      children={children}
    />
  }

  // User has full access
  return <>{children}</>
}

function PaymentRequiredGate({ user, paymentStatus, accessLevel, requiredPlan }: any) {
  const router = useRouter()

  const handleCompletePayment = () => {
    router.push("/pricing")
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <Card className="max-w-md w-full">
        <CardHeader className="text-center">
          <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-yellow-100 mb-4">
            <CreditCard className="h-6 w-6 text-yellow-600" />
          </div>
          <CardTitle className="text-2xl font-bold text-gray-900">
            Payment Required
          </CardTitle>
          <CardDescription>
            Complete your payment to access all features
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Your account is set up but payment is pending. Complete payment to unlock all features.
            </AlertDescription>
          </Alert>

          <div className="space-y-2">
            <p className="text-sm text-gray-600">
              <strong>Plan:</strong> {user?.company?.subscriptionPlan || "Professional"}
            </p>
            <p className="text-sm text-gray-600">
              <strong>Status:</strong> {paymentStatus === PaymentStatus.PENDING ? "Pending Payment" : "Payment Required"}
            </p>
          </div>

          <Button 
            onClick={handleCompletePayment}
            className="w-full"
            size="lg"
          >
            <CreditCard className="mr-2 h-4 w-4" />
            Complete Payment
          </Button>

          <Button 
            variant="outline" 
            onClick={() => router.push("/dashboard")}
            className="w-full"
          >
            Go to Dashboard (Limited Access)
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

function TrialNoticeGate({ user, accessLevel, children }: any) {
  const router = useRouter()

  const handleUpgrade = () => {
    router.push("/pricing")
  }

  return (
    <div className="relative">
      {/* Trial Banner */}
      <div className="bg-blue-50 border-l-4 border-blue-400 p-4 mb-4">
        <div className="flex">
          <div className="flex-shrink-0">
            <Clock className="h-5 w-5 text-blue-400" />
          </div>
          <div className="ml-3">
            <p className="text-sm text-blue-700">
              <strong>Trial Period:</strong> You have {accessLevel.trialDaysLeft} days left in your trial. 
              <button 
                onClick={handleUpgrade}
                className="ml-2 underline hover:no-underline"
              >
                Upgrade now
              </button> to continue using all features.
            </p>
          </div>
        </div>
      </div>

      {/* Main Content */}
      {children}
    </div>
  )
}
