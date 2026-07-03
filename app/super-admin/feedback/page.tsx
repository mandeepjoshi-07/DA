"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { 
  MessageSquare, 
  Eye, 
  Edit, 
  Trash2, 
  Filter, 
  Search,
  Calendar,
  User,
  Building,
  Mail,
  CheckCircle2,
  Clock,
  AlertCircle,
  XCircle,
  RefreshCw
} from "lucide-react"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { formatDistanceToNow } from "date-fns"

interface Feedback {
  id: string
  category: string
  message: string
  status: string
  priority: string
  userEmail?: string
  userName?: string
  companyId?: string
  userId?: string
  imageUrls?: string[]
  adminNotes?: string
  emailSent: boolean
  createdAt: string
  updatedAt: string
  resolvedAt?: string
  user?: {
    firstName: string
    lastName: string
    email: string
  }
  company?: {
    name: string
  }
}

interface PaginationInfo {
  page: number
  limit: number
  total: number
  totalPages: number
}

export default function SuperAdminFeedbackPage() {
  const [feedback, setFeedback] = useState<Feedback[]>([])
  const [loading, setLoading]           = useState(true)
  const [deleteFeedbackId, setDeleteFeedbackId] = useState<string | null>(null)
  const [selectedFeedback, setSelectedFeedback] = useState<Feedback | null>(null)
  const [showDetailModal, setShowDetailModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [editForm, setEditForm] = useState({
    status: "",
    priority: "",
    adminNotes: ""
  })
  
  // Filters
  const [filters, setFilters] = useState({
    status: "",
    category: "",
    priority: "",
    search: ""
  })
  
  // Convert empty filter values to "all" for display
  const getDisplayValue = (value: string) => value === "" ? "all" : value
  
  // Pagination
  const [pagination, setPagination] = useState<PaginationInfo>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0
  })
  
  
  const categoryColors: Record<string, string> = {
    bug: "bg-red-100 text-red-800",
    feature: "bg-blue-100 text-blue-800",
    improvement: "bg-green-100 text-green-800",
    "ui-ux": "bg-purple-100 text-purple-800",
    performance: "bg-yellow-100 text-yellow-800",
    other: "bg-gray-100 text-gray-800"
  }
  
  const statusColors: Record<string, string> = {
    open: "bg-blue-100 text-blue-800",
    "in-progress": "bg-yellow-100 text-yellow-800",
    resolved: "bg-green-100 text-green-800",
    closed: "bg-gray-100 text-gray-800"
  }
  
  const priorityColors: Record<string, string> = {
    low:      "bg-green-100 text-green-800",
    medium:   "bg-yellow-100 text-yellow-800",
    high:     "bg-orange-100 text-orange-800",
    critical: "bg-red-100 text-red-800",
  }
  
  const statusIcons: Record<string, React.ReactNode> = {
    open: <AlertCircle className="h-4 w-4" />,
    "in-progress": <Clock className="h-4 w-4" />,
    resolved: <CheckCircle2 className="h-4 w-4" />,
    closed: <XCircle className="h-4 w-4" />
  }
  
  const fetchFeedback = async () => {
    try {
      setLoading(true)
      const queryParams = new URLSearchParams({
        page: pagination.page.toString(),
        limit: pagination.limit.toString(),
        ...(filters.status && { status: filters.status }),
        ...(filters.category && { category: filters.category }),
        ...(filters.priority && { priority: filters.priority }),
      })
      
      const response = await fetch(`/api/feedback?${queryParams}`)
      const result = await response.json()
      
      if (result.success) {
        setFeedback(result.feedback)
        setPagination(result.pagination)
      } else {
        toast.error("Failed to fetch feedback")
      }
    } catch (error) {
      console.error("Error fetching feedback:", error)
      toast.error("Failed to fetch feedback")
    } finally {
      setLoading(false)
    }
  }
  
  useEffect(() => {
    fetchFeedback()
  }, [pagination.page, filters.status, filters.category, filters.priority])
  
  const handleViewDetails = (feedbackItem: Feedback) => {
    setSelectedFeedback(feedbackItem)
    setShowDetailModal(true)
  }
  
  const handleEdit = (feedbackItem: Feedback) => {
    setSelectedFeedback(feedbackItem)
    setEditForm({
      status: feedbackItem.status,
      priority: feedbackItem.priority,
      adminNotes: feedbackItem.adminNotes || ""
    })
    setShowEditModal(true)
  }
  
  const handleUpdate = async () => {
    if (!selectedFeedback) return
    
    try {
      const response = await fetch(`/api/feedback/${selectedFeedback.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(editForm),
      })
      
      const result = await response.json()
      
      if (result.success) {
        toast.success("Feedback updated successfully")
        setShowEditModal(false)
        fetchFeedback() // Refresh the list
      } else {
        toast.error(result.error || "Failed to update feedback")
      }
    } catch (error) {
      console.error("Error updating feedback:", error)
      toast.error("Failed to update feedback")
    }
  }
  
  const handleDelete = async (feedbackId: string) => {
    setDeleteFeedbackId(null)
    try {
      const response = await fetch(`/api/feedback/${feedbackId}`, {
        method: "DELETE",
      })
      
      const result = await response.json()
      
      if (result.success) {
        toast.success("Feedback deleted successfully")
        fetchFeedback() // Refresh the list
      } else {
        toast.error(result.error || "Failed to delete feedback")
      }
    } catch (error) {
      console.error("Error deleting feedback:", error)
      toast.error("Failed to delete feedback")
    }
  }
  
  const handleFilterChange = (key: string, value: string) => {
    // Convert "all" to empty string for API filtering
    const filterValue = value === "all" ? "" : value
    setFilters(prev => ({ ...prev, [key]: filterValue }))
    setPagination(prev => ({ ...prev, page: 1 })) // Reset to first page
  }
  
  const handlePageChange = (newPage: number) => {
    setPagination(prev => ({ ...prev, page: newPage }))
  }
  
  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Feedback Management</h1>
          <p className="text-muted-foreground">
            Manage user feedback and feature requests
          </p>
        </div>
        <Button onClick={fetchFeedback} variant="outline">
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>
      
      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <Label htmlFor="status-filter">Status</Label>
              <select 
                value={getDisplayValue(filters.status)} 
                onChange={(e) => handleFilterChange("status", e.target.value)}
                className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="" disabled>All Statuses</option>
                <option value="all">All Statuses</option>
                <option value="open">Open</option>
                <option value="in-progress">In Progress</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
              </select>
            </div>
            
            <div>
              <Label htmlFor="category-filter">Category</Label>
              <select 
                value={getDisplayValue(filters.category)} 
                onChange={(e) => handleFilterChange("category", e.target.value)}
                className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="" disabled>All Categories</option>
                <option value="all">All Categories</option>
                <option value="bug">Bug Report</option>
                <option value="feature">Feature Request</option>
                <option value="improvement">Improvement</option>
                <option value="ui-ux">UI/UX Feedback</option>
                <option value="performance">Performance</option>
                <option value="other">Other</option>
              </select>
            </div>
            
            <div>
              <Label htmlFor="priority-filter">Priority</Label>
              <select 
                value={getDisplayValue(filters.priority)} 
                onChange={(e) => handleFilterChange("priority", e.target.value)}
                className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="" disabled>All Priorities</option>
                <option value="all">All Priorities</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
            
            <div>
              <Label htmlFor="search">Search</Label>
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="search"
                  placeholder="Search feedback..."
                  className="pl-8"
                  value={filters.search}
                  onChange={(e) => handleFilterChange("search", e.target.value)}
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
      
      {/* Feedback Table */}
      <Card>
        <CardHeader>
          <CardTitle>Feedback List ({pagination.total} total)</CardTitle>
          <CardDescription>
            All user feedback and feature requests
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <RefreshCw className="h-6 w-6 animate-spin" />
              <span className="ml-2">Loading feedback...</span>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Category</TableHead>
                      <TableHead>Message</TableHead>
                      <TableHead>User</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Priority</TableHead>
                      <TableHead>Created</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {feedback.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <Badge className={categoryColors[item.category] || "bg-gray-100 text-gray-800"}>
                            {item.category}
                          </Badge>
                        </TableCell>
                        <TableCell className="max-w-xs">
                          <div className="truncate">
                            {item.message.substring(0, 100)}
                            {item.message.length > 100 && "..."}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col space-y-1">
                            {item.user ? (
                              <>
                                <span className="font-medium">
                                  {item.user.firstName} {item.user.lastName}
                                </span>
                                <span className="text-xs text-muted-foreground">
                                  {item.user.email}
                                </span>
                              </>
                            ) : (
                              <span className="text-muted-foreground">Anonymous</span>
                            )}
                            {item.company && (
                              <span className="text-xs text-muted-foreground">
                                {item.company.name}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {statusIcons[item.status]}
                            <Badge className={statusColors[item.status] || "bg-gray-100 text-gray-800"}>
                              {item.status}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge className={priorityColors[item.priority] || "bg-gray-100 text-gray-800"}>
                            {item.priority}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col space-y-1">
                            <span className="text-sm">
                              {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {new Date(item.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center space-x-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleViewDetails(item)}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEdit(item)}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDeleteFeedbackId(item.id)}
                              className="text-red-600 hover:text-red-700"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              
              {/* Pagination */}
              {pagination.totalPages > 1 && (
                <div className="flex items-center justify-between mt-4">
                  <div className="text-sm text-muted-foreground">
                    Showing {((pagination.page - 1) * pagination.limit) + 1} to{" "}
                    {Math.min(pagination.page * pagination.limit, pagination.total)} of{" "}
                    {pagination.total} results
                  </div>
                  <div className="flex items-center space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handlePageChange(pagination.page - 1)}
                      disabled={pagination.page <= 1}
                    >
                      Previous
                    </Button>
                    {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
                      const page = pagination.page - 2 + i
                      if (page < 1 || page > pagination.totalPages) return null
                      return (
                        <Button
                          key={page}
                          variant={page === pagination.page ? "default" : "outline"}
                          size="sm"
                          onClick={() => handlePageChange(page)}
                        >
                          {page}
                        </Button>
                      )
                    })}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handlePageChange(pagination.page + 1)}
                      disabled={pagination.page >= pagination.totalPages}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
      
      {/* Detail Modal */}
      <Dialog open={showDetailModal} onOpenChange={setShowDetailModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5" />
              Feedback Details
            </DialogTitle>
          </DialogHeader>
          {selectedFeedback && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-medium">Category</Label>
                  <Badge className={categoryColors[selectedFeedback.category] || "bg-gray-100 text-gray-800"}>
                    {selectedFeedback.category}
                  </Badge>
                </div>
                <div>
                  <Label className="text-sm font-medium">Status</Label>
                  <div className="flex items-center gap-2">
                    {statusIcons[selectedFeedback.status]}
                    <Badge className={statusColors[selectedFeedback.status] || "bg-gray-100 text-gray-800"}>
                      {selectedFeedback.status}
                    </Badge>
                  </div>
                </div>
                <div>
                  <Label className="text-sm font-medium">Priority</Label>
                  <Badge className={priorityColors[selectedFeedback.priority] || "bg-gray-100 text-gray-800"}>
                    {selectedFeedback.priority}
                  </Badge>
                </div>
                <div>
                  <Label className="text-sm font-medium">Email Sent</Label>
                  <Badge className={selectedFeedback.emailSent ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}>
                    {selectedFeedback.emailSent ? "Yes" : "No"}
                  </Badge>
                </div>
              </div>
              
              {selectedFeedback.user && (
                <div>
                  <Label className="text-sm font-medium">User Information</Label>
                  <div className="flex items-center gap-2 mt-1">
                    <User className="h-4 w-4" />
                    <span>{selectedFeedback.user.firstName} {selectedFeedback.user.lastName}</span>
                    <Mail className="h-4 w-4 ml-2" />
                    <span>{selectedFeedback.user.email}</span>
                  </div>
                  {selectedFeedback.company && (
                    <div className="flex items-center gap-2 mt-1">
                      <Building className="h-4 w-4" />
                      <span>{selectedFeedback.company.name}</span>
                    </div>
                  )}
                </div>
              )}
              
              <div>
                <Label className="text-sm font-medium">Message</Label>
                <div className="mt-1 p-3 bg-muted rounded-md">
                  <p className="whitespace-pre-wrap">{selectedFeedback.message}</p>
                </div>
              </div>
              
              {selectedFeedback.imageUrls && selectedFeedback.imageUrls.length > 0 && (
                <div>
                  <Label className="text-sm font-medium">Attached Images</Label>
                  <div className="mt-2 grid grid-cols-2 gap-3">
                    {selectedFeedback.imageUrls.map((url, index) => (
                      <div key={index} className="space-y-2">
                        {url.includes('/api/uploads/feedback/') || url.startsWith('/uploads/feedback/') ? (
                          <div className="border rounded-lg overflow-hidden">
                            <img
                              src={url.includes('/api/uploads/') ? url : `/api${url}`}
                              alt={`Feedback attachment ${index + 1}`}
                              className="w-full h-32 object-cover"
                              onError={(e) => {
                                // Fallback if image fails to load
                                e.currentTarget.style.display = 'none'
                                const nextElement = e.currentTarget.nextElementSibling as HTMLElement
                                if (nextElement) {
                                  nextElement.style.display = 'block'
                                }
                              }}
                            />
                            <div style={{ display: 'none' }} className="p-3 text-center text-sm text-muted-foreground">
                              Image not available
                            </div>
                          </div>
                        ) : (
                          <div className="p-3 border rounded-lg text-center text-sm text-muted-foreground">
                            {url}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              
              {selectedFeedback.adminNotes && (
                <div>
                  <Label className="text-sm font-medium">Admin Notes</Label>
                  <div className="mt-1 p-3 bg-muted rounded-md">
                    <p className="whitespace-pre-wrap">{selectedFeedback.adminNotes}</p>
                  </div>
                </div>
              )}
              
              <div className="grid grid-cols-2 gap-4 text-sm text-muted-foreground">
                <div>
                  <Calendar className="h-4 w-4 inline mr-1" />
                  Created: {new Date(selectedFeedback.createdAt).toLocaleString()}
                </div>
                <div>
                  <Calendar className="h-4 w-4 inline mr-1" />
                  Updated: {new Date(selectedFeedback.updatedAt).toLocaleString()}
                </div>
              </div>
              
              {selectedFeedback.resolvedAt && (
                <div className="text-sm text-muted-foreground">
                  <CheckCircle2 className="h-4 w-4 inline mr-1" />
                  Resolved: {new Date(selectedFeedback.resolvedAt).toLocaleString()}
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDetailModal(false)}>
              Close
            </Button>
            {selectedFeedback && (
              <Button onClick={() => {
                setShowDetailModal(false)
                handleEdit(selectedFeedback)
              }}>
                Edit Feedback
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Edit Modal */}
      <Dialog open={showEditModal} onOpenChange={setShowEditModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Feedback</DialogTitle>
            <DialogDescription>
              Update the status, priority, and admin notes for this feedback.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="edit-status">Status</Label>
              <select 
                value={editForm.status} 
                onChange={(e) => setEditForm(prev => ({ ...prev, status: e.target.value }))}
                className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="open">Open</option>
                <option value="in-progress">In Progress</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
              </select>
            </div>
            
            <div>
              <Label htmlFor="edit-priority">Priority</Label>
              <select 
                value={editForm.priority} 
                onChange={(e) => setEditForm(prev => ({ ...prev, priority: e.target.value }))}
                className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
            
            <div>
              <Label htmlFor="edit-notes">Admin Notes</Label>
              <Textarea
                id="edit-notes"
                value={editForm.adminNotes}
                onChange={(e) => setEditForm(prev => ({ ...prev, adminNotes: e.target.value }))}
                placeholder="Add internal notes about this feedback..."
                rows={4}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditModal(false)}>
              Cancel
            </Button>
            <Button onClick={handleUpdate}>
              Update Feedback
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteFeedbackId}
        title="Delete Feedback"
        message="Are you sure you want to delete this feedback? This action cannot be undone."
        confirmLabel="Delete"
        onConfirm={() => { if (deleteFeedbackId) handleDelete(deleteFeedbackId) }}
        onCancel={() => setDeleteFeedbackId(null)}
      />
    </div>
  )
}
