"use client"

import { Building2, Crown, Star, Zap, DollarSign, Users, FolderKanban, AlertTriangle, Clock } from "lucide-react"
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar"
import { useCurrentPlan } from "@/hooks/use-current-plan"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { Skeleton } from "@/components/ui/skeleton"
import { useSubscription } from "@/hooks/use-subscription"
import { isSubscriptionActive, getSubscriptionStatusMessage } from "@/lib/utils/subscription-utils"
import Link from "next/link"

interface Company {
  id: string
  name: string
  email: string
  phone?: string
  address?: string
  website?: string
  logoUrl?: string
  subscriptionPlan: string
  billingCycle: string
  status: string
  onboardingCompleted: boolean
}

interface CompanyDisplayProps {
  company: Company | null
}

const getPlanIcon = (plan: string) => {
  switch (plan.toLowerCase()) {
    case 'starter':
      return Star
    case 'professional':
      return Crown
    case 'enterprise':
      return Zap
    default:
      return Building2
  }
}

const getStatusColor = (status: string, subscription?: any) => {
  // Check if subscription is expired or trial expired
  if (subscription && !isSubscriptionActive(subscription)) {
    return 'text-red-400 bg-red-500/15'
  }

  switch (status.toLowerCase()) {
    case 'active':
      return 'text-emerald-400 bg-emerald-500/15'
    case 'free trial':
      return 'text-blue-400 bg-blue-500/15'
    case 'trial expired':
      return 'text-red-400 bg-red-500/15'
    case 'expired':
      return 'text-red-400 bg-red-500/15'
    case 'suspended':
      return 'text-red-400 bg-red-500/15'
    case 'pending':
      return 'text-yellow-400 bg-yellow-500/15'
    default:
      return 'text-slate-400 bg-slate-500/15'
  }
}

const getStatusDotColor = (status: string, subscription?: any) => {
  if (subscription && !isSubscriptionActive(subscription)) {
    return 'bg-red-400'
  }

  switch (status.toLowerCase()) {
    case 'active':
      return 'bg-emerald-400'
    case 'free trial':
      return 'bg-blue-400'
    case 'trial expired':
    case 'expired':
    case 'suspended':
      return 'bg-red-400'
    case 'pending':
      return 'bg-yellow-400'
    default:
      return 'bg-slate-400'
  }
}

const getStatusIcon = (status: string, subscription?: any) => {
  // Check if subscription is expired or trial expired
  if (subscription && !isSubscriptionActive(subscription)) {
    return AlertTriangle
  }
  
  switch (status.toLowerCase()) {
    case 'free trial':
      return Clock
    case 'trial expired':
      return AlertTriangle
    case 'expired':
      return AlertTriangle
    default:
      return null
  }
}

export function CompanyDisplay({ company }: CompanyDisplayProps) {
  const { plan, billingCycle, status, subscription, loading } = useCurrentPlan()
  const { subscription: subscriptionStatus } = useSubscription()
  const { getCurrencySymbol } = useFormatting()

  if (!company) {
    return (
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton size="lg" className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground">
            <img src="/icon.svg" alt="Duct Architect Logo" className="fav_Logo" />
            <div className="grid flex-1 text-left leading-tight">
              <span className="truncate text-[13px] font-bold text-white">No Company</span>
              <span className="truncate text-[9.5px] font-semibold text-slate-400">Guest Access</span>
            </div>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    )
  }

  const PlanIcon = getPlanIcon(company.subscriptionPlan)

  if (loading) {
    return (
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton size="lg" className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground">
            <img src="/icon.svg" alt="Duct Architect Logo" className="fav_Logo" />
            <div className="grid flex-1 text-left leading-tight space-y-2">
              <span className="truncate text-[13px] font-bold text-white">{company.name}</span>
              <div className="space-y-1">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-3 w-16" />
              </div>
            </div>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    )
  }

  // Use actual subscription amount if available, otherwise fall back to plan pricing
  const currentPrice = subscription?.amount || (
    billingCycle.toLowerCase() === 'monthly'
      ? plan?.monthlyPrice
      : plan?.yearlyPrice
  )

  const currency = getCurrencySymbol()
  const StatusIcon = getStatusIcon(status, subscriptionStatus)
  const isExpired = subscriptionStatus && !isSubscriptionActive(subscriptionStatus)

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <Link href="/billing">
          <SidebarMenuButton size="lg" className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground">
            <img src="/icon.svg" alt="Duct Architect Logo" className="fav_Logo" />
            <div className="grid flex-1 text-left leading-tight">
              <span className="truncate text-[13px] font-bold text-white">{company.name}</span>
              <div className="flex items-center gap-1.5 mt-1">
                <span className="text-[9.5px] font-semibold text-slate-400 truncate">
                  {plan?.displayName || company.subscriptionPlan}
                </span>
                <span className={`flex items-center gap-1 text-[8.5px] font-bold rounded-full px-1.5 py-[3px] leading-none shrink-0 ${getStatusColor(status, subscriptionStatus)}`}>
                  {StatusIcon ? (
                    <StatusIcon className="size-2.5" />
                  ) : (
                    <span className={`w-1.5 h-1.5 rounded-full ${getStatusDotColor(status, subscriptionStatus)}`} />
                  )}
                  {isExpired ? 'Expired' : status}
                </span>
              </div>
              {/* Show trial info or expiry warning */}
              {/* {subscriptionStatus && (
                <div className="text-xs text-muted-foreground mt-1">
                  {getSubscriptionStatusMessage(subscriptionStatus)}
                </div>
              )} */}
            </div>
          </SidebarMenuButton>
        </Link>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
