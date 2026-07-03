"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  ArrowLeft,
  Edit,
  Trash2,
  Calendar,
  Mail,
  Phone,
  MapPin,
  Building,
  DollarSign,
  Clock,
  User,
  FileText,
  AlertCircle,
  CheckCircle2,
  XCircle,
  MoreHorizontal
} from "lucide-react"
import { toast } from "sonner"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { cn } from "@/lib/utils"
import api from "@/lib/axios"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ConfirmDialog } from "@/components/common/ConfirmDialog"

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
  currency?: string
  estimatedDuration?: number
  priority: string
  status: string
  source?: string
  notes?: string
  followUpDate?: string
  createdAt: string
  updatedAt: string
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
  convertedProject?: {
    id: string
    name: string
  }
}

const statusConfig = {
  new: { label: "New", color: "bg-blue-100 text-blue-800", icon: AlertCircle },
  in_progress: { label: "In Progress", color: "bg-yellow-100 text-yellow-800", icon: Clock },
  quoted: { label: "Quoted", color: "bg-purple-100 text-purple-800", icon: FileText },
  converted: { label: "Converted", color: "bg-green-100 text-green-800", icon: CheckCircle2 },
  cancelled: { label: "Cancelled", color: "bg-red-100 text-red-800", icon: XCircle },
}

const priorityConfig = {
  low: { label: "Low", color: "bg-gray-100 text-gray-800" },
  medium: { label: "Medium", color: "bg-blue-100 text-blue-800" },
  high: { label: "High", color: "bg-orange-100 text-orange-800" },
  urgent: { label: "Urgent", color: "bg-red-100 text-red-800" },
}

export default function EnquiryDetailPage() {
  const params = useParams()
  const router = useRouter()
  const { formatDate, formatDateTime, formatCurrency, formatCurrencyFor } = useFormatting()
  const enquiryId = params.id as string

  const [enquiry, setEnquiry] = useState<Enquiry | null>(null)
  const [loading, setLoading] = useState(true)
  const [deleting, setDeleting] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [taxConfig, setTaxConfig] = useState<any>(null)

  useEffect(() => {
    if (enquiryId) {
      fetchEnquiry()
    }
    api.get("/api/company/tax-config", { suppressErrorToast: true } as any)
      .then(r => { if (r.data.success) setTaxConfig(r.data.data) })
      .catch(() => {})
  }, [enquiryId])

  const fetchEnquiry = async () => {
    try {
      setLoading(true)
      const response = await api.get(`/api/enquiries/${enquiryId}`)

      if (response.data.success) {
        setEnquiry(response.data.data)
      } else {
        toast.error(response.data.error || "Failed to fetch enquiry")
        router.push("/enquiries")
      }
    } catch (error) {
      console.error("Error fetching enquiry:", error)
      toast.error("Failed to fetch enquiry details")
      router.push("/enquiries")
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    try {
      setDeleting(true)
      const response = await api.post(`/api/enquiries/${enquiryId}`, {
        action: 'delete'
      })

      if (response.data.success) {
        toast.success("Enquiry deleted successfully")
        router.push("/enquiries")
      } else {
        toast.error(response.data.error || "Failed to delete enquiry")
      }
    } catch (error) {
      console.error("Error deleting enquiry:", error)
      toast.error("Failed to delete enquiry")
    } finally {
      setDeleting(false)
      setShowDeleteDialog(false)
    }
  }

  const handleConvertToProject = () => {
    router.push(`/enquiries/${enquiryId}/convert`)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading enquiry details...</p>
        </div>
      </div>
    )
  }

  if (!enquiry) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold mb-2">Enquiry Not Found</h3>
          <p className="text-muted-foreground mb-4">The enquiry you're looking for doesn't exist or has been deleted.</p>
          <Button onClick={() => router.push("/enquiries")}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Enquiries
          </Button>
        </div>
      </div>
    )
  }

  const statusInfo = statusConfig[enquiry.status as keyof typeof statusConfig]
  const priorityInfo = priorityConfig[enquiry.priority as keyof typeof priorityConfig]
  const StatusIcon = statusInfo?.icon || AlertCircle

  return (
    <div className="space-y-6">
      {/* Back Button - Above Heading */}
      <div className="space-y-4">
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push("/enquiries")}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Enquiries
        </Button>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight truncate">{enquiry.enquiryNumber}</h1>
          </div>

          {/* Header Actions */}
          <div className="flex items-center space-x-2 flex-shrink-0">
            <Badge className={cn("flex items-center space-x-1", statusInfo?.color)}>
              <StatusIcon className="h-3 w-3" />
              <span>{statusInfo?.label}</span>
            </Badge>
            <Badge variant="outline" className={priorityInfo?.color}>
              {priorityInfo?.label} Priority
            </Badge>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {statusInfo?.label !== "Converted" && statusInfo?.label !== "Cancelled" && (
            <Button onClick={() => router.push(`/enquiries/${enquiryId}/edit`)} size="sm">
              <Edit className="h-4 w-4 mr-2" />
              Edit
            </Button>
          )}

          {enquiry.status?.toLowerCase() !== "converted" && enquiry.status?.toLowerCase() !== "cancelled" && (
            <Button onClick={handleConvertToProject} variant="outline" size="sm">
              <FileText className="h-4 w-4 mr-2" />
              Convert to Project
            </Button>
          )}

          {enquiry.convertedProject && (
            <Button
              onClick={() => router.push(`/projects/${enquiry.convertedProject?.id}`)}
              variant="outline"
              size="sm"
            >
              <CheckCircle2 className="h-4 w-4 mr-2" />
              View Project
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              {statusInfo?.label !== "Converted" && statusInfo?.label !== "Cancelled" && (
                <Button variant="outline" size="sm">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              )}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem 
                onClick={() => router.push(`/enquiries/${enquiryId}/edit`)} 
                disabled={statusInfo?.label === "Converted" || statusInfo?.label === "Cancelled"}
              >
                <Edit className="h-4 w-4 mr-2" />
                Edit Enquiry
              </DropdownMenuItem>
              {enquiry.status?.toLowerCase() !== "converted" && enquiry.status?.toLowerCase() !== "cancelled" && (
                <DropdownMenuItem onClick={handleConvertToProject}>
                  <FileText className="h-4 w-4 mr-2" />
                  Convert to Project
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => setShowDeleteDialog(true)}
                className="text-destructive"
                disabled={statusInfo?.label === "Converted" || statusInfo?.label === "Cancelled"}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete Enquiry
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Client Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <User className="h-5 w-5" />
                <span>Client Information</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="">
                  <label className="text-sm font-medium text-muted-foreground">Client Name</label>
                  <p className="font-medium">{enquiry.clientName}</p>
                </div>
                {enquiry.clientEmail && (
                <div className="">
                  <label className="text-sm font-medium text-muted-foreground">Email</label>
                  <div className="flex items-center space-x-2">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <a
                      href={`mailto:${enquiry.clientEmail}`}
                      className="text-primary hover:underline"
                    >
                      {enquiry.clientEmail}
                    </a>
                  </div>
                </div>
                )}
                {enquiry.clientPhone && (
                  <div className="">
                    <label className="text-sm font-medium text-muted-foreground">Phone</label>
                    <div className="flex items-center space-x-2">
                      <Phone className="h-4 w-4 text-muted-foreground" />
                      <a
                        href={`tel:${enquiry.clientPhone}`}
                        className="text-primary hover:underline"
                      >
                        {enquiry.clientPhone}
                      </a>
                    </div>
                  </div>
                )}
                {enquiry.clientCompany && (
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-muted-foreground">Company</label>
                    <div className="flex items-center space-x-2">
                      <Building className="h-4 w-4 text-muted-foreground" />
                      <span>{enquiry.clientCompany}</span>
                    </div>
                  </div>
                )}
              {enquiry.clientAddress && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Address</label>
                  <div className="flex items-start space-x-2">
                    <MapPin className="h-4 w-4 text-muted-foreground mt-0.5" />
                    <p className="text-sm">{enquiry.clientAddress}</p>
                  </div>
                </div>
              )}
              </div>
            </CardContent>
          </Card>

          {/* Project Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <FileText className="h-5 w-5" />
                <span>Project Information</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Row 1: Project Type + Source */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Project Type</label>
                  <p className="font-medium capitalize">{enquiry.projectType?.replace('_', ' ')}</p>
                </div>
                {enquiry.source && (
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Source</label>
                    <p className="font-medium capitalize">{enquiry.source.replace('_', ' ')}</p>
                  </div>
                )}
              </div>

              {/* Description */}
              {enquiry.projectDescription && (
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Description</label>
                  <p className="text-sm whitespace-pre-wrap">{enquiry.projectDescription}</p>
                </div>
              )}

              {/* Budget (full width) + tax breakdown */}
              {enquiry.budget && (() => {
                const curr = enquiry.currency || "INR"
                const isIndia = ["india", "in"].includes((taxConfig?.taxCountry || "").trim().toLowerCase())
                const hasTax = isIndia && curr === "INR" && (taxConfig?.taxRateDefault || 0) > 0
                const taxAmt = hasTax ? Math.round(enquiry.budget * (taxConfig.taxRateDefault / 100) * 100) / 100 : 0
                return (
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Budget</label>
                    <p className="font-medium">{formatCurrencyFor(enquiry.budget, curr)}</p>
                    {hasTax && (
                      <div className="mt-1.5 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm space-y-1">
                        <div className="flex justify-between text-muted-foreground">
                          <span>Pre-tax</span>
                          <span>{formatCurrencyFor(enquiry.budget, curr)}</span>
                        </div>
                        <div className="flex justify-between text-amber-700">
                          <span>{taxConfig?.taxType || "GST"} ({taxConfig?.taxRateDefault}%)</span>
                          <span>{formatCurrencyFor(taxAmt, curr)}</span>
                        </div>
                        <div className="flex justify-between font-semibold border-t border-amber-200 pt-1">
                          <span>Total</span>
                          <span>{formatCurrencyFor(enquiry.budget + taxAmt, curr)}</span>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })()}

              {/* Duration */}
              {enquiry.estimatedDuration && (
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Duration</label>
                  <div className="flex items-center space-x-2">
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    <p className="font-medium">{enquiry.estimatedDuration} days</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Notes */}
          {enquiry.notes && (
            <Card>
              <CardHeader>
                <CardTitle>Notes</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm whitespace-pre-wrap">{enquiry.notes}</p>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          {/* Status & Priority */}
          {/* <Card>
            <CardHeader>
              <CardTitle>Status & Priority</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">Status</label>
                <Badge className={cn("flex items-center space-x-1 w-fit", statusInfo?.color)}>
                  <StatusIcon className="h-3 w-3" />
                  <span>{statusInfo?.label}</span>
                </Badge>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">Priority</label>
                <Badge variant="outline" className={cn("w-fit", priorityInfo?.color)}>
                  {priorityInfo?.label}
                </Badge>
              </div>
            </CardContent>
          </Card> */}

          {/* Assignment */}
          <Card>
            <CardHeader>
              <CardTitle>Assignment</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">Created By</label>
                <p className="text-sm">
                  {enquiry.createdBy.firstName} {enquiry.createdBy.lastName}
                </p>
                <p className="text-xs text-muted-foreground">{enquiry.createdBy.email}</p>
              </div>
              {enquiry.assignedTo && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Assigned To</label>
                  <p className="text-sm">
                    {enquiry.assignedTo.firstName} {enquiry.assignedTo.lastName}
                  </p>
                  <p className="text-xs text-muted-foreground">{enquiry.assignedTo.email}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Timeline */}
          <Card>
            <CardHeader>
              <CardTitle>Timeline</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">Created</label>
                <div className="flex items-center space-x-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <p className="text-sm">{formatDateTime(enquiry.createdAt)}</p>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">Last Updated</label>
                <div className="flex items-center space-x-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <p className="text-sm">{formatDateTime(enquiry.updatedAt)}</p>
                </div>
              </div>
              {enquiry.followUpDate && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Follow-up Date</label>
                  <div className="flex items-center space-x-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <p className="text-sm">{formatDate(enquiry.followUpDate)}</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={showDeleteDialog}
        onClose={() => setShowDeleteDialog(false)}
        onConfirm={handleDelete}
        title="Delete Enquiry"
        description={
          enquiry.convertedProject
            ? "Are you sure you want to delete this enquiry? This action cannot be undone.\n\nNote: This enquiry has been converted to a project. Deleting it will not affect the project."
            : "Are you sure you want to delete this enquiry? This action cannot be undone."
        }
        confirmLabel={deleting ? "Deleting..." : "Delete"}
        loading={deleting}
      />
    </div>
  )
}
