"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

import { Plus, Edit, Trash2, Star } from "lucide-react"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { format } from "date-fns"
import { useFormatting } from "@/lib/hooks/use-formatting"

interface SubscriptionPlan {
  id: string
  name: string
  displayName: string
  description: string | null
  features: string[]
  limitations: string[] | null
  monthlyPrice: number
  yearlyPrice: number
  yearlyDiscount: number
  currency: string
  isActive: boolean
  isPopular: boolean
  sortOrder: number
  maxUsers: number | null
  maxProjects: number | null
  storageLimit: string | null
  supportLevel: string
  customFeatures: any
  createdAt: string
  updatedAt: string
}

const emptyPlan: Partial<SubscriptionPlan> = {
  name: "",
  displayName: "",
  description: "",
  features: [],
  limitations: [],
  monthlyPrice: 0,
  yearlyPrice: 0,
  yearlyDiscount: 0,
  currency: "INR",
  isActive: true,
  isPopular: false,
  sortOrder: 0,
  maxUsers: null,
  maxProjects: null,
  storageLimit: "",
  supportLevel: "email",
  customFeatures: null
}

export default function PlansManagementPage() {
  const { formatDate } = useFormatting()
  const [plans, setPlans] = useState<SubscriptionPlan[]>([])
  const [loading, setLoading]         = useState(true)
  const [deletePlanId, setDeletePlanId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editingPlan, setEditingPlan] = useState<Partial<SubscriptionPlan> | null>(null)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    fetchPlans()
  }, [])

  const fetchPlans = async () => {
    try {
      setLoading(true)
      const response = await fetch("/api/admin/plans")
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to fetch plans")
      }

      setPlans(data.plans || [])
    } catch (error) {
      console.error("Error fetching plans:", error)
      setError(error instanceof Error ? error.message : "Failed to fetch plans")
    } finally {
      setLoading(false)
    }
  }

  const handleCreatePlan = () => {
    setEditingPlan({ ...emptyPlan })
    setIsDialogOpen(true)
  }

  const handleEditPlan = (plan: SubscriptionPlan) => {
    setEditingPlan(plan)
    setIsDialogOpen(true)
  }

  const handleSavePlan = async () => {
    if (!editingPlan) return

    try {
      setIsSubmitting(true)
      const url = editingPlan.id ? `/api/admin/plans/${editingPlan.id}` : "/api/admin/plans"

      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(editingPlan)
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to save plan")
      }

      setIsDialogOpen(false)
      setEditingPlan(null)
      fetchPlans()
    } catch (error) {
      console.error("Error saving plan:", error)
      setError(error instanceof Error ? error.message : "Failed to save plan")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDeletePlan = async (planId: string) => {
    setDeletePlanId(null)
    try {
      const response = await fetch(`/api/admin/plans/${planId}`, {
        method: "DELETE"
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to delete plan")
      }

      fetchPlans()
    } catch (error) {
      console.error("Error deleting plan:", error)
      setError(error instanceof Error ? error.message : "Failed to delete plan")
    }
  }

  const updateEditingPlan = (field: string, value: any) => {
    if (!editingPlan) return
    setEditingPlan({ ...editingPlan, [field]: value })
  }

  const addFeature = () => {
    if (!editingPlan) return
    const features = [...(editingPlan.features || []), ""]
    updateEditingPlan("features", features)
  }

  const updateFeature = (index: number, value: string) => {
    if (!editingPlan) return
    const features = [...(editingPlan.features || [])]
    features[index] = value
    updateEditingPlan("features", features)
  }

  const removeFeature = (index: number) => {
    if (!editingPlan) return
    const features = editingPlan.features?.filter((_, i) => i !== index) || []
    updateEditingPlan("features", features)
  }

  const addLimitation = () => {
    if (!editingPlan) return
    const limitations = [...(editingPlan.limitations || []), ""]
    updateEditingPlan("limitations", limitations)
  }

  const updateLimitation = (index: number, value: string) => {
    if (!editingPlan) return
    const limitations = [...(editingPlan.limitations || [])]
    limitations[index] = value
    updateEditingPlan("limitations", limitations)
  }

  const removeLimitation = (index: number) => {
    if (!editingPlan) return
    const limitations = editingPlan.limitations?.filter((_, i) => i !== index) || []
    updateEditingPlan("limitations", limitations)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading plans...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-7xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Plans Management</span>
              <Button onClick={handleCreatePlan}>
                <Plus className="h-4 w-4" />
                Create Plan
              </Button>
            </CardTitle>
            <CardDescription>
              Manage subscription plans and pricing
            </CardDescription>
          </CardHeader>
          
          <CardContent>
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-md p-4 mb-6">
                <p className="text-red-800">{error}</p>
              </div>
            )}

            {/* Plans Table */}
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Plan</TableHead>
                    <TableHead>Pricing</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Users/Projects</TableHead>
                    <TableHead>Support</TableHead>
                    <TableHead>Order</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {plans.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8 text-gray-500">
                        No plans found. Create your first plan to get started.
                      </TableCell>
                    </TableRow>
                  ) : (
                    plans.map((plan) => (
                      <TableRow key={plan.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div>
                              <div className="font-medium">{plan.displayName}</div>
                              <div className="text-sm text-gray-500">{plan.name}</div>
                            </div>
                            {plan.isPopular && <Star className="h-4 w-4 text-yellow-500" />}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div>
                            <div className="font-medium">
                              {plan.currency} {plan.monthlyPrice}/month
                            </div>
                            <div className="text-sm text-gray-500">
                              {plan.currency} {plan.yearlyPrice}/year ({plan.yearlyDiscount}% off)
                            </div>
                            {plan.monthlyPrice > 0 && (plan.currency || 'INR').toUpperCase() === 'INR' && (
                              <div className="text-xs text-gray-400 mt-0.5">+ 18% GST at checkout</div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={plan.isActive ? "default" : "secondary"}>
                            {plan.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">
                            <div>Users: {plan.maxUsers || "Unlimited"}</div>
                            <div>Projects: {plan.maxProjects || "Unlimited"}</div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {plan.supportLevel.charAt(0).toUpperCase() + plan.supportLevel.slice(1)}
                          </Badge>
                        </TableCell>
                        <TableCell>{plan.sortOrder}</TableCell>
                        <TableCell>
                          {formatDate(new Date(plan.createdAt))}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEditPlan(plan)}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDeletePlanId(plan.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* Plan Edit Dialog */}
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingPlan?.id ? "Edit Plan" : "Create New Plan"}
              </DialogTitle>
              <DialogDescription>
                Configure the subscription plan details and pricing.
              </DialogDescription>
            </DialogHeader>

            {editingPlan && (
              <div className="grid grid-cols-2 gap-6">
                {/* Basic Information */}
                <div className="space-y-4">
                  <h3 className="text-lg font-medium">Basic Information</h3>
                  
                  <div>
                    <Label htmlFor="name">Plan Name (Internal)</Label>
                    <Input
                      id="name"
                      value={editingPlan.name || ""}
                      onChange={(e) => updateEditingPlan("name", e.target.value)}
                      placeholder="e.g., professional"
                    />
                  </div>

                  <div>
                    <Label htmlFor="displayName">Display Name</Label>
                    <Input
                      id="displayName"
                      value={editingPlan.displayName || ""}
                      onChange={(e) => updateEditingPlan("displayName", e.target.value)}
                      placeholder="e.g., Professional"
                    />
                  </div>

                  <div>
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      value={editingPlan.description || ""}
                      onChange={(e) => updateEditingPlan("description", e.target.value)}
                      placeholder="Plan description..."
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="monthlyPrice">Monthly Price</Label>
                      <Input
                        id="monthlyPrice"
                        type="number"
                        value={editingPlan.monthlyPrice || 0}
                        onChange={(e) => updateEditingPlan("monthlyPrice", parseFloat(e.target.value) || 0)}
                      />
                    </div>
                    <div>
                      <Label htmlFor="yearlyPrice">Yearly Price</Label>
                      <Input
                        id="yearlyPrice"
                        type="number"
                        value={editingPlan.yearlyPrice || 0}
                        onChange={(e) => updateEditingPlan("yearlyPrice", parseFloat(e.target.value) || 0)}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="yearlyDiscount">Yearly Discount (%)</Label>
                      <Input
                        id="yearlyDiscount"
                        type="number"
                        value={editingPlan.yearlyDiscount || 0}
                        onChange={(e) => updateEditingPlan("yearlyDiscount", parseInt(e.target.value) || 0)}
                      />
                    </div>
                    <div>
                      <Label htmlFor="sortOrder">Sort Order</Label>
                      <Input
                        id="sortOrder"
                        type="number"
                        value={editingPlan.sortOrder || 0}
                        onChange={(e) => updateEditingPlan("sortOrder", parseInt(e.target.value) || 0)}
                      />
                    </div>
                  </div>

                  <div className="flex items-center space-x-4">
                    <div className="flex items-center space-x-2">
                      <Switch
                        checked={editingPlan.isActive || false}
                        onCheckedChange={(checked) => updateEditingPlan("isActive", checked)}
                      />
                      <Label>Active</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Switch
                        checked={editingPlan.isPopular || false}
                        onCheckedChange={(checked) => updateEditingPlan("isPopular", checked)}
                      />
                      <Label>Popular</Label>
                    </div>
                  </div>
                </div>

                {/* Features and Limitations */}
                <div className="space-y-4">
                  <h3 className="text-lg font-medium">Features & Limits</h3>
                  
                  <div>
                    <Label>Features</Label>
                    {editingPlan.features?.map((feature, index) => (
                      <div key={index} className="flex gap-2 mt-2">
                        <Input
                          value={feature}
                          onChange={(e) => updateFeature(index, e.target.value)}
                          placeholder="Feature description"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => removeFeature(index)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={addFeature}
                      className="mt-2"
                    >
                      <Plus className="h-4 w-4" />
                      Add Feature
                    </Button>
                  </div>

                  <div>
                    <Label>Limitations</Label>
                    {editingPlan.limitations?.map((limitation, index) => (
                      <div key={index} className="flex gap-2 mt-2">
                        <Input
                          value={limitation}
                          onChange={(e) => updateLimitation(index, e.target.value)}
                          placeholder="Limitation description"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => removeLimitation(index)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={addLimitation}
                      className="mt-2"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Add Limitation
                    </Button>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="maxUsers">Max Users</Label>
                      <Input
                        id="maxUsers"
                        type="number"
                        value={editingPlan.maxUsers || ""}
                        onChange={(e) => updateEditingPlan("maxUsers", e.target.value ? parseInt(e.target.value) : null)}
                        placeholder="Unlimited"
                      />
                    </div>
                    <div>
                      <Label htmlFor="maxProjects">Max Projects</Label>
                      <Input
                        id="maxProjects"
                        type="number"
                        value={editingPlan.maxProjects || ""}
                        onChange={(e) => updateEditingPlan("maxProjects", e.target.value ? parseInt(e.target.value) : null)}
                        placeholder="Unlimited"
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="storageLimit">Storage Limit</Label>
                    <Input
                      id="storageLimit"
                      value={editingPlan.storageLimit || ""}
                      onChange={(e) => updateEditingPlan("storageLimit", e.target.value)}
                      placeholder="e.g., 10 GB, Unlimited"
                    />
                  </div>

                  <div>
                    <Label htmlFor="supportLevel">Support Level</Label>
                    <select 
                      value={editingPlan.supportLevel || "email"} 
                      onChange={(e) => updateEditingPlan("supportLevel", e.target.value)}
                      className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <option value="email">Email Support</option>
                      <option value="priority">Priority Support</option>
                      <option value="dedicated">Dedicated Support</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 mt-6">
              <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleSavePlan} disabled={isSubmitting}>
                {isSubmitting ? "Saving..." : "Save Plan"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <ConfirmDialog
        open={!!deletePlanId}
        title="Delete Plan"
        message="Are you sure you want to delete this plan? This action cannot be undone."
        confirmLabel="Delete"
        onConfirm={() => { if (deletePlanId) handleDeletePlan(deletePlanId) }}
        onCancel={() => setDeletePlanId(null)}
      />
    </div>
  )
}
