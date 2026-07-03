"use client"

import { useEffect, useState } from "react"
import { CalendarDays, Users, Thermometer, MessageSquare } from "lucide-react"
import { useDashboard } from "@/hooks/use-dashboard"
import { DashboardHeader } from "@/components/dashboard/dashboard-header"
import { StatsCard } from "@/components/dashboard/stats-card"
import { ProjectsList } from "@/components/dashboard/projects-list"
import { LowStockAlerts } from "@/components/dashboard/low-stock-alerts"
import { QuickActions } from "@/components/dashboard/quick-actions"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AlertCircle } from "lucide-react"
import { useRouter } from "next/navigation"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { CURRENCIES } from "@/lib/constants/preferences"
import { useAuth } from "@/contexts/AuthContext"
import { getWelcomeMessage } from "@/lib/utils/welcome-message"

export default function DashboardPage() {
  const router = useRouter()
  const { formatCurrencyShort } = useFormatting()
  const { user } = useAuth()

  // Build a situation-aware greeting once per dashboard mount.
  // Tracks the previous visit timestamp in localStorage so the message can
  // adapt to long absences without a server round-trip.
  const [welcome, setWelcome] = useState<string>(
    "Welcome back! Here's what's happening with your HVAC projects."
  )
  useEffect(() => {
    if (typeof window === "undefined") return
    const key = user?.id ? `dashboard:lastVisit:${user.id}` : "dashboard:lastVisit"
    const lastLoginISO = window.localStorage.getItem(key)
    setWelcome(
      getWelcomeMessage({
        firstName: user?.firstName,
        lastLoginISO,
      })
    )
    window.localStorage.setItem(key, new Date().toISOString())
  }, [user?.id, user?.firstName])

  const {
    loading,
    error,
    refreshing,
    refreshData,
    getStats,
    getRecentProjects,
    getLowStockItems
  } = useDashboard()

  const stats = getStats()
  const recentProjects = getRecentProjects()
  const lowStockItems = getLowStockItems()



  // Calculate trend values
  const getTrendValue = (current: number, previous: number, isCurrency = false) => {
    if (previous === 0) return current > 0 ? "+100%" : "0%"
    const change = ((current - previous) / previous) * 100
    const sign = change >= 0 ? "+" : ""
    const value = isCurrency ? formatCurrencyShort(Math.abs(change)) : `${Math.abs(change).toFixed(0)}`
    return `${sign}${value} from last month`
  }

  if (error) {
    return (
      <div className="space-y-6">
        <DashboardHeader
          title="Dashboard"
          description={welcome}
          pageKey="dashboard"
        />
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            {error}. Please try refreshing the page or contact support if the problem persists.
          </AlertDescription>
        </Alert>
      </div>
    )
  }


  return (
    <div className="space-y-6">
      <DashboardHeader
        title="Dashboard"
        description={welcome}
        pageKey="dashboard"
      />


      {/* Stats Grid - Responsive */}
      {(() => {
        const isMultiCurrency = (stats?.paymentsReceivedByCurrency?.length || 0) > 1
        return (
          <div className={`grid gap-4 grid-cols-1 sm:grid-cols-2 ${isMultiCurrency ? 'md:grid-cols-2 lg:grid-cols-4' : 'md:grid-cols-3 lg:grid-cols-5'}`}>
            <StatsCard
              variant="hero"
              title="Active Projects"
              value={stats?.activeProjects || 0}
              description={`${stats?.projectsStartingThisWeek || 0} active projects`}
              icon={CalendarDays}
              trend={stats ? getTrendValue(stats.activeProjects, stats.totalProjects - stats.activeProjects) : undefined}
              loading={loading}
            />
            <StatsCard
              variant="glass"
              accentColor="amber"
              title="Total Enquiries"
              value={stats?.totalEnquiries || 0}
              description={`${stats?.newEnquiries || 0} new, ${stats?.convertedEnquiries || 0} converted`}
              icon={MessageSquare}
              trend={stats ? `${stats.urgentEnquiries} urgent` : undefined}
              loading={loading}
              onClick={() => router.push('/enquiries')}
            />
            <StatsCard
              variant="glass"
              accentColor="indigo"
              title="Associates Online"
              value={stats?.workersOnline || 0}
              description={`Out of ${stats?.totalWorkers || 0} total workers`}
              icon={Users}
              trend="Real-time tracking"
              loading={loading}
            />
            <StatsCard
              variant="glass"
              accentColor="emerald"
              title="Heat Loads Calculated"
              value={stats?.heatLoadsCalculated || 0}
              description={`${stats?.heatLoadsThisMonth || 0} of them`}
              icon={Thermometer}
              trend={stats ? getTrendValue(stats.heatLoadsThisMonth, stats.heatLoadsCalculated - stats.heatLoadsThisMonth) : undefined}
              loading={loading}
            />
            {!isMultiCurrency && (
              <StatsCard
                title="Payments Received"
                value={stats?.paymentsReceived ? formatCurrencyShort(stats.paymentsReceived) : formatCurrencyShort(0)}
                description="Overall"
                trend={undefined}
                loading={loading}
              />
            )}
          </div>
        )
      })()}

      {/* Multi-currency breakdown row */}
      {!loading && (stats?.paymentsReceivedByCurrency?.length || 0) > 1 && (
        <div className="w-full bg-slate-50 dark:bg-secondary rounded-xl border border-slate-100 dark:border-border px-5 py-4">
          <p className="text-[9.5px] font-bold text-slate-400 uppercase tracking-[0.07em] mb-3">Payments Received</p>
          <div className="flex flex-wrap gap-2">
            {stats!.paymentsReceivedByCurrency!.map(({ currency, amount }) => {
              const curr = CURRENCIES.find(c => c.value === currency)
              const symbol = curr?.symbol || currency
              const locale = currency === 'INR' ? 'en-IN' : 'en-US'
              const formatted = Number(amount).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
              return (
                <div key={currency} className="bg-white dark:bg-card border border-slate-200 dark:border-border rounded-lg px-3 py-1.5 flex items-center gap-2 shadow-sm">
                  <span className="text-[9px] font-bold text-slate-400 bg-slate-100 dark:bg-muted rounded px-1.5 py-0.5">{currency}</span>
                  <span className="text-[13px] font-bold text-slate-900 dark:text-foreground">{symbol}{formatted}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="space-y-6">
        {/* Main Content Grid - Responsive */}
        <div className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-5 min-h-96">
          {/* Recent Projects - Takes 3 columns on large screens, full width on smaller screens */}
          <div className="md:col-span-2 lg:col-span-3">
            <ProjectsList
              projects={recentProjects}
              loading={loading}
              onRefresh={refreshData}
              refreshing={refreshing}
              title="Recent Projects"
              description="Your latest HVAC projects and their status"
              showViewAll={true}
              maxItems={10}
            />
          </div>

          {/* Low Stock Alerts - Takes 2 columns on large screens, full width on smaller screens */}
          <div className="md:col-span-2 lg:col-span-2">
            <LowStockAlerts
              items={lowStockItems}
              loading={loading}
              onRefresh={refreshData}
              refreshing={refreshing}
              title="Low Stock Alerts"
              description="Items running low in inventory"
              showViewAll={true}
              maxItems={8}
            />
          </div>
        </div>

        {/* Quick Actions - Full width, responsive columns */}
        <div className="w-full">
          <QuickActions
            title="Quick Actions"
            description="Common tasks to get you started"
            columns={4}
            showCreateButton={false}
          />
        </div>
      </div>


    </div>
  )
}
