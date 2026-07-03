"use client"

import { useState, useEffect } from "react"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { 
  Search, 
  Filter, 
  Eye, 
  MessageSquare, 
  Mail, 
  Phone, 
  MapPin, 
  Calendar, 
  User, 
  Globe,
  CheckCircle,
  Clock,
  AlertCircle,
  XCircle,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Download,
  Archive,
  Reply
} from "lucide-react"
import { toast } from "sonner"
import api from "@/lib/axios"

interface Contact {
  id: string
  name: string
  email: string
  phone?: string
  subject: string
  message: string
  status: string
  source: string
  ipAddress: string
  notes?: string
  createdAt: string
  updatedAt: string
}

interface Pagination {
  page: number
  limit: number
  totalCount: number
  totalPages: number
  hasNext: boolean
  hasPrev: boolean
}

interface ContactResponse {
  contacts: Contact[]
  pagination: Pagination
}

const statusColors = {
  new: "bg-blue-100 text-blue-800",
  read: "bg-yellow-100 text-yellow-800",
  responded: "bg-green-100 text-green-800",
  closed: "bg-gray-100 text-gray-800",
}

const statusIcons = {
  new: Clock,
  read: Eye,
  responded: CheckCircle,
  closed: XCircle,
}

export default function SuperAdminContactsPage() {
  const { formatDateTime } = useFormatting()
  const [contacts, setContacts] = useState<Contact[]>([])
  const [pagination, setPagination] = useState<Pagination | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null)
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [isUpdateOpen, setIsUpdateOpen] = useState(false)
  const [isReplyOpen, setIsReplyOpen] = useState(false)
  const [updatingContact, setUpdatingContact] = useState<string | null>(null)
  const [replyingToContact, setReplyingToContact] = useState<string | null>(null)
  
  // Filters and search
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [sourceFilter, setSourceFilter] = useState("all")
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  
  // Update form
  const [updateForm, setUpdateForm] = useState({
    status: "",
    notes: "",
  })
  
  // Reply form
  const [replyForm, setReplyForm] = useState({
    subject: "",
    message: "",
  })

  useEffect(() => {
    fetchContacts()
  }, [currentPage, pageSize, search, statusFilter, sourceFilter])

  const fetchContacts = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: pageSize.toString(),
      })
      
      if (search) params.append("search", search)
      if (statusFilter && statusFilter !== "all") params.append("status", statusFilter)
      if (sourceFilter && sourceFilter !== "all") params.append("source", sourceFilter)
      
      const response = await api.get(`/api/contact?${params}`)
      if (response.status === 200) {
        const data: ContactResponse = response.data
        setContacts(data.contacts)
        setPagination(data.pagination)
      } else {
        toast.error("Failed to fetch contacts")
      }
    } catch (error) {
      console.error("Error fetching contacts:", error)
      toast.error("Failed to fetch contacts")
    } finally {
      setLoading(false)
    }
  }

  const updateContactStatus = async (contactId: string, status: string, notes?: string) => {
    setUpdatingContact(contactId)
    try {
      const response = await api.post(`/api/contact/${contactId}`, { status, notes })
      
      if (response.status === 200) {
        toast.success("Contact status updated successfully")
        fetchContacts()
        setIsUpdateOpen(false)
        setUpdateForm({ status: "", notes: "" })
      } else {
        toast.error("Failed to update contact status")
      }
    } catch (error) {
      console.error("Error updating contact:", error)
      toast.error("Failed to update contact status")
    } finally {
      setUpdatingContact(null)
    }
  }

  const sendReply = async (contactId: string, subject: string, message: string) => {
    setReplyingToContact(contactId)
    try {
      const response = await api.post(`/api/contact/${contactId}/reply`, { subject, message })
      
      if (response.status === 200) {
        toast.success("Reply sent successfully")
        setIsReplyOpen(false)
        setReplyForm({ subject: "", message: "" })
        // Update contact status to responded
        await updateContactStatus(contactId, "responded")
      } else {
        toast.error("Failed to send reply")
      }
    } catch (error) {
      console.error("Error sending reply:", error)
      toast.error("Failed to send reply")
    } finally {
      setReplyingToContact(null)
    }
  }

  const exportContacts = () => {
    const csvContent = [
      ["ID", "Name", "Email", "Phone", "Subject", "Status", "Source", "Created At", "IP Address"],
      ...contacts.map(contact => [
        contact.id,
        contact.name,
        contact.email,
        contact.phone || 'Not provided',
        contact.subject,
        contact.status,
        contact.source,
        new Date(contact.createdAt).toLocaleDateString(),
        contact.ipAddress
      ])
    ].map(row => row.map(field => `"${field}"`).join(",")).join("\n")
    
    const blob = new Blob([csvContent], { type: "text/csv" })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `contacts-${new Date().toISOString().split("T")[0]}.csv`
    a.click()
    window.URL.revokeObjectURL(url)
  }

  const getStatusIcon = (status: string) => {
    const IconComponent = statusIcons[status as keyof typeof statusIcons] || Clock
    return <IconComponent className="h-4 w-4" />
  }

  const clearFilters = () => {
    setSearch("")
    setStatusFilter("all")
    setSourceFilter("all")
    setCurrentPage(1)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Contact Management</h1>
          <p className="text-muted-foreground">
            Manage and respond to contact form submissions
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={exportContacts}>
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
          <Button onClick={fetchContacts} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Clock className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">New</p>
                <p className="text-2xl font-bold">
                  {contacts.filter(c => c.status === "new").length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-yellow-100 rounded-lg">
                <Eye className="h-5 w-5 text-yellow-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Read</p>
                <p className="text-2xl font-bold">
                  {contacts.filter(c => c.status === "read").length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-green-100 rounded-lg">
                <CheckCircle className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Responded</p>
                <p className="text-2xl font-bold">
                  {contacts.filter(c => c.status === "responded").length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-gray-100 rounded-lg">
                <XCircle className="h-5 w-5 text-gray-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Closed</p>
                <p className="text-2xl font-bold">
                  {contacts.filter(c => c.status === "closed").length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters and Search */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filters & Search
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search contacts..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <select 
              value={statusFilter} 
              onChange={(e) => setStatusFilter(e.target.value)}  
              className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="" disabled>Filter by status</option>
              <option value="all">All Statuses</option>
              <option value="new">New</option>
              <option value="read">Read</option>
              <option value="responded">Responded</option>
              <option value="closed">Closed</option>
            </select>
            <select 
              value={sourceFilter} 
              onChange={(e) => setSourceFilter(e.target.value)}  
              className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="" disabled>Filter by source</option>
              <option value="all">All Sources</option>
              <option value="website">Website</option>
              <option value="api">API</option>
              <option value="support">Support</option>
            </select>
            <Button variant="outline" onClick={clearFilters}>
              Clear Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Contacts List */}
      <Card>
        <CardHeader>
          <CardTitle>Contact Submissions</CardTitle>
          <CardDescription>
            {pagination ? `${pagination.totalCount} total contacts` : "Loading contacts..."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : contacts.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <MessageSquare className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No contacts found matching your criteria.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {contacts.map((contact) => (
                <div
                  key={contact.id}
                  className="border rounded-lg p-4 hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1 space-y-2">
                      <div className="flex items-center gap-3">
                        <h3 className="font-semibold">{contact.subject}</h3>
                        <Badge 
                          className={`${statusColors[contact.status as keyof typeof statusColors]} cursor-pointer hover:opacity-80`}
                          onClick={() => {
                            setSelectedContact(contact)
                            setUpdateForm({ status: contact.status, notes: contact.notes || "" })
                            setIsUpdateOpen(true)
                          }}
                        >
                          <span className="flex items-center gap-1">
                            {getStatusIcon(contact.status)}
                            {contact.status}
                          </span>
                        </Badge>
                        {/* <Badge variant="outline">{contact.source}</Badge> */}
                      </div>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <User className="h-4 w-4" />
                          {contact.name}
                        </span>
                        <span className="flex items-center gap-1">
                          <Mail className="h-4 w-4" />
                          {contact.email}
                        </span>
                        {contact.phone && (
                          <span className="flex items-center gap-1">
                            <Phone className="h-4 w-4" />
                            {contact.phone}
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <Calendar className="h-4 w-4" />
                          {formatDateTime(contact.createdAt)}
                        </span>
                        {/* <span className="flex items-center gap-1">
                          <Globe className="h-4 w-4" />
                          {contact.ipAddress}
                        </span> */}
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-2">
                        {contact.message}
                      </p>
                      {contact.notes && (
                        <div className="mt-2 p-2 bg-blue-50 border border-blue-200 rounded text-xs text-blue-700">
                          <strong>Notes:</strong> {contact.notes}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 ml-4">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedContact(contact)
                          setIsDetailOpen(true)
                        }}
                      >
                        <Eye className="h-4 w-4 mr-2" />
                        View
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedContact(contact)
                          setUpdateForm({ status: contact.status, notes: contact.notes || "" })
                          setIsUpdateOpen(true)
                        }}
                        disabled={updatingContact === contact.id}
                      >
                        {updatingContact === contact.id ? (
                          <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Archive className="h-4 w-4 mr-2" />
                        )}
                        {updatingContact === contact.id ? "Updating..." : "Update"}
                      </Button>
                      {contact.status === "new" && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => updateContactStatus(contact.id, "read")}
                          disabled={updatingContact === contact.id}
                        >
                          {updatingContact === contact.id ? (
                            <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                          ) : (
                            <Eye className="h-4 w-4 mr-2" />
                          )}
                          {updatingContact === contact.id ? "Updating..." : "Mark Read"}
                        </Button>
                      )}
                      {contact.status !== "responded" && (
                        <Button
                          size="sm"
                          onClick={() => {
                            setSelectedContact(contact)
                            setReplyForm({ 
                              subject: `Re: ${contact.subject}`,
                              message: ""
                            })
                            setIsReplyOpen(true)
                          }}
                          disabled={replyingToContact === contact.id}
                        >
                          {replyingToContact === contact.id ? (
                            <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                          ) : (
                            <Reply className="h-4 w-4 mr-2" />
                          )}
                          {replyingToContact === contact.id ? "Sending..." : "Reply"}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <div className="text-sm text-muted-foreground">
            Showing {((pagination.page - 1) * pagination.limit) + 1} to{" "}
            {Math.min(pagination.page * pagination.limit, pagination.totalCount)} of{" "}
            {pagination.totalCount} results
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(pagination.page - 1)}
              disabled={!pagination.hasPrev}
            >
              <ChevronLeft className="h-4 w-4 mr-2" />
              Previous
            </Button>
            <span className="text-sm">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(pagination.page + 1)}
              disabled={!pagination.hasNext}
            >
              Next
              <ChevronRight className="h-4 w-4 ml-2" />
            </Button>
          </div>
        </div>
      )}

      {/* Contact Detail Dialog */}
      <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Contact Details</DialogTitle>
            {/* <DialogDescription>
              Detailed view of the contact submission
            </DialogDescription> */}
          </DialogHeader>
          {selectedContact && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Name</label>
                  <p className="text-sm">{selectedContact.name}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Email</label>
                  <p className="text-sm">{selectedContact.email}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Phone</label>
                  <p className="text-sm">{selectedContact.phone || 'Not provided'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Subject</label>
                  <p className="text-sm">{selectedContact.subject}</p>
                </div>
                {/* <div>
                  <label className="text-sm font-medium text-muted-foreground">Status</label>
                  <Badge className={statusColors[selectedContact.status as keyof typeof statusColors]}>
                    {selectedContact.status}
                  </Badge>
                </div> */}
                {/* <div>
                  <label className="text-sm font-medium text-muted-foreground">Source</label>
                  <p className="text-sm">{selectedContact.source}</p>
                </div> */}
                {/* <div>
                  <label className="text-sm font-medium text-muted-foreground">IP Address</label>
                  <p className="text-sm">{selectedContact.ipAddress}</p>
                </div> */}
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Created</label>
                  <p className="text-sm">{formatDateTime(selectedContact.createdAt)}</p>
                </div>
                {/* <div>
                  <label className="text-sm font-medium text-muted-foreground">Updated</label>
                  <p className="text-sm">{formatDate(selectedContact.updatedAt)}</p>
                </div> */}
              </div>
                             <div>
                 <label className="text-sm font-medium text-muted-foreground">Message</label>
                 <div className="mt-2 p-4 bg-muted rounded-lg">
                   <p className="text-sm whitespace-pre-wrap">{selectedContact.message}</p>
                 </div>
               </div>
               {selectedContact.notes && (
                 <div>
                   <label className="text-sm font-medium text-muted-foreground">Internal Notes</label>
                   <div className="mt-2 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                     <p className="text-sm whitespace-pre-wrap text-blue-800">{selectedContact.notes}</p>
                   </div>
                 </div>
               )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Update Status Dialog */}
      <Dialog open={isUpdateOpen} onOpenChange={setIsUpdateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Contact Status</DialogTitle>
            <DialogDescription>
              Update the status and add notes for this contact
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Status</label>
              <select 
                value={updateForm.status} 
                onChange={(e) => setUpdateForm(prev => ({ ...prev, status: e.target.value }))}
                className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="" disabled>Select status</option>
                <option value="new">New</option>
                <option value="read">Read</option>
                <option value="responded">Responded</option>
                <option value="closed">Closed</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium">Notes (Optional)</label>
              <Textarea
                placeholder="Add internal notes..."
                value={updateForm.notes}
                onChange={(e) => setUpdateForm(prev => ({ ...prev, notes: e.target.value }))}
                rows={3}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsUpdateOpen(false)}>
                Cancel
              </Button>
                             <Button
                 onClick={() => updateContactStatus(selectedContact?.id || "", updateForm.status, updateForm.notes)}
                 disabled={!updateForm.status || updatingContact === selectedContact?.id}
               >
                 {updatingContact === selectedContact?.id ? (
                   <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                 ) : null}
                 {updatingContact === selectedContact?.id ? "Updating..." : "Update Status"}
               </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reply Dialog */}
      <Dialog open={isReplyOpen} onOpenChange={setIsReplyOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Send Reply</DialogTitle>
            <DialogDescription>
              Send a response to the contact
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Subject</label>
              <Input
                value={replyForm.subject}
                onChange={(e) => setReplyForm(prev => ({ ...prev, subject: e.target.value }))}
                placeholder="Reply subject"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Message</label>
              <Textarea
                value={replyForm.message}
                onChange={(e) => setReplyForm(prev => ({ ...prev, message: e.target.value }))}
                placeholder="Your reply message..."
                rows={6}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsReplyOpen(false)}>
                Cancel
              </Button>
                             <Button
                 onClick={() => sendReply(selectedContact?.id || "", replyForm.subject, replyForm.message)}
                 disabled={!replyForm.subject || !replyForm.message || replyingToContact === selectedContact?.id}
               >
                 {replyingToContact === selectedContact?.id ? (
                   <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                 ) : null}
                 {replyingToContact === selectedContact?.id ? "Sending..." : "Send Reply"}
               </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
