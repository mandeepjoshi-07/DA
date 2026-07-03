"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import api from "@/lib/axios"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import {
  Building2,
  Users,
  DollarSign,
  TrendingUp,
  TrendingDown,
  Activity,
  BarChart3,
  Settings,
  Plus,
  MessageSquare,
} from "lucide-react"

export default function SuperAdminDashboard() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [stats, setStats] = useState<any | null>(null)
  const [planDistribution, setPlanDistribution] = useState<any[]>([])
  const [recentTenants, setRecentTenants] = useState<any[]>([])
  const [systemHealth, setSystemHealth] = useState<any[]>([])

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        setLoading(true)
        setError(null)
        const res = await api.get("/api/super-admin/dashboard")
        const data = res.data?.data
        if (res.data?.success && data) {
          // Build UI stats from payload
          const uiStats = [
            {
              title: "Total Tenants",
              value: String(data.stats.totalTenants ?? 0),
              change: "+0%",
              changeType: "neutral",
              icon: Building2,
              description: "Active organizations",
            },
            {
              title: "Total Users",
              value: String(data.stats.totalUsers ?? 0),
              change: "+0%",
              changeType: "neutral",
              icon: Users,
              description: "Registered users",
            },
            {
              title: "Total Leads",
              value: String(data.stats.totalLeads ?? 0),
              change: "+0%",
              changeType: "neutral",
              icon: MessageSquare,
              description: "Free calculator leads",
            },
            {
              title: "Monthly Revenue",
              value: `$${Math.round((data.stats.mrr || 0) / 12).toLocaleString()}`,
              change: "+0%",
              changeType: "neutral",
              icon: DollarSign,
              description: "Recurring revenue",
            },
            {
              title: "System Uptime",
              value: `${data.stats.uptime ?? 99.9}%`,
              change: "0%",
              changeType: "neutral",
              icon: Activity,
              description: "Last 30 days",
            },
          ]

          setStats(uiStats)
          setPlanDistribution(data.planDistribution || [])
          setRecentTenants(data.recentTenants || [])
          setSystemHealth(data.systemHealth || [])
        } 
      } catch (err) {
        console.error(err)
        setError("Failed to load dashboard")
      } finally {
        setLoading(false)
      }
    }

    fetchDashboard()
  }, [])

  const getStatusColor = (status: string) => {
    switch (status) {
      case "good":
        return "text-green-600"
      case "warning":
        return "text-orange-600"
      case "critical":
        return "text-red-600"
      default:
        return "text-gray-600"
    }
  }

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case "Active":
        return "default"
      case "Trial":
        return "secondary"
      case "Suspended":
        return "destructive"
      default:
        return "outline"
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <div>
          <h1 className="text-3xl font-bold">Super Admin Dashboard</h1>
          <p className="text-muted-foreground">Monitor and manage your Duct Architect SaaS platform</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => router.push("/super-admin/settings") }>
            <Settings className="mr-2 h-4 w-4" />
            Platform Settings
          </Button>
          <Button onClick={() => router.push("/super-admin/tenants") }>
            <Plus className="mr-2 h-4 w-4" />
            Add Tenant
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {loading && (
          <>
            {[1,2,3,4].map((i) => (
              <Card key={i}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">&nbsp;</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-7 bg-gray-200 rounded w-24" />
                  <div className="mt-2 h-3 bg-gray-100 rounded w-32" />
                </CardContent>
              </Card>
            ))}
          </>
        )}
        {!loading && stats?.map((stat: any) => (
          <Card key={stat.title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
              <stat.icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{stat.description}</span>
                {stat.changeType !== "neutral" && (
                  <div
                    className={`flex items-center ${
                      stat.changeType === "positive" ? "text-green-600" : "text-red-600"
                    }`}
                  >
                    {stat.changeType === "positive" ? (
                      <TrendingUp className="h-3 w-3 mr-1" />
                    ) : (
                      <TrendingDown className="h-3 w-3 mr-1" />
                    )}
                    {stat.change}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Recent Tenants */}
        <Card className="col-span-2">
          <CardHeader>
            <CardTitle>Recent Tenants</CardTitle>
            <CardDescription>Latest companies that joined your platform</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {loading && (
                <div className="space-y-2">
                  {[1,2,3].map((i) => (
                    <div key={i} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="space-y-2 w-full">
                        <div className="h-4 bg-gray-200 rounded w-1/3" />
                        <div className="h-3 bg-gray-100 rounded w-2/3" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {!loading && recentTenants.map((tenant: any) => (
                <div key={tenant.id} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-medium">{tenant.companyName}</h4>
                      <Badge variant={getStatusBadgeVariant(tenant.status)}>{tenant.status}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {tenant.plan} Plan • {tenant.users} users • Joined{" "}
                      {new Date(tenant.joinDate).toLocaleDateString()}
                    </p>
                    <p className="text-sm font-medium text-green-600">${tenant.revenue}/month</p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => router.push("/super-admin/tenants")}
                  >
                    Manage
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Plan Distribution */}
        <Card>
          <CardHeader>
            <CardTitle>Plan Distribution</CardTitle>
            <CardDescription>Breakdown of subscription plans</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {loading && (
                <div className="space-y-2">
                  {[1,2,3].map((i) => (
                    <div key={i} className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <div className="h-4 bg-gray-200 rounded w-24" />
                        <div className="h-4 bg-gray-100 rounded w-16" />
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2" />
                    </div>
                  ))}
                </div>
              )}
              {!loading && planDistribution.map((plan: any) => (
                <div key={plan.plan} className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium">{plan.plan}</span>
                    <span className="text-muted-foreground">
                      {plan.count} ({plan.percentage}%)
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div className={`${plan.color} h-2 rounded-full`} style={{ width: `${plan.percentage}%` }}></div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* System Health */}
      <Card>
        <CardHeader>
          <CardTitle>System Health</CardTitle>
          <CardDescription>Real-time platform performance metrics</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {systemHealth.map((metric) => (
              <div key={metric.name} className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span>{metric.name}</span>
                  <span className={getStatusColor(metric.status)}>
                    {metric.value}
                    {metric.unit}
                  </span>
                </div>
                <Progress value={(metric.value / metric.max) * 100} className="h-2" />
                <div className="text-xs text-muted-foreground">
                  Target: {metric.max}
                  {metric.unit}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Revenue Chart Placeholder */}
      <Card>
        <CardHeader>
          <CardTitle>Revenue Trends</CardTitle>
          <CardDescription>Monthly recurring revenue and growth patterns</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-64 bg-gray-50 rounded-lg flex items-center justify-center border-2 border-dashed border-gray-200">
            <div className="text-center">
              <BarChart3 className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-600 mb-2">Revenue Analytics</h3>
              <p className="text-sm text-gray-500">Interactive revenue charts and analytics will be displayed here</p>
              <Button variant="outline" className="mt-4 bg-transparent">
                View Full Analytics
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Platform Management</CardTitle>
          <CardDescription>Quick actions for platform administration</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Button
              variant="outline"
              className="h-20 flex flex-col gap-2 bg-transparent"
              onClick={() => router.push("/super-admin/tenants")}
            >
              <Building2 className="h-6 w-6" />
              <span className="text-sm">Manage Tenants</span>
            </Button>
            <Button
              variant="outline"
              className="h-20 flex flex-col gap-2 bg-transparent"
              onClick={() => router.push("/super-admin/pricing")}
            >
              <DollarSign className="h-6 w-6" />
              <span className="text-sm">Pricing Plans</span>
            </Button>
            <Button
              variant="outline"
              className="h-20 flex flex-col gap-2 bg-transparent"
              onClick={() => router.push("/super-admin/settings")}
            >
              <Settings className="h-6 w-6" />
              <span className="text-sm">System Settings</span>
            </Button>
            <Button
              variant="outline"
              className="h-20 flex flex-col gap-2 bg-transparent"
              onClick={() => router.push("/super-admin/users")}
            >
              <Users className="h-6 w-6" />
              <span className="text-sm">User Management</span>
            </Button>
            <Button
              variant="outline"
              className="h-20 flex flex-col gap-2 bg-transparent"
              onClick={() => router.push("/super-admin/contacts")}
            >
              <MessageSquare className="h-6 w-6" />
              <span className="text-sm">Contact Forms</span>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
