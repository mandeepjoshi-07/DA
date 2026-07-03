"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Progress } from "@/components/ui/progress"
import { 
  Check, AlertCircle, Clock, Calendar, CreditCard, ArrowRight, 
  Receipt, FileText, BarChart3, Settings, Download, RefreshCw, AlertTriangle
} from "lucide-react"
import Link from "next/link"
import { ScrollableTable } from "@/components/ui/scrollable-table"
import { toast } from "sonner"
import { useCurrentPlan } from "@/hooks/use-current-plan"
import { useFormatting } from "@/lib/hooks/use-formatting"

interface SubscriptionPayment {
  id: string
  amount: string
  currency: string
  status: string
  paymentId: string | null
  orderId: string | null
  subscriptionPlan: string
  billingCycle: string
  startDate: string
  endDate: string | null
  createdAt: string
  updatedAt: string
  paymentMethod: string | null
  paymentDetails?: {
    transactionId?: string
    cardNetwork?: string
    cardLastFour?: string
    customerEmail?: string
    customerName?: string
    receiptId?: string
    gatewayFee?: number
    tax?: number
    netAmount?: number
    processor?: string
    [key: string]: any
  } | null
}

interface UsageStats {
  projects: {
    used: number
    limit: number | null
    percentage: number | null
  }
  users: {
    used: number
    limit: number | null
    percentage: number | null
  }
  storage: {
    used: number
    limit: number | null
    percentage: number | null
    unit: string
  }
}

interface SubscriptionFeatures {
  projects: number | string
  users: number | string
  storage: string
  support: string
  advancedCalculator: boolean
  workerTracking: boolean
  customIntegrations: boolean
  whiteLabel: boolean
}

interface CompanySubscription {
  plan: string
  billingCycle: string
  status: string
  nextBillingDate: string | null
  startDate: Date | string
  endDate: Date | string | null
  autoRenew: boolean
  payments: SubscriptionPayment[]
  usage: UsageStats
  features: SubscriptionFeatures
}

export default function SubscriptionPage() {
  const [subscription, setSubscription] = useState<CompanySubscription | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState("overview")
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [showCancelConfirm, setShowCancelConfirm] = useState(false)
  const [actionInProgress, setActionInProgress] = useState<string | null>(null)
  
  // Get current plan data
  const { plan: currentPlan, billingCycle: currentBillingCycle, status: planStatus, loading: planLoading } = useCurrentPlan()
  const { formatDate, formatDateTime } = useFormatting()

  useEffect(() => {
    fetchSubscription()
  }, [])

  const fetchSubscription = async () => {
    try {
      setIsRefreshing(true)
      const response = await fetch("/api/subscription")
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to fetch subscription details")
      }

      setSubscription(data.subscription)
    } catch (error) {
      console.error("Error fetching subscription:", error)
      setError(error instanceof Error ? error.message : "Failed to load subscription details")
    } finally {
      setIsLoading(false)
      setIsRefreshing(false)
    }
  }


  const formatCurrency = (amount: string | number) => {
    const numAmount = typeof amount === 'string' ? parseFloat(amount) : amount
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(numAmount)
  }

  const calculateDaysLeft = (endDate: string | null) => {
    if (!endDate) return 0
    
    const end = new Date(endDate)
    const now = new Date()
    
    const diffTime = end.getTime() - now.getTime()
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  }

  const handleDownloadInvoice = (paymentId: string) => {
    // Invoice download not yet implemented
    toast.info(`Invoice download for payment ${paymentId} is not available yet`)
  }

  const handleChangeBillingCycle = async (billingCycle: string) => {
    try {
      setActionInProgress("billing_cycle")
      const response = await fetch("/api/subscription/actions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "change_billing_cycle",
          data: { billingCycle }
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to change billing cycle")
      }

      // Refresh subscription data
      fetchSubscription()
    } catch (error) {
      console.error("Error changing billing cycle:", error)
      setError(error instanceof Error ? error.message : "Failed to change billing cycle")
    } finally {
      setActionInProgress(null)
    }
  }

  const handleToggleAutoRenew = async () => {
    try {
      setActionInProgress("auto_renew")
      const response = await fetch("/api/subscription/actions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "toggle_auto_renew",
          data: { autoRenew: !subscription?.autoRenew }
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to update auto-renewal settings")
      }

      // Update subscription locally
      if (subscription) {
        setSubscription({
          ...subscription,
          autoRenew: !subscription.autoRenew
        })
      }
    } catch (error) {
      console.error("Error updating auto-renewal:", error)
      setError(error instanceof Error ? error.message : "Failed to update auto-renewal settings")
    } finally {
      setActionInProgress(null)
    }
  }

  const handleCancelSubscription = async () => {
    try {
      setActionInProgress("cancel")
      const response = await fetch("/api/subscription/actions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "cancel",
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to cancel subscription")
      }

      setShowCancelConfirm(false)
      // Refresh subscription data
      fetchSubscription()
    } catch (error) {
      console.error("Error cancelling subscription:", error)
      setError(error instanceof Error ? error.message : "Failed to cancel subscription")
    } finally {
      setActionInProgress(null)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading subscription details...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-6">
        <Alert variant="destructive" className="mb-6">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button asChild>
          <Link href="/dashboard">Return to Dashboard</Link>
        </Button>
      </div>
    )
  }

  if (!subscription) {
    return (
      <div className="p-6">
        <Card>
          <CardHeader>
            <CardTitle>No Active Subscription</CardTitle>
            <CardDescription>
              You don't have an active subscription plan. Upgrade to access premium features.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-gray-600 mb-6">
              Your account is currently on the free plan with limited features.
            </p>
            <Button asChild>
              <Link href="/payment">
                Upgrade Now <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const isActive = planStatus === "Active"
  const latestPayment = subscription.payments.length > 0 ? subscription.payments[0] : null
  
  // Ensure we have valid dates for calculations
  let startDate = null;
  let endDate = null;
  
  try {
    startDate = latestPayment?.startDate ? new Date(latestPayment.startDate) : null;
    endDate = latestPayment?.endDate ? new Date(latestPayment.endDate) : null;
  } catch (e) {
    console.error("Error parsing dates:", e);
  }
  
  // Calculate days left and progress
  const daysLeft = endDate ? calculateDaysLeft(endDate.toISOString()) : 0
  const totalDays = subscription.billingCycle === "Monthly" ? 30 : 365
  const progressPercentage = Math.max(0, Math.min(100, ((totalDays - daysLeft) / totalDays) * 100))

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6 flex-wrap gap-2">
        <h1 className="text-2xl font-bold">Subscription Management</h1>
        <Button 
          variant="outline" 
          size="sm" 
          onClick={fetchSubscription} 
          disabled={isRefreshing}
        >
          <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Subscription Overview Card */}
      <Card className="mb-6">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-xl">
                {subscription.plan} Plan
                <Badge className={`ml-3 ${isActive ? "bg-green-600" : "bg-amber-600"}`}>
                  {isActive ? "Active" : "Inactive"}
                </Badge>
              </CardTitle>
              <CardDescription>
                {subscription.billingCycle} billing • {formatCurrency(latestPayment?.amount || 0)}/{subscription.billingCycle === "Monthly" ? "month" : "year"}
              </CardDescription>
            </div>
            <Button asChild variant="outline">
              <Link href="/payment">Change Plan</Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            {/* Subscription Period */}
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span>Current Period</span>
                <span>
                  {daysLeft > 0 ? `${daysLeft} days left` : "Expired"}
                </span>
              </div>
              <Progress value={progressPercentage} className="h-2" />
              <div className="flex justify-between text-xs text-gray-500 mt-1">
                                  <span>Started: {formatDate((latestPayment?.startDate || null) as any)}</span>
                  <span>Renews: {formatDate((latestPayment?.endDate || null) as any)}</span>
              </div>
            </div>

            <Separator />

            {/* Key Subscription Details */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="flex items-start gap-3">
                <div className="bg-blue-50 p-2 rounded-md">
                  <Calendar className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <p className="font-medium">Billing Cycle</p>
                  <p className="text-sm text-gray-600">{subscription.billingCycle}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="bg-green-50 p-2 rounded-md">
                  <CreditCard className="h-5 w-5 text-green-600" />
                </div>
                <div>
                  <p className="font-medium">Payment Method</p>
                  <p className="text-sm text-gray-600">{latestPayment?.paymentMethod || "Credit/Debit Card"}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="bg-purple-50 p-2 rounded-md">
                  <Receipt className="h-5 w-5 text-purple-600" />
                </div>
                <div>
                  <p className="font-medium">Last Payment</p>
                  <p className="text-sm text-gray-600">
                    {latestPayment ? formatDate(latestPayment.createdAt) : "-"}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Detailed Subscription Information */}
      <Tabs defaultValue="overview" value={activeTab} onValueChange={setActiveTab} className="mb-6">
        <TabsList className="grid grid-cols-4 mb-6">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="billing">Billing History</TabsTrigger>
          <TabsTrigger value="usage">Usage</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>
        
        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Plan Features</CardTitle>
              <CardDescription>Features included in your {subscription.plan} plan</CardDescription>
            </CardHeader>
            <CardContent>
              {subscription.plan === "Professional" ? (
                <div className="grid md:grid-cols-2 gap-3">
                  <div className="flex items-start gap-2">
                    <Check className="h-5 w-5 text-green-600 mt-0.5" />
                    <span>Unlimited projects</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Check className="h-5 w-5 text-green-600 mt-0.5" />
                    <span>Advanced heat load calculator</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Check className="h-5 w-5 text-green-600 mt-0.5" />
                    <span>Duct layout planning</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Check className="h-5 w-5 text-green-600 mt-0.5" />
                    <span>Full inventory management</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Check className="h-5 w-5 text-green-600 mt-0.5" />
                    <span>Up to 10 users</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Check className="h-5 w-5 text-green-600 mt-0.5" />
                    <span>Advanced reporting</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Check className="h-5 w-5 text-green-600 mt-0.5" />
                    <span>10GB storage</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Check className="h-5 w-5 text-green-600 mt-0.5" />
                    <span>Priority support</span>
                  </div>
                </div>
              ) : subscription.plan === "Enterprise" ? (
                <div className="grid md:grid-cols-2 gap-3">
                  <div className="flex items-start gap-2">
                    <Check className="h-5 w-5 text-green-600 mt-0.5" />
                    <span>Everything in Professional</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Check className="h-5 w-5 text-green-600 mt-0.5" />
                    <span>Real-time associate tracking</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Check className="h-5 w-5 text-green-600 mt-0.5" />
                    <span>GPS geofencing</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Check className="h-5 w-5 text-green-600 mt-0.5" />
                    <span>Custom integrations</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Check className="h-5 w-5 text-green-600 mt-0.5" />
                    <span>Unlimited users</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Check className="h-5 w-5 text-green-600 mt-0.5" />
                    <span>White-label options</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Check className="h-5 w-5 text-green-600 mt-0.5" />
                    <span>Unlimited storage</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Check className="h-5 w-5 text-green-600 mt-0.5" />
                    <span>Dedicated support</span>
                  </div>
                </div>
              ) : (
                <div className="grid md:grid-cols-2 gap-3">
                  <div className="flex items-start gap-2">
                    <Check className="h-5 w-5 text-green-600 mt-0.5" />
                    <span>Up to 3 projects</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Check className="h-5 w-5 text-green-600 mt-0.5" />
                    <span>Basic heat load calculator</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Check className="h-5 w-5 text-green-600 mt-0.5" />
                    <span>Simple project management</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Check className="h-5 w-5 text-green-600 mt-0.5" />
                    <span>1 user account</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Plan Comparison Card */}
          <Card>
            <CardHeader>
              <CardTitle>Plan Comparison</CardTitle>
              <CardDescription>Compare your current plan with other available options</CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollableTable>
                <table className="w-full text-sm min-w-[900px]">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-3 px-4 font-medium">Feature</th>
                      <th className="text-center py-3 px-4 font-medium">Starter</th>
                      <th className="text-center py-3 px-4 font-medium">Professional</th>
                      <th className="text-center py-3 px-4 font-medium">Enterprise</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b">
                      <td className="py-3 px-4">Price</td>
                      <td className="py-3 px-4 text-center">Free</td>
                      <td className="py-3 px-4 text-center">{formatCurrency(7500)}/month</td>
                      <td className="py-3 px-4 text-center">{formatCurrency(15000)}/month</td>
                    </tr>
                    <tr className="border-b">
                      <td className="py-3 px-4">Projects</td>
                      <td className="py-3 px-4 text-center">3</td>
                      <td className="py-3 px-4 text-center">Unlimited</td>
                      <td className="py-3 px-4 text-center">Unlimited</td>
                    </tr>
                    <tr className="border-b">
                      <td className="py-3 px-4">Users</td>
                      <td className="py-3 px-4 text-center">1</td>
                      <td className="py-3 px-4 text-center">10</td>
                      <td className="py-3 px-4 text-center">Unlimited</td>
                    </tr>
                    <tr className="border-b">
                      <td className="py-3 px-4">Storage</td>
                      <td className="py-3 px-4 text-center">1GB</td>
                      <td className="py-3 px-4 text-center">10GB</td>
                      <td className="py-3 px-4 text-center">Unlimited</td>
                    </tr>
                    <tr className="border-b">
                      <td className="py-3 px-4">Associate Tracking</td>
                      <td className="py-3 px-4 text-center">❌</td>
                      <td className="py-3 px-4 text-center">❌</td>
                      <td className="py-3 px-4 text-center">✅</td>
                    </tr>
                    <tr className="border-b">
                      <td className="py-3 px-4">Support</td>
                      <td className="py-3 px-4 text-center">Email</td>
                      <td className="py-3 px-4 text-center">Priority</td>
                      <td className="py-3 px-4 text-center">Dedicated</td>
                    </tr>
                  </tbody>
                </table>
              </ScrollableTable>
            </CardContent>
            <CardFooter>
              <Button asChild variant="outline" className="w-full">
                <Link href="/payment">Compare Plans</Link>
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>
        
        {/* Billing History Tab */}
        <TabsContent value="billing">
          <Card>
            <CardHeader>
              <CardTitle>Billing History</CardTitle>
              <CardDescription>Your payment history and invoices</CardDescription>
            </CardHeader>
            <CardContent>
              {subscription.payments.length > 0 ? (
                <ScrollableTable>
                  <table className="w-full text-sm min-w-[900px]">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-3 px-4 font-medium">Date</th>
                        <th className="text-left py-3 px-4 font-medium">Transaction ID</th>
                        <th className="text-left py-3 px-4 font-medium">Amount</th>
                        <th className="text-left py-3 px-4 font-medium">Period</th>
                        <th className="text-left py-3 px-4 font-medium">Status</th>
                        <th className="text-left py-3 px-4 font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {subscription.payments.map((payment) => {
                        // Extract payment details
                        const paymentDetails = payment.paymentDetails as any || {};
                        const transactionId = payment.paymentId || paymentDetails?.transactionId || 'N/A';
                        const receiptId = paymentDetails?.receiptId || '';
                        const cardInfo = paymentDetails?.cardNetwork && paymentDetails?.cardLastFour 
                          ? `${paymentDetails.cardNetwork} •••• ${paymentDetails.cardLastFour}` 
                          : '';
                        
                        return (
                          <tr key={payment.id} className="border-b hover:bg-gray-50">
                            <td className="py-3 px-4">{formatDateTime(payment.createdAt)}</td>
                            <td className="py-3 px-4">
                              <div className="font-mono text-xs">
                                {transactionId.length > 12 ? transactionId.substring(0, 12) + '...' : transactionId}
                              </div>
                              {cardInfo && (
                                <div className="text-xs text-gray-500 mt-1">{cardInfo}</div>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <div>{formatCurrency(payment.amount)}</div>
                              {receiptId && (
                                <div className="text-xs text-gray-500 mt-1">Receipt: {receiptId.substring(0, 8)}...</div>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <div className="space-y-1">
                                <div className="text-xs text-gray-500">Start: {formatDate((payment.startDate || null) as any)}</div>
                                <div className="text-xs text-gray-500">End: {formatDate((payment.endDate || null) as any)}</div>
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <Badge
                                className={
                                  payment.status === "completed"
                                    ? "bg-green-600"
                                    : payment.status === "initiated"
                                    ? "bg-amber-600"
                                    : "bg-red-600"
                                }
                              >
                                {payment.status}
                              </Badge>
                            </td>
                            <td className="py-3 px-4">
                              {payment.status === "completed" && (
                                <Button 
                                  variant="ghost" 
                                  size="sm"
                                  onClick={() => handleDownloadInvoice(payment.id)}
                                >
                                  <Download className="h-4 w-4 mr-1" />
                                  Invoice
                                </Button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </ScrollableTable>
              ) : (
                <div className="text-center py-8">
                  <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-500">No billing history available</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        
        {/* Usage Tab */}
        <TabsContent value="usage">
          <Card>
            <CardHeader>
              <CardTitle>Usage Statistics</CardTitle>
              <CardDescription>Monitor your usage against plan limits</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {/* Projects Usage */}
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Projects</span>
                    <span>
                      {subscription.usage.projects.limit ? 
                        `${subscription.usage.projects.used}/${subscription.usage.projects.limit} Projects` : 
                        `${subscription.usage.projects.used} Projects (Unlimited)`}
                    </span>
                  </div>
                  {subscription.usage.projects.percentage !== null && (
                    <Progress value={subscription.usage.projects.percentage} className="h-2" />
                  )}
                </div>
                
                {/* Storage Usage */}
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Storage</span>
                    <span>
                      {subscription.usage.storage.limit ? 
                        `${subscription.usage.storage.used}/${subscription.usage.storage.limit} ${subscription.usage.storage.unit}` : 
                        `${subscription.usage.storage.used} ${subscription.usage.storage.unit} (Unlimited)`}
                    </span>
                  </div>
                  {subscription.usage.storage.percentage !== null && (
                    <Progress value={subscription.usage.storage.percentage} className="h-2" />
                  )}
                </div>
                
                {/* Users Usage */}
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Users</span>
                    <span>
                      {subscription.usage.users.limit ? 
                        `${subscription.usage.users.used}/${subscription.usage.users.limit} Users` : 
                        `${subscription.usage.users.used} Users (Unlimited)`}
                    </span>
                  </div>
                  {subscription.usage.users.percentage !== null && (
                    <Progress value={subscription.usage.users.percentage} className="h-2" />
                  )}
                </div>

                {/* Feature Usage Summary */}
                <div className="mt-6 pt-6 border-t">
                  <h3 className="font-medium mb-4">Feature Access</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${subscription.features.advancedCalculator ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                      <span className="text-sm">Advanced Calculator</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${subscription.features.workerTracking ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                      <span className="text-sm">Associate Tracking</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${subscription.features.customIntegrations ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                      <span className="text-sm">Custom Integrations</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${subscription.features.whiteLabel ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                      <span className="text-sm">White Labeling</span>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        {/* Settings Tab */}
        <TabsContent value="settings">
          <Card>
            <CardHeader>
              <CardTitle>Subscription Settings</CardTitle>
              <CardDescription>Manage your subscription preferences</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Billing Cycle */}
              <div className="space-y-2">
                <h3 className="font-medium">Billing Cycle</h3>
                <div className="flex items-center gap-4">
                  <Button 
                    variant={subscription.billingCycle === "Monthly" ? "default" : "outline"}
                    className="flex-1"
                    onClick={() => handleChangeBillingCycle("Monthly")}
                    disabled={isLoading || subscription.billingCycle === "Monthly"}
                  >
                    Monthly
                  </Button>
                  <Button 
                    variant={subscription.billingCycle === "Annual" ? "default" : "outline"}
                    className="flex-1"
                    onClick={() => handleChangeBillingCycle("Annual")}
                    disabled={isLoading || subscription.billingCycle === "Annual"}
                  >
                    Annual (Save 16%)
                  </Button>
                </div>
                <p className="text-xs text-gray-500">
                  Changes to billing cycle will take effect on your next renewal date.
                </p>
              </div>
              
              <Separator />
              
              {/* Auto-Renewal */}
              <div className="space-y-2">
                <h3 className="font-medium">Auto-Renewal</h3>
                <p className="text-sm text-gray-600">
                  Your subscription is {subscription.autoRenew ? "set to" : "not set to"} automatically renew 
                  {subscription.autoRenew ? ` on ${formatDate(latestPayment?.endDate || null as any)}` : ""}.
                </p>
                <Button 
                  variant="outline"
                  onClick={handleToggleAutoRenew}
                  disabled={isLoading}
                >
                  {subscription.autoRenew ? "Turn Off" : "Turn On"} Auto-Renewal
                </Button>
              </div>
              
              <Separator />
              
              {/* Cancel Subscription */}
              <div className="space-y-2">
                <h3 className="font-medium">Cancel Subscription</h3>
                <p className="text-sm text-gray-600">
                  You can cancel your subscription at any time. Your plan will remain active until the end of your current billing period.
                </p>
                {showCancelConfirm ? (
                  <div className="border border-red-200 rounded-md p-4 bg-red-50">
                    <div className="flex items-start gap-3 mb-3">
                      <AlertTriangle className="h-5 w-5 text-red-600 mt-0.5" />
                      <div>
                        <p className="font-medium text-red-700">Are you sure you want to cancel?</p>
                        <p className="text-sm text-red-600">
                          Your subscription will remain active until {formatDate(latestPayment?.endDate || null as any)}.
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-3">
                      <Button 
                        variant="destructive" 
                        size="sm"
                        onClick={handleCancelSubscription}
                      >
                        Yes, Cancel Subscription
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => setShowCancelConfirm(false)}
                      >
                        No, Keep Subscription
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button 
                    variant="outline" 
                    className="text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
                    onClick={() => setShowCancelConfirm(true)}
                  >
                    Cancel Subscription
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}