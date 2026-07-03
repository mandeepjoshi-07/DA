"use client"

import { useState, useEffect } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

import { Badge } from "@/components/ui/badge"
import { X, Loader2, Building2, User, Mail } from "lucide-react"
import { toast } from "sonner"
import { supportService, type CreateTicketData } from "@/lib/services/support.service"
import api from "@/lib/axios"

const newTicketSchema = z.object({
  title: z.string().min(5, "Title must be at least 5 characters").max(200, "Title must be less than 200 characters"),
  description: z.string().min(20, "Description must be at least 20 characters").max(2000, "Description must be less than 2000 characters"),
  status: z.enum(["open", "in_progress", "resolved", "closed"]).default("open"),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  category: z.enum(["technical", "billing", "feature_request", "bug_report", "general"]).default("general"),
  companyId: z.string().min(1, "Company is required"),
  userId: z.string().min(1, "User is required"),
  assignedTo: z.string().optional(),
})

type NewTicketFormData = z.infer<typeof newTicketSchema>

interface Company {
  id: string
  name: string
  phone?: string
  address?: string
  website?: string
  logoUrl?: string
  onboardingCompleted: boolean
}

interface User {
  id: string
  firstName: string
  lastName: string
  email: string
  companyId: string
}

interface NewTicketFormProps {
  onClose: () => void
  onTicketCreated: () => void
}

export function NewTicketForm({ onClose, onTicketCreated }: NewTicketFormProps) {
  const [companies, setCompanies] = useState<Company[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [filteredUsers, setFilteredUsers] = useState<User[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const form = useForm<NewTicketFormData>({
    resolver: zodResolver(newTicketSchema as any),
    defaultValues: {
      title: "",
      description: "",
      status: "open",
      priority: "medium",
      category: "general",
      companyId: undefined as unknown as string,
      userId: undefined as unknown as string,
      assignedTo: undefined,
    },
  })

  const selectedCompanyId = form.watch("companyId")

  // Load companies and users on component mount
  useEffect(() => {
    loadCompanies()
    loadUsers()
  }, [])

  // Filter users when company changes
  useEffect(() => {
    if (selectedCompanyId) {
      const companyUsers = users.filter((user:any) => user.tenantId == selectedCompanyId)
      setFilteredUsers(companyUsers)
      // Reset user selection when company changes
      form.setValue("userId", undefined as unknown as string)
      form.setValue("assignedTo", undefined)
    } else {
      setFilteredUsers([])
    }
  }, [selectedCompanyId, users, form])

  const loadCompanies = async () => {
    try {
      const response = await api.get("/api/super-admin/tenants")
      if (response.status === 200) {
        const data = response.data
        setCompanies(data)
      }
    } catch (error) {
      console.error("Error loading companies:", error)
      toast.error("Failed to load companies")
    }
  }

  const loadUsers = async () => {
    try {
      const response = await api.get("/api/super-admin/users")
      if (response.status === 200) {
        const data = response.data
        setUsers(data)
      }
    } catch (error) {
      console.error("Error loading users:", error)
      toast.error("Failed to load users")
    }
  }

  const onSubmit = async (data: NewTicketFormData) => {
    try {
      setIsSubmitting(true)
      const response = await supportService.createTicket(data)
      
      if (response.success) {
        toast.success("Support ticket created successfully")
        onTicketCreated()
        onClose()
      } else {
        toast.error(response.error || "Failed to create ticket")
      }
    } catch (error) {
      console.error("Error creating ticket:", error)
      toast.error("Failed to create ticket")
    } finally {
      setIsSubmitting(false)
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "urgent":
        return "bg-red-100 text-red-800"
      case "high":
        return "bg-orange-100 text-orange-800"
      case "medium":
        return "bg-yellow-100 text-yellow-800"
      case "low":
        return "bg-green-100 text-green-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case "technical":
        return "🔧"
      case "billing":
        return "💳"
      case "feature_request":
        return "⭐"
      case "bug_report":
        return "🐛"
      case "general":
        return "❓"
      default:
        return "❓"
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    )
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <div>
            <CardTitle>Create New Support Ticket</CardTitle>
            <CardDescription>Fill in the details to create a new support ticket</CardDescription>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>
        
        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* Company Selection */}
            <div className="space-y-2">
              <Label htmlFor="companyId">Company <span className="text-red-500">*</span></Label>
              <select 
                value={form.watch("companyId")} 
                onChange={(e) => form.setValue("companyId", e.target.value)}
                className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="" disabled>Select a company</option>
                {companies.map((company:any) => (
                    <option key={company.id} value={company.id}>
                      {company.companyName}
                    </option>
                  ))}
              </select>
              {form.formState.errors.companyId && (
                <p className="text-sm text-red-600">{form.formState.errors.companyId.message}</p>
              )}
            </div>

            {/* User Selection */}
            <div className="space-y-2">
              <Label htmlFor="userId">User <span className="text-red-500">*</span></Label>
              <select 
                value={form.watch("userId")} 
                onChange={(e) => form.setValue("userId", e.target.value)}
                disabled={!selectedCompanyId}
                className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="" disabled>Select a user</option>
                {filteredUsers.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.firstName} {user.lastName} ({user.email})
                    </option>
                  ))}
              </select>
              {form.formState.errors.userId && (
                <p className="text-sm text-red-600">{form.formState.errors.userId.message}</p>
              )}
            </div>

            {/* Title */}
            <div className="space-y-2">
              <Label htmlFor="title">Title <span className="text-red-500">*</span></Label>
              <Input
                id="title"
                placeholder="Brief description of the issue"
                {...form.register("title")}
              />
              {form.formState.errors.title && (
                <p className="text-sm text-red-600">{form.formState.errors.title.message}</p>
              )}
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="description">Description <span className="text-red-500">*</span></Label>
              <Textarea
                id="description"
                placeholder="Detailed description of the issue, steps to reproduce, etc."
                rows={4}
                {...form.register("description")}
              />
              {form.formState.errors.description && (
                <p className="text-sm text-red-600">{form.formState.errors.description.message}</p>
              )}
            </div>

            {/* Category and Priority Row */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="category">Category</Label>
                <select 
                  value={form.watch("category")} 
                  onChange={(e) => form.setValue("category", e.target.value as any)}
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="general">❓ General</option>
                  <option value="technical">🔧 Technical</option>
                  <option value="billing">💳 Billing</option>
                  <option value="feature_request">⭐ Feature Request</option>
                  <option value="bug_report">🐛 Bug Report</option>
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="priority">Priority</Label>
                <select 
                  value={form.watch("priority")} 
                  onChange={(e) => form.setValue("priority", e.target.value as any)}
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
            </div>

            {/* Status and Assignment Row */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="status">Status</Label>
                <select 
                  value={form.watch("status")} 
                  onChange={(e) => form.setValue("status", e.target.value as any)}
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="open">Open</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="assignedTo">Assign To (Optional)</Label>
                <select 
                  value={form.watch("assignedTo") || "-"} 
                  onChange={(e) => form.setValue("assignedTo", e.target.value === "-" ? undefined : e.target.value)}
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="-">Unassigned</option>
                  {filteredUsers.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.firstName} {user.lastName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Preview */}
            <div className="space-y-2">
              <Label>Ticket Preview</Label>
              <div className="p-4 border rounded-lg bg-muted/50">
                <div className="flex items-center gap-2 mb-2">
                  <Badge variant="outline" className="font-mono">
                    TICK-XXX
                  </Badge>
                  <Badge className={getPriorityColor(form.watch("priority"))}>
                    {form.watch("priority")}
                  </Badge>
                  <Badge variant="outline">
                    {form.watch("status")?.replace("_", " ")}
                  </Badge>
                  <span className="text-2xl">{getCategoryIcon(form.watch("category"))}</span>
                  <span className="text-sm text-muted-foreground">
                    {form.watch("category")?.replace("_", " ")}
                  </span>
                </div>
                <h4 className="font-medium">{form.watch("title") || "Ticket title will appear here"}</h4>
                <p className="text-sm text-muted-foreground mt-1">
                  {form.watch("description") || "Description will appear here"}
                </p>
              </div>
            </div>

            {/* Form Actions */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t">
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Creating...
                  </>
                ) : (
                  "Create Ticket"
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
