"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  HelpCircle,
  MessageSquare,
  Phone,
  Mail,
  Clock,
  User,
  Building2,
  AlertCircle,
  CheckCircle,
  XCircle,
  Plus,
  Search,
  Filter,
  Calendar,
  Loader2,
  Eye,
  Reply,
  Archive,
  Star,
  Tag,
  CreditCard,
  Edit,
  BookOpen,
  ExternalLink,
} from "lucide-react"
import { toast } from "sonner"
import { supportService, type SupportTicket, type SupportFilters } from "@/lib/services/support.service"
import { NewTicketForm } from "@/components/support/new-ticket-form"
import { QuickResponseTemplates } from "@/components/support/quick-response-templates"
import { SupportResources } from "@/components/support/support-resources"
import { TicketDetailView } from "@/components/support/ticket-detail-view"

export default function SupportPage() {
  const [activeTab, setActiveTab] = useState("tickets")
  const [tickets, setTickets] = useState<SupportTicket[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null)
  const [showNewTicketForm, setShowNewTicketForm] = useState(false)
  const [showQuickResponseTemplates, setShowQuickResponseTemplates] = useState(false)
  const [showSupportResources, setShowSupportResources] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [priorityFilter, setPriorityFilter] = useState("all")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    totalCount: 0,
    totalPages: 0,
    hasNext: false,
    hasPrev: false,
  })
  const [stats, setStats] = useState({
    total: 0,
    open: 0,
    inProgress: 0,
    resolved: 0,
    closed: 0,
    urgent: 0,
    high: 0,
    medium: 0,
    low: 0,
  })

  // Load initial data
  useEffect(() => {
    loadTickets()
    loadStats()
  }, [])

  const loadTickets = async (page = 1) => {
    try {
      setIsLoading(true)
      const filters: SupportFilters = {
        page,
        limit: pagination.limit,
        status: statusFilter !== "all" ? statusFilter : undefined,
        priority: priorityFilter !== "all" ? priorityFilter : undefined,
        category: categoryFilter !== "all" ? categoryFilter : undefined,
        search: searchQuery || undefined,
      }

      const response = await supportService.getTickets(filters);
      
      if (response.success) {
        setTickets(response.data)
        setPagination(response.pagination)
      } else {
        toast.error("Failed to load support tickets")
      }
    } catch (error) {
      console.error("Error loading tickets:", error)
      toast.error("Failed to load support tickets")
    } finally {
      setIsLoading(false)
    }
  }

  const loadStats = async () => {
    try {
      const ticketStats = await supportService.getTicketStats()
      setStats(ticketStats)
    } catch (error) {
      console.error("Error loading stats:", error)
    }
  }

  const handlePageChange = (newPage: number) => {
    setPagination(prev => ({ ...prev, page: newPage }))
    loadTickets(newPage)
  }

  const handleFilterChange = (key: string, value: string) => {
    if (key === "status") setStatusFilter(value)
    if (key === "priority") setPriorityFilter(value)
    if (key === "category") setCategoryFilter(value)
    
    setPagination(prev => ({ ...prev, page: 1 }))
  }

  const applyFilters = () => {
    loadTickets(1)
  }

  const clearFilters = () => {
    setSearchQuery("")
    setStatusFilter("all")
    setPriorityFilter("all")
    setCategoryFilter("all")
    setPagination(prev => ({ ...prev, page: 1 }))
    loadTickets(1)
  }

  const handleTicketCreated = () => {
    loadTickets(1)
    loadStats()
  }

  const handleTemplateSelected = (template: any) => {
    // This will be used when implementing ticket responses
    console.log("Template selected:", template)
    setShowQuickResponseTemplates(false)
    toast.success("Template selected! You can now use it in your response.")
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "open":
        return "bg-blue-100 text-blue-800"
      case "in_progress":
        return "bg-yellow-100 text-yellow-800"
      case "resolved":
        return "bg-green-100 text-green-800"
      case "closed":
        return "bg-gray-100 text-gray-800"
      default:
        return "bg-gray-100 text-gray-800"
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
        return <AlertCircle className="h-4 w-4" />
      case "billing":
        return <CreditCard className="h-4 w-4" />
      case "feature_request":
        return <Star className="h-4 w-4" />
      case "bug_report":
        return <XCircle className="h-4 w-4" />
      case "general":
        return <HelpCircle className="h-4 w-4" />
      default:
        return <HelpCircle className="h-4 w-4" />
    }
  }

  if (isLoading && tickets.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading support management...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Support Management</h1>
          <p className="text-muted-foreground">Manage support tickets and provide customer assistance</p>
        </div>
        <Button onClick={() => setShowNewTicketForm(true)} className="flex items-center gap-2">
          <Plus className="h-4 w-4" />
          New Ticket
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-blue-600" />
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Tickets</p>
                <p className="text-2xl font-bold">{stats.total}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-orange-600" />
              <div>
                <p className="text-sm font-medium text-muted-foreground">Open</p>
                <p className="text-2xl font-bold">{stats.open}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-yellow-600" />
              <div>
                <p className="text-sm font-medium text-muted-foreground">In Progress</p>
                <p className="text-2xl font-bold">{stats.inProgress}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-600" />
              <div>
                <p className="text-sm font-medium text-muted-foreground">Resolved</p>
                <p className="text-2xl font-bold">{stats.resolved}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="tickets">Support Tickets</TabsTrigger>
          <TabsContent value="analytics">Analytics</TabsContent>
          <TabsTrigger value="resources">Resources</TabsTrigger>
        </TabsList>

        {/* Support Tickets Tab */}
        <TabsContent value="tickets" className="space-y-6">
          {/* Filters */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Filter className="h-4 w-4" />
                Filters & Search
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="search">Search</Label>
                  <div className="relative">
                    <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="search"
                      placeholder="Search tickets..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="status">Status</Label>
                  <select 
                    value={statusFilter} 
                    onChange={(e) => handleFilterChange("status", e.target.value)}
                    className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="all">All Statuses</option>
                    <option value="open">Open</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="priority">Priority</Label>
                  <select 
                    value={priorityFilter} 
                    onChange={(e) => handleFilterChange("priority", e.target.value)}
                    className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="all">All Priorities</option>
                    <option value="urgent">Urgent</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="category">Category</Label>
                  <select 
                    value={categoryFilter} 
                    onChange={(e) => handleFilterChange("category", e.target.value)}
                    className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="all">All Categories</option>
                    <option value="technical">Technical</option>
                    <option value="billing">Billing</option>
                    <option value="feature_request">Feature Request</option>
                    <option value="bug_report">Bug Report</option>
                    <option value="general">General</option>
                  </select>
                </div>
                
                <div className="flex items-end gap-2">
                  <Button
                    onClick={applyFilters}
                    className="flex items-center gap-2"
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Search className="h-4 w-4" />
                    )}
                    Apply
                  </Button>
                  <Button
                    variant="outline"
                    onClick={clearFilters}
                    disabled={isLoading}
                  >
                    Clear
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Tickets List */}
          <div className="space-y-4">
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : tickets.length > 0 ? (
              <>
                {tickets.map((ticket) => (
                  <Card key={ticket.id} className="hover:shadow-md transition-shadow">
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between">
                        <div className="flex-1 space-y-3">
                          <div className="flex items-center gap-3">
                            <Badge variant="outline" className="font-mono">
                              {ticket.ticketNumber}
                            </Badge>
                            <Badge className={getStatusColor(ticket.status)}>
                              {ticket.status.replace("_", " ")}
                            </Badge>
                            <Badge className={getPriorityColor(ticket.priority)}>
                              {ticket.priority}
                            </Badge>
                            <div className="flex items-center gap-1 text-muted-foreground">
                              {getCategoryIcon(ticket.category)}
                              <span className="text-sm">{ticket.category.replace("_", " ")}</span>
                            </div>
                          </div>
                          
                          <div>
                            <h3 className="text-lg font-semibold">{ticket.title}</h3>
                            <p className="text-muted-foreground">{ticket.description}</p>
                          </div>
                          
                          <div className="flex items-center gap-6 text-sm text-muted-foreground">
                            <div className="flex items-center gap-1">
                              <Building2 className="h-4 w-4" />
                              {ticket.companyName}
                            </div>
                            <div className="flex items-center gap-1">
                              <User className="h-4 w-4" />
                              {ticket.userName}
                            </div>
                            <div className="flex items-center gap-1">
                              <Mail className="h-4 w-4" />
                              {ticket.userEmail}
                            </div>
                            <div className="flex items-center gap-1">
                              <Clock className="h-4 w-4" />
                              {new Date(ticket.createdAt).toLocaleDateString()}
                            </div>
                            <div className="flex items-center gap-1">
                              <MessageSquare className="h-4 w-4" />
                              {ticket.responseCount} responses
                            </div>
                          </div>
                          
                          {ticket.assignedTo && (
                            <div className="text-sm">
                              <span className="text-muted-foreground">Assigned to: </span>
                              <span className="font-medium">{ticket.assignedTo}</span>
                            </div>
                          )}
                          
                          {ticket.lastResponse && (
                            <div className="text-sm">
                              <span className="text-muted-foreground">Last response: </span>
                              <span>{ticket.lastResponse}</span>
                            </div>
                          )}
                        </div>
                        
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedTicket(ticket)}
                          >
                            <Eye className="h-4 w-4" />
                            View
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedTicket(ticket)}
                          >
                            <Reply className="h-4 w-4" />
                            Reply
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {/* Handle assign */}}
                          >
                            <User className="h-4 w-4" />
                            Assign
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
                
                {/* Pagination */}
                {pagination.totalPages > 1 && (
                  <div className="flex items-center justify-between pt-4 border-t">
                    <div className="text-sm text-muted-foreground">
                      Showing {((pagination.page - 1) * pagination.limit) + 1} to{" "}
                      {Math.min(pagination.page * pagination.limit, pagination.totalCount)} of{" "}
                      {pagination.totalCount} tickets
                    </div>
                    
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handlePageChange(pagination.page - 1)}
                        disabled={!pagination.hasPrev}
                      >
                        Previous
                      </Button>
                      
                      <span className="text-sm text-muted-foreground">
                        Page {pagination.page} of {pagination.totalPages}
                      </span>
                      
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handlePageChange(pagination.page + 1)}
                        disabled={!pagination.hasNext}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <Card>
                <CardContent className="p-8 text-center">
                  <MessageSquare className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
                  <p className="text-lg font-medium">No tickets found</p>
                  <p className="text-sm text-muted-foreground">Try adjusting your filters or search criteria</p>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        {/* Analytics Tab */}
        <TabsContent value="analytics" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Ticket Status Distribution</CardTitle>
                <CardDescription>Overview of ticket statuses</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span>Open</span>
                    <Badge variant="outline">{stats.open}</Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>In Progress</span>
                    <Badge variant="outline">{stats.inProgress}</Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Resolved</span>
                    <Badge variant="outline">{stats.resolved}</Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Closed</span>
                    <Badge variant="outline">{stats.closed}</Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader>
                <CardTitle>Priority Distribution</CardTitle>
                <CardDescription>Overview of ticket priorities</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span>Urgent</span>
                    <Badge variant="outline" className="bg-red-100 text-red-800">
                      {stats.urgent}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>High</span>
                    <Badge variant="outline" className="bg-orange-100 text-orange-800">
                      {stats.high}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Medium</span>
                    <Badge variant="outline" className="bg-yellow-100 text-yellow-800">
                      {stats.medium}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Low</span>
                    <Badge variant="outline" className="bg-green-100 text-green-800">
                      {stats.low}
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Resources Tab */}
        <TabsContent value="resources" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Quick Response Templates</CardTitle>
                <CardDescription>Common responses for frequent issues</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <Button 
                    variant="outline" 
                    className="w-full justify-start"
                    onClick={() => setShowQuickResponseTemplates(true)}
                  >
                    <Mail className="h-4 w-4 mr-2" />
                    Browse Templates
                  </Button>
                  <Button 
                    variant="outline" 
                    className="w-full justify-start"
                    onClick={() => setShowQuickResponseTemplates(true)}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Create New Template
                  </Button>
                  <Button 
                    variant="outline" 
                    className="w-full justify-start"
                    onClick={() => setShowQuickResponseTemplates(true)}
                  >
                    <Edit className="h-4 w-4 mr-2" />
                    Manage Templates
                  </Button>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader>
                <CardTitle>Support Resources</CardTitle>
                <CardDescription>Helpful links and documentation</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <Button 
                    variant="outline" 
                    className="w-full justify-start"
                    onClick={() => setShowSupportResources(true)}
                  >
                    <BookOpen className="h-4 w-4 mr-2" />
                    Browse Resources
                  </Button>
                  <Button 
                    variant="outline" 
                    className="w-full justify-start"
                    onClick={() => setShowSupportResources(true)}
                  >
                    <HelpCircle className="h-4 w-4 mr-2" />
                    Get Help
                  </Button>
                  <Button 
                    variant="outline" 
                    className="w-full justify-start"
                    onClick={() => setShowSupportResources(true)}
                  >
                    <ExternalLink className="h-4 w-4 mr-2" />
                    External Links
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Modals */}
      {showNewTicketForm && (
        <NewTicketForm
          onClose={() => setShowNewTicketForm(false)}
          onTicketCreated={handleTicketCreated}
        />
      )}

      {showQuickResponseTemplates && (
        <QuickResponseTemplates
          onSelectTemplate={handleTemplateSelected}
          onClose={() => setShowQuickResponseTemplates(false)}
        />
      )}

      {showSupportResources && (
        <SupportResources
          onClose={() => setShowSupportResources(false)}
        />
      )}

      {selectedTicket && (
        <TicketDetailView
          ticket={selectedTicket}
          onClose={() => setSelectedTicket(null)}
          onTicketUpdated={() => {
            loadTickets()
            loadStats()
          }}
        />
      )}
    </div>
  )
}
