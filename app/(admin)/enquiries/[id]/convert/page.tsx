"use client"

import React, { useState, useEffect } from "react"
import { useRouter, useParams } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Checkbox } from "@/components/ui/checkbox"
import { ArrowLeft, ArrowRight, Building, User, Mail, Phone, DollarSign, Clock } from "lucide-react"
import { toast } from "sonner"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { DatePicker } from "@/components/ui/date-picker"
import api from "@/lib/axios"

interface Enquiry {
  id: string
  enquiryNumber: string
  clientName: string
  clientEmail: string
  clientPhone?: string
  clientCompany?: string
  clientAddress?: string
  projectType: string
  projectDescription?: string
  budget?: number
  estimatedDuration?: number
  priority: string
  status: string
  source?: string
  notes?: string
  followUpDate?: string
  createdAt: string
  createdBy: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  assignedTo?: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
}

interface User {
  id: string
  firstName: string
  lastName: string
  email: string
  role: string
}

export default function ConvertEnquiryPage() {
  const router = useRouter()
  const params = useParams()
  const enquiryId = params.id as string
  const { formatCurrency } = useFormatting()

  const [enquiry, setEnquiry] = useState<Enquiry | null>(null)
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [isConverting, setIsConverting] = useState(false)
  const [startDate, setStartDate] = useState<Date | undefined>()
  const [endDate, setEndDate] = useState<Date | undefined>()

  const form = useForm<any>({
    defaultValues: {
      enquiryId: enquiryId,
      projectName: "",
      projectDescription: "",
      projectManagerId: "unassigned",
      startDate: undefined,
      endDate: undefined,
      budget: "",
      estimatedDuration: "",
      priority: "medium",
      projectType: "",
      locationAddress: "",
      locationCity: "",
      locationState: "",
      locationZip: "",
      requiresPermit: false,
      hasExistingSystem: false,
      notes: "",
      unitSystem: "Imperial",
    },
  })

  useEffect(() => {
    fetchEnquiry()
    fetchUsers()
  }, [enquiryId])

  const fetchEnquiry = async () => {
    try {
      const response = await api.get(`/api/enquiries/${enquiryId}`)
      if (response.data.success) {
        const enquiryData = response.data.data
        setEnquiry(enquiryData)

        // Pre-populate form with enquiry data
        form.reset({
          enquiryId: enquiryId,
          projectName: `${enquiryData.clientName} - ${enquiryData.projectType} Project`,
          projectDescription: enquiryData.projectDescription || "",
          projectManagerId: enquiryData.assignedTo?.id || "",
          startDate: undefined,
          endDate: undefined,
          budget: enquiryData.budget ? String(enquiryData.budget) : "",
          estimatedDuration: enquiryData.estimatedDuration ? String(enquiryData.estimatedDuration) : "",
          priority: enquiryData.priority,
          projectType: enquiryData.projectType,
          locationAddress: enquiryData.clientAddress || "",
          locationCity: "",
          locationState: "",
          locationZip: "",
          requiresPermit: false,
          hasExistingSystem: false,
          notes: enquiryData.notes || "",
          unitSystem: enquiryData.unitSystem || "Imperial",
        })
      }
    } catch (error) {
      console.error("Error fetching enquiry:", error)
      toast.error("Failed to fetch enquiry details")
      router.push("/enquiries")
    } finally {
      setLoading(false)
    }
  }

  const fetchUsers = async () => {
    try {
      const response = await api.get("/api/users/managers")
      if (response.data.success) {
        setUsers(response.data.data || [])
      }
    } catch (error) {
      console.error("Error fetching users:", error)
    }
  }

  const onSubmit = async (data: any) => {
    try {
      setIsConverting(true)

      // Validate required fields
      if (!data.projectName.trim()) {
        toast.error("Project name is required")
        return
      }

      if (!startDate) {
        toast.error("Start date is required")
        return
      }

      const payload = {
        ...data,
        budget: data.budget && data.budget !== "" ? parseFloat(data.budget) : undefined,
        estimatedDuration: data.estimatedDuration && data.estimatedDuration !== "" ? parseInt(data.estimatedDuration) : undefined,
        startDate: startDate.toISOString(),
        endDate: endDate ? endDate.toISOString() : undefined,
        projectManagerId: data.projectManagerId === "unassigned" ? undefined : data.projectManagerId,
      }

      const response = await api.post(`/api/enquiries/${enquiryId}/convert-to-project`, payload)

      if (response.data.success) {
        toast.success("Enquiry successfully converted to project")
        router.push(`/projects/${response.data.data.project.id}`)
      } else {
        throw new Error(response.data.error || "Failed to convert enquiry")
      }
    } catch (error) {
      console.error("Error converting enquiry:", error)
      toast.error("Failed to convert enquiry to project. Please try again.")
    } finally {
      setIsConverting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p>Loading enquiry details...</p>
        </div>
      </div>
    )
  }

  if (!enquiry) {
    return (
      <div className="text-center py-8">
        <h3 className="text-lg font-semibold">Enquiry not found</h3>
        <p className="text-muted-foreground">The enquiry you're looking for doesn't exist.</p>
        <Button onClick={() => router.push("/enquiries")} className="mt-4">
          Back to Enquiries
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Back Button - Above Heading */}
      <div className="space-y-4">
        <Button variant="outline" size="sm" onClick={() => router.back()}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Enquiries
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Convert Enquiry to Project</h1>
          <p className="text-muted-foreground">Convert enquiry {enquiry.enquiryNumber} to a new project</p>
        </div>
      </div>

      {/* Enquiry Summary */}
      <Card>
        <CardHeader>
          <CardTitle>Enquiry Summary</CardTitle>
          <CardDescription>Review the enquiry details before conversion</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium text-muted-foreground">Enquiry Number</Label>
              <p className="font-medium">{enquiry.enquiryNumber}</p>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-muted-foreground">Client Name</Label>
              <div className="flex items-center space-x-2">
                <User className="h-4 w-4 text-muted-foreground" />
                <p className="font-medium">{enquiry.clientName}</p>
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-muted-foreground">Email</Label>
              <div className="flex items-center space-x-2">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <p className="font-medium">{enquiry.clientEmail}</p>
              </div>
            </div>
            {enquiry.clientPhone && (
              <div className="space-y-2">
                <Label className="text-sm font-medium text-muted-foreground">Phone</Label>
                <div className="flex items-center space-x-2">
                  <Phone className="h-4 w-4 text-muted-foreground" />
                  <p className="font-medium">{enquiry.clientPhone}</p>
                </div>
              </div>
            )}
            {enquiry.clientCompany && (
              <div className="space-y-2">
                <Label className="text-sm font-medium text-muted-foreground">Company</Label>
                <div className="flex items-center space-x-2">
                  <Building className="h-4 w-4 text-muted-foreground" />
                  <p className="font-medium">{enquiry.clientCompany}</p>
                </div>
              </div>
            )}
            <div className="space-y-2">
              <Label className="text-sm font-medium text-muted-foreground">Project Type</Label>
              <p className="font-medium">{enquiry.projectType}</p>
            </div>
            {enquiry.budget && (
              <div className="space-y-2">
                <Label className="text-sm font-medium text-muted-foreground">Budget</Label>
                <div className="flex items-center space-x-2">
                 
                  <p className="font-medium">{formatCurrency(Number(enquiry.budget))}</p>
                </div>
              </div>
            )}
            {enquiry.estimatedDuration && (
              <div className="space-y-2">
                <Label className="text-sm font-medium text-muted-foreground">Duration</Label>
                <div className="flex items-center space-x-2">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <p className="font-medium">{enquiry.estimatedDuration} days</p>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Project Information */}
            <Card>
              <CardHeader>
                <CardTitle>Project Information</CardTitle>
                <CardDescription>Configure the new project details</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="projectName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Project Name <span className="text-red-500">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder="Enter project name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="projectDescription"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Project Description</FormLabel>
                      <FormControl>
                        <Textarea placeholder="Describe the project" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="projectType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Project Type <span className="text-red-500">*</span></FormLabel>
                      <FormControl>
                        <select
                          value={field.value}
                          onChange={(e) => field.onChange(e.target.value)}
                          className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <option value="" disabled>Select project type</option>
                          <option value="installation">New Installation</option>
                          <option value="replacement">System Replacement</option>
                          <option value="repair">Repair & Maintenance</option>
                          <option value="upgrade">System Upgrade</option>
                          <option value="inspection">Inspection & Assessment</option>
                        </select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="budget"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Budget</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            placeholder="Enter budget"
                            value={field.value || ""}
                            onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                              const value = e.target.value
                              field.onChange(value === "" ? "" : value)
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="estimatedDuration"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Duration (days)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            placeholder="Enter duration"
                            value={field.value || ""}
                            onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                              const value = e.target.value
                              field.onChange(value === "" ? "" : value)
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="priority"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Priority</FormLabel>
                      <FormControl>
                        <select
                          value={field.value}
                          onChange={(e) => field.onChange(e.target.value)}
                          className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <option value="" disabled>Select priority</option>
                          <option value="low">Low</option>
                          <option value="medium">Medium</option>
                          <option value="high">High</option>
                          <option value="urgent">Urgent</option>
                        </select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="unitSystem"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Unit System</FormLabel>
                      <FormControl>
                        <select
                          value={field.value}
                          onChange={(e) => field.onChange(e.target.value)}
                          className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <option value="Imperial">Imperial (ft, BTU)</option>
                          <option value="SI">SI / Metric (m, kW)</option>
                        </select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            {/* Project Management */}
            <Card>
              <CardHeader>
                <CardTitle>Project Management</CardTitle>
                <CardDescription>Assign project manager and set timeline</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="projectManagerId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Project Manager</FormLabel>
                      <FormControl>
                        <select
                          value={field.value}
                          onChange={(e) => field.onChange(e.target.value)}
                          className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <option value="" disabled>Select project manager</option>
                          <option value="unassigned">Unassigned</option>
                          {users.map((user: User) => (
                            <option key={user.id} value={user.id}>
                              {user.firstName} {user.lastName} ({user.email})
                            </option>
                          ))}
                        </select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="startDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Start Date <span className="text-red-500">*</span></FormLabel>
                        <FormControl>
                          <DatePicker
                            value={startDate}
                            onChange={(d) => {
                              setStartDate(d)
                              field.onChange(d ? d.toISOString() : undefined)
                            }}
                            disabled={(d) => { const t = new Date(); t.setHours(0, 0, 0, 0); return d < t }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="endDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>End Date</FormLabel>
                        <FormControl>
                          <DatePicker
                            value={endDate}
                            onChange={(d) => {
                              setEndDate(d)
                              field.onChange(d ? d.toISOString() : undefined)
                            }}
                            disabled={(d) => { const t = startDate ?? new Date(); t.setHours(0, 0, 0, 0); return d < t }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Location Information */}
          <Card>
            <CardHeader>
              <CardTitle>Location Information</CardTitle>
              <CardDescription>Project location details</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="locationAddress"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Address</FormLabel>
                    <FormControl>
                      <Input placeholder="Enter project address" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="locationCity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>City</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter city" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="locationState"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>State</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter state" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="locationZip"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>ZIP Code</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter ZIP code" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="requiresPermit"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel>Requires Permit</FormLabel>
                      </div>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="hasExistingSystem"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel>Has Existing System</FormLabel>
                      </div>
                    </FormItem>
                  )}
                />
              </div>
            </CardContent>
          </Card>

          {/* Additional Notes */}
          <Card>
            <CardHeader>
              <CardTitle>Additional Notes</CardTitle>
              <CardDescription>Any additional information for the project</CardDescription>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Add any additional notes" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Actions */}
          <div className="flex items-center justify-end space-x-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.back()}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isConverting}
            >
              {isConverting ? (
                <>
                  <ArrowRight className="mr-2 h-4 w-4 animate-spin" />
                  Converting...
                </>
              ) : (
                <>
                  <ArrowRight className="mr-2 h-4 w-4" />
                  Convert to Project
                </>
              )}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  )
}
