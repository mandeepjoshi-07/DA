"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import {
  X,
  Loader2,
  MessageSquare,
  FileText,
  Eye,
  EyeOff,
  Copy,
  ExternalLink
} from "lucide-react"
import { toast } from "sonner"
import { supportService, type AddResponseData } from "@/lib/services/support.service"
import { QuickResponseTemplates } from "./quick-response-templates"

interface TicketResponseFormProps {
  ticketId: string
  ticketNumber: string
  onClose: () => void
  onResponseAdded: () => void
}

export function TicketResponseForm({ ticketId, ticketNumber, onClose, onResponseAdded }: TicketResponseFormProps) {
  const [content, setContent] = useState("")
  const [status, setStatus] = useState("")
  const [isInternalNote, setIsInternalNote] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showTemplates, setShowTemplates] = useState(false)
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null)

  const handleSubmit = async () => {
    if (!content.trim()) {
      toast.error("Please enter a response")
      return
    }

    try {
      setIsSubmitting(true)
      const responseData: AddResponseData = {
        content: content.trim(),
        isInternalNote,
      }

      if (status) {
        responseData.status = status
      }

      const response = await supportService.addResponse(ticketId, responseData)

      if (response.success) {
        toast.success("Response added successfully")
        onResponseAdded()
        onClose()
      } else {
        toast.error(response.error || "Failed to add response")
      }
    } catch (error) {
      console.error("Error adding response:", error)
      toast.error("Failed to add response")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleTemplateSelected = (template: any) => {
    setContent(template.content)
    setSelectedTemplate(template.name)
    setShowTemplates(false)
    toast.success(`Template "${template.name}" applied`)
  }

  const handleCopyTemplate = () => {
    if (selectedTemplate) {
      navigator.clipboard.writeText(content)
      toast.success("Response content copied to clipboard")
    }
  }

  const getStatusOptions = () => {
    return [
      { value: "-", label: "No Change" },
      { value: "open", label: "Open" },
      { value: "in_progress", label: "In Progress" },
      { value: "resolved", label: "Resolved" },
      { value: "closed", label: "Closed" },
    ]
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <div>
            <CardTitle>Add Response to Ticket {ticketNumber}</CardTitle>
            <CardDescription>
              {isInternalNote ? "Add an internal note (visible only to staff)" : "Add a response to the customer"}
            </CardDescription>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Template Selection */}
          <div className="space-y-2">
            <Label>Quick Response Template</Label>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowTemplates(true)}
                className="flex-1 justify-start"
              >
                <FileText className="h-4 w-4 mr-2" />
                {selectedTemplate ? `Using: ${selectedTemplate}` : "Select Template"}
              </Button>
              {selectedTemplate && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopyTemplate}
                >
                  <Copy className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>

          {/* Response Content */}
          <div className="space-y-2">
            <Label htmlFor="content">
              {isInternalNote ? "Internal Note" : "Response Content"} *
            </Label>
            <Textarea
              id="content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={
                isInternalNote
                  ? "Enter internal note for staff members..."
                  : "Enter your response to the customer..."
              }
              rows={6}
            />
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{content.length} characters</span>
              <span>Max: 2000 characters</span>
            </div>
          </div>

          {/* Options Row */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="status">Update Status (Optional)</Label>
              <select
                id="status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-2 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">No change</option>
                {getStatusOptions().map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>


            <div className="space-y-2">
              <Label>Response Type</Label>
              <div className="flex items-center space-x-2">
                <Switch
                  id="internal-note"
                  checked={isInternalNote}
                  onCheckedChange={setIsInternalNote}
                />
                <Label htmlFor="internal-note">
                  Internal Note (Staff Only)
                </Label>
              </div>
              <p className="text-xs text-muted-foreground">
                {isInternalNote
                  ? "This note will only be visible to support staff"
                  : "This response will be visible to the customer"
                }
              </p>
            </div>
          </div>

          {/* Preview */}
          {content && (
            <div className="space-y-2">
              <Label>Response Preview</Label>
              <div className="p-4 border rounded-lg bg-muted/50">
                <div className="flex items-center gap-2 mb-2">
                  <Badge variant="outline">
                    {isInternalNote ? "Internal Note" : "Customer Response"}
                  </Badge>
                  {status && (
                    <Badge variant="outline">
                      Status: {status.replace("_", " ")}
                    </Badge>
                  )}
                </div>
                <div className="whitespace-pre-wrap text-sm">{content}</div>
              </div>
            </div>
          )}

          {/* Form Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              onClick={handleSubmit}
              disabled={isSubmitting || !content.trim()}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Adding...
                </>
              ) : (
                <>
                  <MessageSquare className="h-4 w-4 mr-2" />
                  {isInternalNote ? "Add Note" : "Add Response"}
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Quick Response Templates Modal */}
      {showTemplates && (
        <QuickResponseTemplates
          onSelectTemplate={handleTemplateSelected}
          onClose={() => setShowTemplates(false)}
        />
      )}
    </div>
  )
}
