"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { 
  X, 
  Loader2, 
  MessageSquare, 
  User, 
  Building2, 
  Calendar,
  Clock,
  AlertCircle,
  CheckCircle,
  XCircle,
  Star,
  CreditCard,
  HelpCircle,
  Reply,
  Edit,
  Archive,
  Eye,
  EyeOff
} from "lucide-react"
import { toast } from "sonner"
import { supportService, type SupportTicket, type SupportTicketResponse } from "@/lib/services/support.service"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { TicketResponseForm } from "./ticket-response-form"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"

interface TicketDetailViewProps {
  ticket: SupportTicket
  onClose: () => void
  onTicketUpdated: () => void
}

export function TicketDetailView({ ticket, onClose, onTicketUpdated }: TicketDetailViewProps) {
  const { formatDateTime } = useFormatting()
  const [responses, setResponses] = useState<SupportTicketResponse[]>([])
  const [isLoadingResponses, setIsLoadingResponses] = useState(false)
  const [showResponseForm, setShowResponseForm] = useState(false)
  const [showInternalNotes, setShowInternalNotes] = useState(false)
  const [activeTab, setActiveTab] = useState("details")

  useEffect(() => {
    loadResponses()
  }, [ticket.id])

  const loadResponses = async () => {
    try {
      setIsLoadingResponses(true)
      const response = await supportService.getTicketResponses(
        ticket.id, 
        1, 
        100, 
        showInternalNotes
      )
      
      if (response.success) {
        setResponses(response.data)
      } else {
        toast.error("Failed to load responses")
      }
    } catch (error) {
      console.error("Error loading responses:", error)
      toast.error("Failed to load responses")
    } finally {
      setIsLoadingResponses(false)
    }
  }

  const handleResponseAdded = () => {
    loadResponses()
    onTicketUpdated()
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "open":
        return "bg-blue-100 text-blue-800"
      case "in_progress":
        return "bg-blue-100 text-blue-800"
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

  const formatDate = (dateString: string) => formatDateTime(dateString)

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <Card className="w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              Ticket {ticket.ticketNumber}
              <Badge className={getStatusColor(ticket.status)}>
                {ticket.status.replace("_", " ")}
              </Badge>
              <Badge className={getPriorityColor(ticket.priority)}>
                {ticket.priority}
              </Badge>
            </CardTitle>
            <CardDescription>{ticket.title}</CardDescription>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>
        
        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="details">Details</TabsTrigger>
              <TabsTrigger value="responses">Responses ({responses.length})</TabsTrigger>
              <TabsTrigger value="actions">Actions</TabsTrigger>
            </TabsList>

            {/* Details Tab */}
            <TabsContent value="details" className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Ticket Information */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Ticket Information</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">Title:</span>
                      <span>{ticket.title}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">Description:</span>
                      <span className="text-sm text-muted-foreground">{ticket.description}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">Category:</span>
                      <div className="flex items-center gap-1">
                        {getCategoryIcon(ticket.category)}
                        <span>{ticket.category.replace("_", " ")}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">Created:</span>
                      <span className="text-sm text-muted-foreground">
                        {formatDate(ticket.createdAt)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">Updated:</span>
                      <span className="text-sm text-muted-foreground">
                        {formatDate(ticket.updatedAt)}
                      </span>
                    </div>
                  </CardContent>
                </Card>

                {/* User & Company Information */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">User & Company</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center gap-2">
                      <User className="h-4 w-4" />
                      <span className="font-medium">User:</span>
                      <span>{ticket.userName}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">Email:</span>
                      <span className="text-sm text-muted-foreground">{ticket.userEmail}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4" />
                      <span className="font-medium">Company:</span>
                      <span>{ticket.companyName}</span>
                    </div>
                    {ticket.assignedTo && (
                      <div className="flex items-center gap-2">
                        <span className="font-medium">Assigned to:</span>
                        <span>{ticket.assignedTo}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <MessageSquare className="h-4 w-4" />
                      <span className="font-medium">Responses:</span>
                      <span>{ticket.responseCount}</span>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* Responses Tab */}
            <TabsContent value="responses" className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setShowResponseForm(true)}
                  >
                    <Reply className="h-4 w-4 mr-2" />
                    Add Response
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setShowResponseForm(true)}
                  >
                    <Edit className="h-4 w-4 mr-2" />
                    Add Note
                  </Button>
                </div>
                <div className="flex items-center space-x-2">
                  <Switch
                    id="show-internal"
                    checked={showInternalNotes}
                    onCheckedChange={(checked) => {
                      setShowInternalNotes(checked)
                      loadResponses()
                    }}
                  />
                  <Label htmlFor="show-internal">Show Internal Notes</Label>
                </div>
              </div>

              {isLoadingResponses ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : responses.length > 0 ? (
                <div className="space-y-4">
                  {responses.map((response) => (
                    <Card key={response.id} className={response.isInternalNote ? "border-l-4 border-l-orange-500" : ""}>
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between">
                          <div className="flex-1 space-y-2">
                            <div className="flex items-center gap-2">
                              {response.isInternalNote ? (
                                <Badge variant="outline" className="bg-orange-100 text-orange-800 border-orange-200">
                                  Internal Note
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="bg-blue-100 text-blue-800 border-blue-200">
                                  Customer Response
                                </Badge>
                              )}
                              {response.user && (
                                <span className="text-sm text-muted-foreground">
                                  by {response.user.name} ({response.user.role})
                                </span>
                              )}
                              <span className="text-sm text-muted-foreground">
                                {formatDate(response.createdAt)}
                              </span>
                            </div>
                            <div className="whitespace-pre-wrap text-sm">
                              {response.content}
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <Card>
                  <CardContent className="p-8 text-center">
                    <MessageSquare className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
                    <p className="text-lg font-medium">No responses yet</p>
                    <p className="text-sm text-muted-foreground">
                      Be the first to respond to this ticket
                    </p>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            {/* Actions Tab */}
            <TabsContent value="actions" className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Quick Actions</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <Button variant="outline" className="w-full justify-start">
                      <Reply className="h-4 w-4 mr-2" />
                      Reply to Customer
                    </Button>
                    <Button variant="outline" className="w-full justify-start">
                      <Edit className="h-4 w-4 mr-2" />
                      Add Internal Note
                    </Button>
                    <Button variant="outline" className="w-full justify-start">
                      <User className="h-4 w-4 mr-2" />
                      Reassign Ticket
                    </Button>
                    <Button variant="outline" className="w-full justify-start">
                      <Archive className="h-4 w-4 mr-2" />
                      Archive Ticket
                    </Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Status Management</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <Button variant="outline" className="w-full justify-start">
                      <Clock className="h-4 w-4 mr-2" />
                      Mark In Progress
                    </Button>
                    <Button variant="outline" className="w-full justify-start">
                      <CheckCircle className="h-4 w-4 mr-2" />
                      Mark Resolved
                    </Button>
                    <Button variant="outline" className="w-full justify-start">
                      <XCircle className="h-4 w-4 mr-2" />
                      Close Ticket
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Response Form Modal */}
      {showResponseForm && (
        <TicketResponseForm
          ticketId={ticket.id}
          ticketNumber={ticket.ticketNumber}
          onClose={() => setShowResponseForm(false)}
          onResponseAdded={handleResponseAdded}
        />
      )}
    </div>
  )
}
