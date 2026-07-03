"use client"

import { useEffect, useState } from "react"
import api from "@/lib/axios"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"

import { toast } from "sonner"
import {
  Search,
  Filter,
  MoreHorizontal,
  Eye,
  Edit,
  CreditCard,
  DollarSign,
  TrendingUp,
  Users,
  Calendar,
} from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export default function SubscriptionsPage() {
  const [searchTerm, setSearchTerm] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [subscriptions, setSubscriptions] = useState<any[]>([])
  const [revenueData, setRevenueData] = useState<any[]>([])
  const [planMetrics, setPlanMetrics] = useState<any[]>([])
  const [selected, setSelected] = useState<any | null>(null)
  const [viewOpen, setViewOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [billingOpen, setBillingOpen] = useState(false)
  const [details, setDetails] = useState<any | null>(null)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [billing, setBilling] = useState<any[]>([])
  const [billingLoading, setBillingLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editForm, setEditForm] = useState<{ plan: string; billingCycle: string; status: string }>(
    { plan: "", billingCycle: "", status: "" }
  )

  const fetchSubscriptions = async () => {
    try {
      setLoading(true)
      setError(null)
      const res = await api.get(`/api/super-admin/subscriptions?search=${encodeURIComponent(searchTerm)}`)
      const data = res.data?.data
      if (res.data?.success && data) {
        setSubscriptions(data.subscriptions || [])
        setRevenueData(data.revenueData || [])
        setPlanMetrics(data.planMetrics || [])
      } else {
        setError(res.data?.message || "Failed to load subscriptions")
      }
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || "Failed to load subscriptions")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchSubscriptions()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const openView = async (sub: any) => {
    setSelected(sub)
    setDetails(null)
    setViewOpen(true)
    try {
      setDetailsLoading(true)
      const res = await api.get(`/api/super-admin/subscriptions/${sub.tenantId}`)
      if (res.data?.success) setDetails(res.data.data)
      else toast.error(res.data?.message || "Failed to load details")
    } catch (e: any) {
      toast.error(e?.response?.data?.message || e?.message || "Failed to load details")
    } finally {
      setDetailsLoading(false)
    }
  }

  const openEdit = (sub: any) => {
    setSelected(sub)
    setEditForm({ plan: sub.plan, billingCycle: sub.billingCycle, status: sub.status })
    setEditOpen(true)
  }

  const saveEdit = async () => {
    if (!selected) return
    try {
      setSaving(true)
      const res = await api.post(`/api/super-admin/subscriptions/${selected.tenantId}`, {
        action: 'update',
        ...editForm
      })
      if (res.data?.success) {
        toast.success("Subscription updated successfully")
        setEditOpen(false)
        fetchSubscriptions()
      } else {
        toast.error(res.data?.message || "Failed to update")
      }
    } catch (e: any) {
      toast.error(e?.response?.data?.message || e?.message || "Failed to update")
    } finally {
      setSaving(false)
    }
  }

  const openBilling = async (sub: any) => {
    setSelected(sub)
    setBilling([])
    setBillingOpen(true)
    try {
      setBillingLoading(true)
      const res = await api.get(`/api/super-admin/subscriptions/${sub.tenantId}/billing`)
      if (res.data?.success) setBilling(res.data.data || [])
      else toast.error(res.data?.message || "Failed to load billing")
    } catch (e: any) {
      toast.error(e?.response?.data?.message || e?.message || "Failed to load billing")
    } finally {
      setBillingLoading(false)
    }
  }



  const getStatusColor = (status: string) => {
    switch (status) {
      case "Active":
        return "default"
      case "Past Due":
        return "destructive"
      case "Cancelled":
        return "secondary"
      default:
        return "outline"
    }
  }

  const getPlanColor = (plan: string) => {
    switch (plan) {
      case "Enterprise":
        return "bg-purple-100 text-purple-800"
      case "Professional":
        return "bg-blue-100 text-blue-800"
      case "Starter":
        return "bg-gray-100 text-gray-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  const filteredSubscriptions = subscriptions.filter(
    (sub) =>
      sub.tenant.toLowerCase().includes(searchTerm.toLowerCase()) ||
      sub.plan.toLowerCase().includes(searchTerm.toLowerCase()) ||
      sub.tenantId.toLowerCase().includes(searchTerm.toLowerCase()),
  )

  const totalRevenue = subscriptions.reduce((sum, sub) => sum + sub.totalPaid, 0)
  const monthlyRevenue = subscriptions.filter((s) => s.status === "Active").reduce((sum, sub) => sum + sub.amount, 0)
  const activeSubscriptions = subscriptions.filter((s) => s.status === "Active").length
  const pastDueSubscriptions = subscriptions.filter((s) => s.status === "Past Due").length

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Subscription Management</h1>
          <p className="text-muted-foreground">Monitor and manage all subscription plans and billing.</p>
        </div>
      </div>

      {/* Revenue Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <DollarSign className="h-4 w-4" />
              Monthly Revenue
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">${monthlyRevenue.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">Recurring monthly</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              Total Revenue
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${totalRevenue.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">All time</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Users className="h-4 w-4" />
              Active Subscriptions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{activeSubscriptions}</div>
            <p className="text-xs text-muted-foreground">Currently paying</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Past Due
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{pastDueSubscriptions}</div>
            <p className="text-xs text-muted-foreground">Needs attention</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="subscriptions" className="space-y-4">
        <TabsList>
          <TabsTrigger value="subscriptions">All Subscriptions</TabsTrigger>
          <TabsTrigger value="revenue">Revenue Analytics</TabsTrigger>
          <TabsTrigger value="plans">Plan Performance</TabsTrigger>
        </TabsList>

        <TabsContent value="subscriptions" className="space-y-4">
          {/* Search and Filters */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex gap-4 items-center">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search subscriptions..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <Button variant="outline" onClick={fetchSubscriptions}>
                  <Filter className="mr-2 h-4 w-4" />
                  Filter
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Subscriptions Table */}
          <Card>
            <CardHeader>
              <CardTitle>All Subscriptions</CardTitle>
              <CardDescription>Complete list of subscription plans and billing information.</CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-2">
                  {[1,2,3,4,5].map((i) => (
                    <div key={i} className="h-10 bg-gray-100 rounded animate-pulse" />
                  ))}
                </div>
              ) : filteredSubscriptions.length === 0 ? (
                <div className="text-sm text-muted-foreground p-6 text-center">No subscriptions found.</div>
              ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tenant</TableHead>
                    <TableHead>Plan</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Billing Cycle</TableHead>
                    <TableHead>Next Billing</TableHead>
                    <TableHead>Total Paid</TableHead>
                    <TableHead className="w-[50px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSubscriptions.map((subscription) => (
                    <TableRow key={subscription.tenantId}>
                      <TableCell>
                        <div>
                          <div className="font-medium">{subscription.tenant}</div>
                          <div className="text-sm text-muted-foreground">{subscription.tenantId}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={getPlanColor(subscription.plan)}>{subscription.plan}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={getStatusColor(subscription.status)}>{subscription.status}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">
                          {subscription.amount === 0 ? "Free" : `₹${subscription.amount}/mo`}
                        </div>
                      </TableCell>
                      <TableCell>{subscription.billingCycle}</TableCell>
                      <TableCell>
                        <div className="text-sm">
                          {subscription.nextBilling === "-"
                            ? "-"
                            : new Date(subscription.nextBilling).toLocaleDateString()}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">${subscription.totalPaid.toLocaleString()}</div>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openView(subscription)}>
                              <Eye className="mr-2 h-4 w-4" />
                              View Details
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => openEdit(subscription)}>
                              <Edit className="mr-2 h-4 w-4" />
                              Edit Subscription
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => openBilling(subscription)}>
                              <CreditCard className="mr-2 h-4 w-4" />
                              Billing History
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="revenue" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Revenue Trends</CardTitle>
              <CardDescription>Monthly revenue and subscription growth over time.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {revenueData.map((data, index) => {
                  const prev = index > 0 ? revenueData[index - 1] : null
                  const prevRevenue = prev?.revenue || 0
                  const revenuePct = prevRevenue > 0 ? Math.round(((data.revenue - prevRevenue) / prevRevenue) * 100) : null
                  const prevSubs = prev?.subscriptions || 0
                  const subsPct = prevSubs > 0 ? Math.round(((data.subscriptions - prevSubs) / prevSubs) * 100) : null
                  return (
                  <div key={data.month} className="flex items-center justify-between p-4 border rounded-lg">
                    <div>
                      <div className="font-medium">{data.month}</div>
                      <div className="text-sm text-muted-foreground">
                        {data.subscriptions} subscriptions
                        {subsPct !== null && (
                          <span className="ml-2">({subsPct >= 0 ? "+" : ""}{subsPct}%)</span>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-green-600">${data.revenue.toLocaleString()}</div>
                      {revenuePct !== null && (
                        <div className="text-xs text-muted-foreground">{revenuePct >= 0 ? "+" : ""}{revenuePct}%</div>
                      )}
                    </div>
                  </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="plans" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Plan Performance</CardTitle>
              <CardDescription>Subscription distribution and revenue by plan type.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-3">
                {planMetrics.map((plan) => (
                  <Card key={plan.plan}>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-lg">{plan.plan}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Subscribers</span>
                          <span className="font-medium">{plan.count}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Monthly Revenue</span>
                          <span className="font-medium text-green-600">
                            {plan.revenue === 0 ? "Free" : `$${plan.revenue.toLocaleString()}`}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Market Share</span>
                          <span className="font-medium">{plan.percentage}%</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div className="bg-blue-600 h-2 rounded-full" style={{ width: `${plan.percentage}%` }}></div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      {/* View Details Dialog */}
      <Dialog open={viewOpen} onOpenChange={setViewOpen}>
        <DialogContent className="sm:max-w-[700px]">
          <DialogHeader>
            <DialogTitle>Subscription Details</DialogTitle>
            <DialogDescription>Tenant and billing overview</DialogDescription>
          </DialogHeader>
          {detailsLoading ? (
            <div className="space-y-2">
              {[1,2,3,4].map((i)=> (<div key={i} className="h-6 bg-gray-100 rounded animate-pulse" />))}
            </div>
          ) : !details ? (
            <div className="text-sm text-muted-foreground">No details available.</div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Tenant</Label>
                  <div className="font-medium">{details.tenant}</div>
                </div>
                <div>
                  <Label>Email</Label>
                  <div className="text-sm">{details.email}</div>
                </div>
                <div>
                  <Label>Plan</Label>
                  <div className="text-sm">{details.plan}</div>
                </div>
                <div>
                  <Label>Billing Cycle</Label>
                  <div className="text-sm">{details.billingCycle}</div>
                </div>
                <div>
                  <Label>Status</Label>
                  <div className="text-sm">{details.status}</div>
                </div>
                <div>
                  <Label>Users / Projects</Label>
                  <div className="text-sm">{details.users} / {details.projects}</div>
                </div>
                <div>
                  <Label>Start Date</Label>
                  <div className="text-sm">{new Date(details.startDate).toLocaleDateString()}</div>
                </div>
                <div>
                  <Label>Total Paid</Label>
                  <div className="text-sm font-medium">${details.totalPaid.toLocaleString()}</div>
                </div>
              </div>
              <div>
                <Label>Recent Invoices</Label>
                <div className="mt-2 space-y-2">
                  {details.recentInvoices.length === 0 ? (
                    <div className="text-sm text-muted-foreground">No invoices.</div>
                  ) : (
                    details.recentInvoices.map((inv: any) => (
                      <div key={inv.id} className="grid grid-cols-4 text-sm border rounded p-2">
                        <div>#{inv.invoiceNumber}</div>
                        <div>{inv.status}</div>
                        <div>{new Date(inv.issueDate).toLocaleDateString()}</div>
                        <div className="text-right">${Number(inv.total).toLocaleString()}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Subscription Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Edit Subscription</DialogTitle>
            <DialogDescription>Update plan, billing, or status</DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <Label>Plan</Label>
                  <select 
                    value={editForm.plan} 
                    onChange={(e) => setEditForm((f) => ({ ...f, plan: e.target.value }))}
                    className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="" disabled>Select plan</option>
                    <option value="Starter">Starter</option>
                    <option value="Professional">Professional</option>
                    <option value="Enterprise">Enterprise</option>
                  </select>
                </div>
                <div>
                  <Label>Billing Cycle</Label>
                  <select 
                    value={editForm.billingCycle} 
                    onChange={(e) => setEditForm((f) => ({ ...f, billingCycle: e.target.value }))}
                    className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="" disabled>Select cycle</option>
                    <option value="Monthly">Monthly</option>
                    <option value="Annual">Annual</option>
                  </select>
                </div>
                <div>
                  <Label>Status</Label>
                  <select 
                    value={editForm.status} 
                    onChange={(e) => setEditForm((f) => ({ ...f, status: e.target.value }))}
                    className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="" disabled>Select status</option>
                    <option value="Active">Active</option>
                    <option value="Trial">Trial</option>
                    <option value="Suspended">Suspended</option>
                    <option value="Pending">Pending</option>
                  </select>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={saveEdit} disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Billing History Dialog */}
      <Dialog open={billingOpen} onOpenChange={setBillingOpen}>
        <DialogContent className="sm:max-w-[700px]">
          <DialogHeader>
            <DialogTitle>Billing History</DialogTitle>
            <DialogDescription>Recent invoices and payments</DialogDescription>
          </DialogHeader>
          {billingLoading ? (
            <div className="space-y-2">
              {[1,2,3,4].map((i)=> (<div key={i} className="h-6 bg-gray-100 rounded animate-pulse" />))}
            </div>
          ) : billing.length === 0 ? (
            <div className="text-sm text-muted-foreground">No billing records found.</div>
          ) : (
            <div className="space-y-2">
              {billing.map((inv: any) => (
                <div key={inv.id} className="grid grid-cols-6 text-sm border rounded p-2">
                  <div>#{inv.invoiceNumber}</div>
                  <div>{inv.status}</div>
                  <div>{new Date(inv.issueDate).toLocaleDateString()}</div>
                  <div>{new Date(inv.dueDate).toLocaleDateString()}</div>
                  <div>{inv.paymentMethod || "-"}</div>
                  <div className="text-right">${Number(inv.total).toLocaleString()}</div>
                </div>
              ))}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setBillingOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
