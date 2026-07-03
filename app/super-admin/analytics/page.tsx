"use client"

import { useEffect, useState } from "react"
import api from "@/lib/axios"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
import {
  Line,
  LineChart,
  Bar,
  BarChart,
  ComposedChart,
  Pie,
  PieChart,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Legend,
  ReferenceLine,
} from "recharts"
import {
  TrendingUp,
  TrendingDown,
  Users,
  Building2,
  DollarSign,
  Download,
  RefreshCw,
  AlertTriangle,
} from "lucide-react"

// Dynamic state
const initialRevenueData: any[] = []
const initialSubscriptionData: any[] = []
const initialFeatureUsageData: any[] = []
const initialUserActivityData: any[] = []
const initialTopTenants: any[] = []

export default function SuperAdminAnalytics() {
  const [timeRange, setTimeRange] = useState("12m")
  const [refreshing, setRefreshing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [revenueData, setRevenueData] = useState<any[]>(initialRevenueData)
  const [subscriptionData, setSubscriptionData] = useState<any[]>(initialSubscriptionData)
  const [featureUsageData, setFeatureUsageData] = useState<any[]>(initialFeatureUsageData)
  const [userActivityData, setUserActivityData] = useState<any[]>(initialUserActivityData)
  const [topTenants, setTopTenants] = useState<any[]>(initialTopTenants)
  const [mrrMovementsData, setMrrMovementsData] = useState<any[]>([])
  const [planRevenueData, setPlanRevenueData] = useState<any[]>([])
  const [trialConversionData, setTrialConversionData] = useState<any[]>([])
  const [totals, setTotals] = useState({
    totalRevenue: 0, totalTenants: 0, avgChurn: 0, totalUsers: 0,
    mrr: 0, arr: 0, mrrGrowth: 0, arpu: 0,
    newMRR: 0, expansionMRR: 0, contractionMRR: 0, churnedMRR: 0, netNewMRR: 0,
    nrr: 100, grr: 100,
    dau: 0, mau: 0,
    activeTrials: 0, trialsStarted: 0, trialsConverted: 0, conversionRate: 0,
  })

  const fetchAnalytics = async (range: string) => {
    try {
      setLoading(true)
      setError(null)
      const res = await api.get(`/api/super-admin/analytics?range=${encodeURIComponent(range)}`)
      const data = res.data?.data
      if (res.data?.success && data) {
        setRevenueData(data.revenueData || [])
        setSubscriptionData(data.subscriptionData || [])
        setFeatureUsageData(data.featureUsageData || [])
        setUserActivityData(data.userActivityData || [])
        setTopTenants(data.topTenants || [])
        setMrrMovementsData(data.mrrMovementsData || [])
        setPlanRevenueData(data.planRevenueData || [])
        setTrialConversionData(data.trialConversionData || [])
        if (data.totals) setTotals(data.totals)
      } else {
        setError("Failed to load analytics")
      }
    } catch (e) {
      console.error(e)
      setError("Failed to load analytics")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAnalytics(timeRange)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeRange])

  const handleRefresh = () => {
    setRefreshing(true)
    setTimeout(() => setRefreshing(false), 2000)
  }

  const { totalRevenue, totalTenants, avgChurn, totalUsers, mrr, arr, mrrGrowth, arpu,
    newMRR, expansionMRR, contractionMRR, churnedMRR, netNewMRR, nrr, grr,
    dau, mau,
    activeTrials, trialsStarted, trialsConverted, conversionRate } = totals

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Platform Analytics</h1>
          <p className="text-muted-foreground">Comprehensive insights into platform performance and usage</p>
        </div>
        <div className="flex items-center gap-2">
          <select value={timeRange} onChange={(e) => setTimeRange(e.target.value)}  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50">
<option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="3m">Last 3 months</option>
              <option value="12m">Last 12 months</option>
</select>
          <Button variant="outline" size="sm" onClick={handleRefresh} disabled={refreshing}>
            <RefreshCw className={`h-4 w-4 mr-2 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button variant="outline" size="sm">
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">₹{totalRevenue.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">Cumulative for selected range</p>
          </CardContent>
        </Card>

        <Card className="border-blue-200 bg-blue-50/30 dark:bg-blue-950/20">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-blue-700 dark:text-blue-400">MRR</CardTitle>
            <TrendingUp className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">₹{mrr.toLocaleString()}</div>
            {mrrGrowth !== 0 ? (
              <div className={`flex items-center text-xs ${mrrGrowth >= 0 ? "text-green-600" : "text-red-600"}`}>
                {mrrGrowth >= 0 ? <TrendingUp className="h-3 w-3 mr-1" /> : <TrendingDown className="h-3 w-3 mr-1" />}
                {mrrGrowth >= 0 ? "+" : ""}{mrrGrowth}% vs prev month
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">Monthly Recurring Revenue</p>
            )}
          </CardContent>
        </Card>

        <Card className="border-purple-200 bg-purple-50/30 dark:bg-purple-950/20">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-purple-700 dark:text-purple-400">ARR</CardTitle>
            <TrendingUp className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">₹{arr.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">MRR × 12 annualized run rate</p>
          </CardContent>
        </Card>

        <Card className="border-teal-200 bg-teal-50/30 dark:bg-teal-950/20">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-teal-700 dark:text-teal-400">ARPU</CardTitle>
            <Users className="h-4 w-4 text-teal-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">₹{arpu.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">MRR ÷ total users</p>
          </CardContent>
        </Card>

        <Card className="border-indigo-200 bg-indigo-50/30 dark:bg-indigo-950/20">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-indigo-700 dark:text-indigo-400">DAU</CardTitle>
            <Users className="h-4 w-4 text-indigo-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{dau.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">Daily active users (today)</p>
          </CardContent>
        </Card>

        <Card className="border-violet-200 bg-violet-50/30 dark:bg-violet-950/20">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-violet-700 dark:text-violet-400">MAU</CardTitle>
            <Users className="h-4 w-4 text-violet-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{mau.toLocaleString()}</div>
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <span>Monthly active users (30d)</span>
              {mau > 0 && dau > 0 && (
                <span className="ml-1 text-violet-600 font-medium">
                  · {((dau / mau) * 100).toFixed(0)}% DAU/MAU
                </span>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Tenants</CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalTenants}</div>
            <p className="text-xs text-muted-foreground">Total companies on platform</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Users</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalUsers.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">Across all tenants</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Churn Rate</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{avgChurn.toFixed(1)}%</div>
            <p className="text-xs text-muted-foreground">Avg suspensions per period</p>
          </CardContent>
        </Card>
      </div>

      {/* Analytics Tabs */}
      <Tabs defaultValue="revenue" className="space-y-4">
        <TabsList>
          <TabsTrigger value="revenue">Revenue & Growth</TabsTrigger>
          <TabsTrigger value="mrr">MRR Breakdown</TabsTrigger>
          <TabsTrigger value="subscriptions">Subscriptions</TabsTrigger>
          <TabsTrigger value="conversions">Conversions</TabsTrigger>
          <TabsTrigger value="features">Feature Usage</TabsTrigger>
          <TabsTrigger value="users">User Activity</TabsTrigger>
          <TabsTrigger value="tenants">Top Tenants</TabsTrigger>
        </TabsList>

        {/* Revenue & Growth Tab */}
        <TabsContent value="revenue" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Revenue & MRR Trend</CardTitle>
                <CardDescription>Platform invoice revenue vs subscription MRR over time</CardDescription>
              </CardHeader>
              <CardContent>
                <ChartContainer
                  config={{
                    revenue: {
                      label: "Revenue",
                      color: "hsl(var(--chart-1))",
                    },
                    mrr: {
                      label: "MRR",
                      color: "#7c3aed",
                    },
                  }}
                  className="h-[300px]"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={revenueData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="month" />
                      <YAxis />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="revenue"
                        stroke="var(--color-revenue)"
                        strokeWidth={2}
                        dot={{ fill: "var(--color-revenue)" }}
                      />
                      <Line
                        type="monotone"
                        dataKey="mrr"
                        stroke="#7c3aed"
                        strokeWidth={2}
                        strokeDasharray="5 5"
                        dot={{ fill: "#7c3aed" }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </ChartContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Tenant Growth & Churn</CardTitle>
                <CardDescription>New tenants vs churn rate</CardDescription>
              </CardHeader>
              <CardContent>
                <ChartContainer
                  config={{
                    tenants: {
                      label: "New Tenants",
                      color: "hsl(var(--chart-2))",
                    },
                    churn: {
                      label: "Churn",
                      color: "hsl(var(--chart-3))",
                    },
                  }}
                  className="h-[300px]"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={revenueData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="month" />
                      <YAxis />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Bar dataKey="tenants" fill="var(--color-tenants)" />
                      <Bar dataKey="churn" fill="var(--color-churn)" />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* MRR Breakdown Tab */}
        <TabsContent value="mrr" className="space-y-4">
          {/* Current period movement cards */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
            <Card className="border-green-200 bg-green-50/30 dark:bg-green-950/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-green-700 dark:text-green-400">New MRR</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-xl font-bold text-green-700 dark:text-green-400">
                  ₹{newMRR.toLocaleString()}
                </div>
                <p className="text-xs text-muted-foreground mt-1">Brand-new customers</p>
              </CardContent>
            </Card>

            <Card className="border-blue-200 bg-blue-50/30 dark:bg-blue-950/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-blue-700 dark:text-blue-400">Expansion MRR</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-xl font-bold text-blue-700 dark:text-blue-400">
                  ₹{expansionMRR.toLocaleString()}
                </div>
                <p className="text-xs text-muted-foreground mt-1">Upgrades / add-ons</p>
              </CardContent>
            </Card>

            <Card className="border-orange-200 bg-orange-50/30 dark:bg-orange-950/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-orange-700 dark:text-orange-400">Contraction MRR</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-xl font-bold text-orange-700 dark:text-orange-400">
                  −₹{contractionMRR.toLocaleString()}
                </div>
                <p className="text-xs text-muted-foreground mt-1">Downgrades</p>
              </CardContent>
            </Card>

            <Card className="border-red-200 bg-red-50/30 dark:bg-red-950/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-red-700 dark:text-red-400">Churned MRR</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-xl font-bold text-red-700 dark:text-red-400">
                  −₹{churnedMRR.toLocaleString()}
                </div>
                <p className="text-xs text-muted-foreground mt-1">Cancellations</p>
              </CardContent>
            </Card>

            <Card className={`border-2 ${netNewMRR >= 0 ? "border-purple-300 bg-purple-50/30 dark:bg-purple-950/20" : "border-red-300 bg-red-50/30 dark:bg-red-950/20"}`}>
              <CardHeader className="pb-2">
                <CardTitle className={`text-xs font-medium ${netNewMRR >= 0 ? "text-purple-700 dark:text-purple-400" : "text-red-700 dark:text-red-400"}`}>
                  Net New MRR
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className={`text-xl font-bold ${netNewMRR >= 0 ? "text-purple-700 dark:text-purple-400" : "text-red-700 dark:text-red-400"}`}>
                  {netNewMRR >= 0 ? "+" : "−"}₹{Math.abs(netNewMRR).toLocaleString()}
                </div>
                <p className="text-xs text-muted-foreground mt-1">New + Exp − Con − Churn</p>
              </CardContent>
            </Card>
          </div>

          {/* Formula explainer */}
          <Card>
            <CardContent className="pt-4">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="flex items-center gap-1 px-2 py-1 bg-green-100 dark:bg-green-900/30 rounded text-green-700 dark:text-green-400 font-medium">
                  + New ₹{newMRR.toLocaleString()}
                </span>
                <span className="text-muted-foreground">+</span>
                <span className="flex items-center gap-1 px-2 py-1 bg-blue-100 dark:bg-blue-900/30 rounded text-blue-700 dark:text-blue-400 font-medium">
                  + Expansion ₹{expansionMRR.toLocaleString()}
                </span>
                <span className="text-muted-foreground">−</span>
                <span className="flex items-center gap-1 px-2 py-1 bg-orange-100 dark:bg-orange-900/30 rounded text-orange-700 dark:text-orange-400 font-medium">
                  Contraction ₹{contractionMRR.toLocaleString()}
                </span>
                <span className="text-muted-foreground">−</span>
                <span className="flex items-center gap-1 px-2 py-1 bg-red-100 dark:bg-red-900/30 rounded text-red-700 dark:text-red-400 font-medium">
                  Churned ₹{churnedMRR.toLocaleString()}
                </span>
                <span className="text-muted-foreground">=</span>
                <span className={`flex items-center gap-1 px-2 py-1 rounded font-bold ${netNewMRR >= 0 ? "bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400" : "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400"}`}>
                  Net New MRR {netNewMRR >= 0 ? "+" : "−"}₹{Math.abs(netNewMRR).toLocaleString()}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* NRR / GRR */}
          <div className="grid gap-4 md:grid-cols-2">
            <Card className={`border-2 ${nrr >= 100 ? "border-green-300 bg-green-50/30 dark:bg-green-950/20" : nrr >= 80 ? "border-yellow-300 bg-yellow-50/30 dark:bg-yellow-950/20" : "border-red-300 bg-red-50/30 dark:bg-red-950/20"}`}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-medium">Net Revenue Retention (NRR)</CardTitle>
                  <Badge variant={nrr >= 100 ? "default" : nrr >= 80 ? "secondary" : "destructive"}>
                    {nrr >= 100 ? "Excellent" : nrr >= 80 ? "Healthy" : "At Risk"}
                  </Badge>
                </div>
                <CardDescription>Retention including expansion — can exceed 100%</CardDescription>
              </CardHeader>
              <CardContent>
                <div className={`text-4xl font-bold ${nrr >= 100 ? "text-green-600 dark:text-green-400" : nrr >= 80 ? "text-yellow-600 dark:text-yellow-400" : "text-red-600 dark:text-red-400"}`}>
                  {nrr}%
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  (Start MRR − Churn − Contraction + Expansion) / Start MRR
                </p>
                <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                  <div className="flex justify-between"><span>≥ 100%</span><span className="text-green-600">World-class (net growth)</span></div>
                  <div className="flex justify-between"><span>80–100%</span><span className="text-yellow-600">Healthy</span></div>
                  <div className="flex justify-between"><span>&lt; 80%</span><span className="text-red-600">Needs attention</span></div>
                </div>
              </CardContent>
            </Card>

            <Card className={`border-2 ${grr >= 90 ? "border-green-300 bg-green-50/30 dark:bg-green-950/20" : grr >= 70 ? "border-yellow-300 bg-yellow-50/30 dark:bg-yellow-950/20" : "border-red-300 bg-red-50/30 dark:bg-red-950/20"}`}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-medium">Gross Revenue Retention (GRR)</CardTitle>
                  <Badge variant={grr >= 90 ? "default" : grr >= 70 ? "secondary" : "destructive"}>
                    {grr >= 90 ? "Excellent" : grr >= 70 ? "Healthy" : "At Risk"}
                  </Badge>
                </div>
                <CardDescription>Retention excluding expansion — max 100%</CardDescription>
              </CardHeader>
              <CardContent>
                <div className={`text-4xl font-bold ${grr >= 90 ? "text-green-600 dark:text-green-400" : grr >= 70 ? "text-yellow-600 dark:text-yellow-400" : "text-red-600 dark:text-red-400"}`}>
                  {grr}%
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  (Start MRR − Churn − Contraction) / Start MRR
                </p>
                <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                  <div className="flex justify-between"><span>≥ 90%</span><span className="text-green-600">Excellent</span></div>
                  <div className="flex justify-between"><span>70–90%</span><span className="text-yellow-600">Healthy</span></div>
                  <div className="flex justify-between"><span>&lt; 70%</span><span className="text-red-600">High churn risk</span></div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* NRR / GRR trend chart */}
          <Card>
            <CardHeader>
              <CardTitle>NRR & GRR Trend</CardTitle>
              <CardDescription>Revenue retention rates over time — NRR above 100% means net growth from existing customers</CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer
                config={{
                  nrr: { label: "NRR %", color: "#22c55e" },
                  grr: { label: "GRR %", color: "#3b82f6" },
                }}
                className="h-[280px]"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={mrrMovementsData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis domain={[0, "auto"]} tickFormatter={(v) => `${v}%`} />
                    <ChartTooltip content={<ChartTooltipContent />} formatter={(v: any) => [`${v}%`]} />
                    <Legend />
                    <ReferenceLine y={100} stroke="#94a3b8" strokeDasharray="4 4" label={{ value: "100%", position: "right", fontSize: 11, fill: "#94a3b8" }} />
                    <Line type="monotone" dataKey="nrr" name="NRR %" stroke="#22c55e" strokeWidth={2} dot={{ r: 3, fill: "#22c55e" }} />
                    <Line type="monotone" dataKey="grr" name="GRR %" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3, fill: "#3b82f6" }} />
                  </LineChart>
                </ResponsiveContainer>
              </ChartContainer>
            </CardContent>
          </Card>

          {/* Historical movements chart */}
          <Card>
            <CardHeader>
              <CardTitle>MRR Movements Over Time</CardTitle>
              <CardDescription>New, Expansion, Contraction, Churned MRR per period</CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer
                config={{
                  newMRR: { label: "New MRR", color: "#22c55e" },
                  expansionMRR: { label: "Expansion", color: "#3b82f6" },
                  contractionMRR: { label: "Contraction", color: "#f97316" },
                  churnedMRR: { label: "Churned", color: "#ef4444" },
                  netNewMRR: { label: "Net New MRR", color: "#a855f7" },
                }}
                className="h-[350px]"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={mrrMovementsData} barGap={2}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Legend />
                    <Bar dataKey="newMRR" name="New MRR" fill="#22c55e" stackId="positive" />
                    <Bar dataKey="expansionMRR" name="Expansion" fill="#3b82f6" stackId="positive" />
                    <Bar dataKey="contractionMRR" name="Contraction" fill="#f97316" stackId="negative" />
                    <Bar dataKey="churnedMRR" name="Churned" fill="#ef4444" stackId="negative" />
                    <Line
                      type="monotone"
                      dataKey="netNewMRR"
                      name="Net New MRR"
                      stroke="#a855f7"
                      strokeWidth={2}
                      dot={{ fill: "#a855f7", r: 3 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </ChartContainer>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Subscriptions Tab */}
        <TabsContent value="subscriptions" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Subscription Distribution</CardTitle>
                <CardDescription>Current subscription plan breakdown</CardDescription>
              </CardHeader>
              <CardContent>
                <ChartContainer
                  config={{
                    starter: {
                      label: "Starter",
                      color: "#8884d8",
                    },
                    professional: {
                      label: "Professional",
                      color: "#82ca9d",
                    },
                    enterprise: {
                      label: "Enterprise",
                      color: "#ffc658",
                    },
                  }}
                  className="h-[300px]"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={subscriptionData}
                        cx="50%"
                        cy="50%"
                        outerRadius={80}
                        dataKey="value"
                        label={({ name, value }) => `${name}: ${value}`}
                      >
                        {subscriptionData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <ChartTooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </ChartContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Revenue by Plan / Tier</CardTitle>
                <CardDescription>Subscription MRR contribution per plan (plan price × active companies)</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {planRevenueData.length > 0 ? (
                  <>
                    {planRevenueData.map((plan) => (
                      <div key={plan.name} className="space-y-1">
                        <div className="flex items-center justify-between text-sm">
                          <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: plan.color }} />
                            <span className="font-medium">{plan.name}</span>
                            <span className="text-muted-foreground">({plan.companies} co.)</span>
                          </div>
                          <div className="text-right">
                            <span className="font-semibold">₹{plan.monthlyRevenue.toLocaleString()}</span>
                            <span className="text-muted-foreground ml-2">{plan.pct}%</span>
                          </div>
                        </div>
                        <div className="w-full bg-muted rounded-full h-2">
                          <div
                            className="h-2 rounded-full transition-all"
                            style={{ width: `${plan.pct}%`, backgroundColor: plan.color }}
                          />
                        </div>
                      </div>
                    ))}
                    <div className="pt-2 border-t flex justify-between text-sm font-medium">
                      <span>Total MRR</span>
                      <span>₹{planRevenueData.reduce((s, p) => s + p.monthlyRevenue, 0).toLocaleString()}</span>
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground py-4 text-center">No subscription plan data available</p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Revenue by plan bar chart */}
          {planRevenueData.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>MRR by Plan — Bar Chart</CardTitle>
                <CardDescription>Monthly recurring revenue breakdown across subscription tiers</CardDescription>
              </CardHeader>
              <CardContent>
                <ChartContainer
                  config={Object.fromEntries(
                    planRevenueData.map((p) => [p.name.toLowerCase(), { label: p.name, color: p.color }])
                  )}
                  className="h-[240px]"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={planRevenueData} layout="vertical" margin={{ left: 24, right: 48 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                      <YAxis type="category" dataKey="name" width={90} />
                      <ChartTooltip
                        content={<ChartTooltipContent />}
                        formatter={(v: any) => [`₹${Number(v).toLocaleString()}`, "MRR"]}
                      />
                      <Bar dataKey="monthlyRevenue" name="MRR" radius={[0, 4, 4, 0]}>
                        {planRevenueData.map((entry, i) => (
                          <Cell key={i} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </ChartContainer>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Trial-to-Paid Conversions Tab */}
        <TabsContent value="conversions" className="space-y-4">
          {/* Summary metric cards */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card className="border-sky-200 bg-sky-50/30 dark:bg-sky-950/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-sky-700 dark:text-sky-400">Active Trials</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-sky-700 dark:text-sky-400">{activeTrials}</div>
                <p className="text-xs text-muted-foreground mt-1">Currently in free trial</p>
              </CardContent>
            </Card>

            <Card className="border-blue-200 bg-blue-50/30 dark:bg-blue-950/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-blue-700 dark:text-blue-400">Trials Started</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-blue-700 dark:text-blue-400">{trialsStarted}</div>
                <p className="text-xs text-muted-foreground mt-1">In selected period</p>
              </CardContent>
            </Card>

            <Card className="border-green-200 bg-green-50/30 dark:bg-green-950/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-green-700 dark:text-green-400">Converted to Paid</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-700 dark:text-green-400">{trialsConverted}</div>
                <p className="text-xs text-muted-foreground mt-1">Trial → paid subscription</p>
              </CardContent>
            </Card>

            <Card className={`border-2 ${conversionRate >= 30 ? "border-purple-300 bg-purple-50/30 dark:bg-purple-950/20" : conversionRate >= 15 ? "border-yellow-300 bg-yellow-50/30 dark:bg-yellow-950/20" : "border-red-300 bg-red-50/30 dark:bg-red-950/20"}`}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className={`text-xs font-medium ${conversionRate >= 30 ? "text-purple-700 dark:text-purple-400" : conversionRate >= 15 ? "text-yellow-700 dark:text-yellow-400" : "text-red-700 dark:text-red-400"}`}>
                    Conversion Rate
                  </CardTitle>
                  <Badge variant={conversionRate >= 30 ? "default" : conversionRate >= 15 ? "secondary" : "destructive"}>
                    {conversionRate >= 30 ? "Strong" : conversionRate >= 15 ? "Average" : "Low"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className={`text-2xl font-bold ${conversionRate >= 30 ? "text-purple-700 dark:text-purple-400" : conversionRate >= 15 ? "text-yellow-700 dark:text-yellow-400" : "text-red-700 dark:text-red-400"}`}>
                  {conversionRate.toFixed(1)}%
                </div>
                <p className="text-xs text-muted-foreground mt-1">Converted ÷ Started × 100</p>
              </CardContent>
            </Card>
          </div>

          {/* Benchmarks */}
          <Card>
            <CardContent className="pt-4">
              <p className="text-xs font-medium text-muted-foreground mb-2">Industry Benchmarks</p>
              <div className="flex flex-wrap gap-4 text-xs">
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-400 inline-block" /> &lt; 15% — Low (industry avg 15–25%)</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-yellow-400 inline-block" /> 15–30% — Average</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-purple-500 inline-block" /> ≥ 30% — Strong (top quartile)</span>
              </div>
            </CardContent>
          </Card>

          {/* Trend chart */}
          <Card>
            <CardHeader>
              <CardTitle>Trial Conversion Trend</CardTitle>
              <CardDescription>Trials started vs converted per period, with conversion rate % overlay</CardDescription>
            </CardHeader>
            <CardContent>
              {trialConversionData.length > 0 ? (
                <ChartContainer
                  config={{
                    started: { label: "Trials Started", color: "#3b82f6" },
                    converted: { label: "Converted", color: "#22c55e" },
                    rate: { label: "Conv. Rate %", color: "#a855f7" },
                  }}
                  className="h-[320px]"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={trialConversionData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="month" />
                      <YAxis yAxisId="left" allowDecimals={false} />
                      <YAxis yAxisId="right" orientation="right" tickFormatter={(v) => `${v}%`} domain={[0, 100]} />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Legend />
                      <Bar yAxisId="left" dataKey="started" name="Trials Started" fill="#3b82f6" radius={[3, 3, 0, 0]} />
                      <Bar yAxisId="left" dataKey="converted" name="Converted" fill="#22c55e" radius={[3, 3, 0, 0]} />
                      <Line
                        yAxisId="right"
                        type="monotone"
                        dataKey="rate"
                        name="Conv. Rate %"
                        stroke="#a855f7"
                        strokeWidth={2}
                        dot={{ fill: "#a855f7", r: 3 }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </ChartContainer>
              ) : (
                <p className="text-sm text-muted-foreground py-8 text-center">No trial conversion data available for this period</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Feature Usage Tab */}
        <TabsContent value="features" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Feature Adoption Rates</CardTitle>
              <CardDescription>Usage statistics for platform features</CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer
                config={{
                  usage: {
                    label: "Usage %",
                    color: "hsl(var(--chart-1))",
                  },
                }}
                className="h-[400px]"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={featureUsageData} layout="horizontal">
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" />
                    <YAxis dataKey="feature" type="category" width={150} />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Bar dataKey="usage" fill="var(--color-usage)" />
                  </BarChart>
                </ResponsiveContainer>
              </ChartContainer>
            </CardContent>
          </Card>
        </TabsContent>

        {/* User Activity Tab */}
        <TabsContent value="users" className="space-y-4">
          {/* DAU / MAU summary */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card className="border-indigo-200 bg-indigo-50/30 dark:bg-indigo-950/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-indigo-700 dark:text-indigo-400">Daily Active Users (DAU)</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-indigo-700 dark:text-indigo-400">{dau.toLocaleString()}</div>
                <p className="text-xs text-muted-foreground mt-1">Unique users active today</p>
              </CardContent>
            </Card>

            <Card className="border-violet-200 bg-violet-50/30 dark:bg-violet-950/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-violet-700 dark:text-violet-400">Monthly Active Users (MAU)</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-violet-700 dark:text-violet-400">{mau.toLocaleString()}</div>
                <p className="text-xs text-muted-foreground mt-1">Unique users active in last 30 days</p>
              </CardContent>
            </Card>

            <Card className={`border-2 ${mau > 0 && (dau / mau) >= 0.2 ? "border-green-300 bg-green-50/30 dark:bg-green-950/20" : mau > 0 && (dau / mau) >= 0.1 ? "border-yellow-300 bg-yellow-50/30 dark:bg-yellow-950/20" : "border-slate-200"}`}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-xs font-medium">DAU / MAU Ratio</CardTitle>
                  {mau > 0 && (
                    <Badge variant={(dau / mau) >= 0.2 ? "default" : (dau / mau) >= 0.1 ? "secondary" : "outline"}>
                      {(dau / mau) >= 0.2 ? "Strong" : (dau / mau) >= 0.1 ? "Average" : "Low"}
                    </Badge>
                  )}
                </div>
                <CardDescription className="text-xs">Engagement stickiness</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">
                  {mau > 0 ? `${((dau / mau) * 100).toFixed(1)}%` : "—"}
                </div>
                <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                  <div className="flex justify-between"><span>≥ 20%</span><span className="text-green-600">Strong (Facebook-level)</span></div>
                  <div className="flex justify-between"><span>10–20%</span><span className="text-yellow-600">Average</span></div>
                  <div className="flex justify-between"><span>&lt; 10%</span><span className="text-red-600">Low engagement</span></div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* 30-day activity chart */}
          <Card>
            <CardHeader>
              <CardTitle>Daily Active Users — Last 30 Days</CardTitle>
              <CardDescription>Active users and new registrations per day</CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer
                config={{
                  active: { label: "Active Users", color: "#6366f1" },
                  new: { label: "New Users", color: "#8b5cf6" },
                }}
                className="h-[320px]"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={userActivityData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} interval={4} />
                    <YAxis allowDecimals={false} />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Legend />
                    <Bar dataKey="active" name="Active Users" fill="#6366f1" radius={[2, 2, 0, 0]} />
                    <Line
                      type="monotone"
                      dataKey="new"
                      name="New Users"
                      stroke="#8b5cf6"
                      strokeWidth={2}
                      dot={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </ChartContainer>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Top Tenants Tab */}
        <TabsContent value="tenants" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Top Performing Tenants</CardTitle>
              <CardDescription>Highest revenue generating tenants</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {topTenants.map((tenant, index) => (
                  <div key={tenant.name} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center justify-center w-8 h-8 bg-primary/10 rounded-full">
                        <span className="text-sm font-medium">#{index + 1}</span>
                      </div>
                      <div>
                        <p className="font-medium">{tenant.name}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant={tenant.plan === "Enterprise" ? "default" : "secondary"}>{tenant.plan}</Badge>
                          <span className="text-sm text-muted-foreground">
                            {tenant.users} users • {tenant.projects} projects
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-medium">${tenant.revenue}/month</p>
                      <p className="text-sm text-muted-foreground">Monthly Revenue</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
