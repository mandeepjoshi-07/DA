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
  Plus, 
  Edit, 
  Trash2, 
  Copy, 
  Save, 
  X, 
  Loader2,
  MessageSquare,
  AlertCircle,
  CheckCircle,
  HelpCircle,
  CreditCard,
  Star,
  Bug
} from "lucide-react"
import { useFormatting } from "@/lib/hooks/use-formatting"

interface QuickResponseTemplate {
  id: string
  name: string
  content: string
  category: string
  isDefault: boolean
  createdAt: string
  updatedAt: string
}

interface QuickResponseTemplatesProps {
  onSelectTemplate: (template: QuickResponseTemplate) => void
  onClose: () => void
}

const defaultTemplates: Omit<QuickResponseTemplate, 'id' | 'createdAt' | 'updatedAt'>[] = [
  {
    name: "Login Issues",
    content: "Thank you for contacting support regarding your login issue. I understand this can be frustrating. Let me help you resolve this.\n\nTo assist you better, please provide:\n1. The exact error message you're seeing\n2. Your browser and operating system\n3. Whether this happens on all devices\n\nIn the meantime, try these steps:\n1. Clear your browser cache and cookies\n2. Ensure you're using the correct email address\n3. Try resetting your password\n\nIf the issue persists, I'll escalate this to our technical team.",
    category: "technical",
    isDefault: true
  },
  {
    name: "Billing Questions",
    content: "Thank you for your inquiry about your billing. I'd be happy to help clarify any questions you have.\n\nTo better assist you, please provide:\n1. Your account number or email\n2. The specific billing question or concern\n3. Any relevant invoice numbers\n\nCommon billing topics include:\n- Subscription plan changes\n- Payment method updates\n- Invoice explanations\n- Refund requests\n\nI'll review your account and get back to you with detailed information.",
    category: "billing",
    isDefault: true
  },
  {
    name: "Feature Request",
    content: "Thank you for your feature request! We appreciate you taking the time to share your ideas for improving our platform.\n\nTo help us evaluate your request, please provide:\n1. A detailed description of the feature\n2. How this would benefit your workflow\n3. Any specific use cases or examples\n4. Priority level (nice-to-have vs. critical)\n\nWe review all feature requests and will add this to our product roadmap for consideration. We'll keep you updated on any progress.",
    category: "feature_request",
    isDefault: true
  },
  {
    name: "Bug Report",
    content: "Thank you for reporting this issue. We take all bug reports seriously and will investigate this promptly.\n\nTo help us reproduce and fix the issue, please provide:\n1. Steps to reproduce the problem\n2. Expected vs. actual behavior\n3. Screenshots or screen recordings if possible\n4. Your browser, operating system, and device\n5. When this issue first occurred\n\nWe'll investigate and get back to you with updates. If this is a critical issue affecting your work, please let us know the urgency level.",
    category: "bug_report",
    isDefault: true
  },
  {
    name: "General Inquiry",
    content: "Thank you for contacting our support team. I'm here to help you with any questions or concerns you may have.\n\nTo provide you with the best assistance, please let me know:\n1. What specific help you need\n2. Any relevant context or background\n3. Your preferred contact method for follow-up\n\nI'll do my best to address your inquiry promptly. If I need to escalate this to a specialist, I'll let you know and ensure a smooth handoff.",
    category: "general",
    isDefault: true
  }
]

export function QuickResponseTemplates({ onSelectTemplate, onClose }: QuickResponseTemplatesProps) {
  const { formatDate } = useFormatting()
  const [templates, setTemplates] = useState<QuickResponseTemplate[]>([])
  const [activeTab, setActiveTab] = useState("templates")
  const [isEditing, setIsEditing] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<QuickResponseTemplate | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")

  useEffect(() => {
    loadTemplates()
  }, [])

  const loadTemplates = async () => {
    try {
      setIsLoading(true)
      // In a real app, you'd fetch from an API
      // For now, we'll use localStorage or default templates
      const savedTemplates = localStorage.getItem('quickResponseTemplates')
      if (savedTemplates) {
        setTemplates(JSON.parse(savedTemplates))
      } else {
        // Initialize with default templates
        const initialTemplates = defaultTemplates.map((template, index) => ({
          ...template,
          id: `default-${index}`,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }))
        setTemplates(initialTemplates)
        localStorage.setItem('quickResponseTemplates', JSON.stringify(initialTemplates))
      }
    } catch (error) {
      console.error("Error loading templates:", error)
      toast.error("Failed to load templates")
    } finally {
      setIsLoading(false)
    }
  }

  const saveTemplates = (newTemplates: QuickResponseTemplate[]) => {
    localStorage.setItem('quickResponseTemplates', JSON.stringify(newTemplates))
    setTemplates(newTemplates)
  }

  const handleCreateTemplate = () => {
    const newTemplate: QuickResponseTemplate = {
      id: `custom-${Date.now()}`,
      name: "",
      content: "",
      category: "general",
      isDefault: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }
    setEditingTemplate(newTemplate)
    setIsEditing(true)
  }

  const handleEditTemplate = (template: QuickResponseTemplate) => {
    setEditingTemplate({ ...template })
    setIsEditing(true)
  }

  const handleDeleteTemplate = (templateId: string) => {
    if (confirm("Are you sure you want to delete this template?")) {
      const newTemplates = templates.filter(t => t.id !== templateId)
      saveTemplates(newTemplates)
      toast.success("Template deleted successfully")
    }
  }

  const handleSaveTemplate = () => {
    if (!editingTemplate || !editingTemplate.name.trim() || !editingTemplate.content.trim()) {
      toast.error("Please fill in all required fields")
      return
    }

    const updatedTemplate = {
      ...editingTemplate,
      updatedAt: new Date().toISOString()
    }

    let newTemplates: QuickResponseTemplate[]
    if (templates.find(t => t.id === editingTemplate.id)) {
      // Update existing template
      newTemplates = templates.map(t => 
        t.id === editingTemplate.id ? updatedTemplate : t
      )
    } else {
      // Add new template
      newTemplates = [...templates, updatedTemplate]
    }

    saveTemplates(newTemplates)
    setIsEditing(false)
    setEditingTemplate(null)
    toast.success("Template saved successfully")
  }

  const handleCopyTemplate = (template: QuickResponseTemplate) => {
    navigator.clipboard.writeText(template.content)
    toast.success("Template content copied to clipboard")
  }

  const filteredTemplates = templates.filter(template =>
    template.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    template.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
    template.category.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case "technical":
        return <AlertCircle className="h-4 w-4" />
      case "billing":
        return <CreditCard className="h-4 w-4" />
      case "feature_request":
        return <Star className="h-4 w-4" />
      case "bug_report":
        return <Bug className="h-4 w-4" />
      case "general":
        return <HelpCircle className="h-4 w-4" />
      default:
        return <MessageSquare className="h-4 w-4" />
    }
  }

  const getCategoryColor = (category: string) => {
    switch (category) {
      case "technical":
        return "bg-blue-100 text-blue-800"
      case "billing":
        return "bg-green-100 text-green-800"
      case "feature_request":
        return "bg-purple-100 text-purple-800"
      case "bug_report":
        return "bg-red-100 text-red-800"
      case "general":
        return "bg-gray-100 text-gray-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  if (isEditing && editingTemplate) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
        <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
            <div>
              <CardTitle>
                {editingTemplate.id.startsWith('default-') ? 'Edit Template' : 'Create Template'}
              </CardTitle>
              <CardDescription>
                {editingTemplate.id.startsWith('default-') 
                  ? 'Customize this template for your needs' 
                  : 'Create a new quick response template'
                }
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setIsEditing(false)}>
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>
          
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="templateName">Template Name <span className="text-red-500">*</span></Label>
              <Input
                id="templateName"
                value={editingTemplate.name}
                onChange={(e) => setEditingTemplate({
                  ...editingTemplate,
                  name: e.target.value
                })}
                placeholder="Enter template name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="templateCategory">Category</Label>
              <select 
                value={editingTemplate?.category || "general"} 
                onChange={(e) => setEditingTemplate({
                  ...editingTemplate,
                  category: e.target.value
                })}
                className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="general">General</option>
                <option value="technical">Technical</option>
                <option value="billing">Billing</option>
                <option value="feature_request">Feature Request</option>
                <option value="bug_report">Bug Report</option>
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="templateContent">Template Content <span className="text-red-500">*</span></Label>
              <Textarea
                id="templateContent"
                value={editingTemplate.content}
                onChange={(e) => setEditingTemplate({
                  ...editingTemplate,
                  content: e.target.value
                })}
                placeholder="Enter your template content. Use placeholders like {customerName} for personalization."
                rows={8}
              />
              <p className="text-xs text-muted-foreground">
                Tip: Use placeholders like {"{customerName}"}, {"{issueType}"}, {"{companyName}"} for personalization
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t">
              <Button variant="outline" onClick={() => setIsEditing(false)}>
                Cancel
              </Button>
              <Button onClick={handleSaveTemplate}>
                <Save className="h-4 w-4 mr-2" />
                Save Template
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <Card className="w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <div>
            <CardTitle>Quick Response Templates</CardTitle>
            <CardDescription>Select a template to use in your response</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={handleCreateTemplate}>
              <Plus className="h-4 w-4 mr-2" />
              New Template
            </Button>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        
        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="templates">All Templates</TabsTrigger>
              <TabsTrigger value="categories">By Category</TabsTrigger>
            </TabsList>

            <TabsContent value="templates" className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="search">Search Templates</Label>
                <Input
                  id="search"
                  placeholder="Search by name, content, or category..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : filteredTemplates.length > 0 ? (
                <div className="grid gap-3">
                  {filteredTemplates.map((template) => (
                    <Card key={template.id} className="hover:shadow-md transition-shadow">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between">
                          <div className="flex-1 space-y-2">
                            <div className="flex items-center gap-2">
                              <h4 className="font-medium">{template.name}</h4>
                              <Badge className={getCategoryColor(template.category)}>
                                {template.category.replace("_", " ")}
                              </Badge>
                              {template.isDefault && (
                                <Badge variant="outline">Default</Badge>
                              )}
                            </div>
                            <p className="text-sm text-muted-foreground line-clamp-2">
                              {template.content}
                            </p>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <span>Updated: {formatDate(template.updatedAt)}</span>
                            </div>
                          </div>
                          
                          <div className="flex items-center gap-2 ml-4">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => onSelectTemplate(template)}
                            >
                              <MessageSquare className="h-4 w-4 mr-2" />
                              Use
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleCopyTemplate(template)}
                            >
                              <Copy className="h-4 w-4" />
                            </Button>
                            {!template.isDefault && (
                              <>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleEditTemplate(template)}
                                >
                                  <Edit className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleDeleteTemplate(template.id)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <MessageSquare className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
                  <p className="text-lg font-medium">No templates found</p>
                  <p className="text-sm text-muted-foreground">
                    {searchQuery ? "Try adjusting your search criteria" : "Create your first template to get started"}
                  </p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="categories" className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {["general", "technical", "billing", "feature_request", "bug_report"].map((category) => {
                  const categoryTemplates = templates.filter(t => t.category === category)
                  return (
                    <Card key={category}>
                      <CardHeader className="pb-3">
                        <CardTitle className="flex items-center gap-2 text-lg">
                          {getCategoryIcon(category)}
                          {category.replace("_", " ").replace(/\b\w/g, l => l.toUpperCase())}
                          <Badge variant="outline">{categoryTemplates.length}</Badge>
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2">
                        {categoryTemplates.length > 0 ? (
                          categoryTemplates.map((template) => (
                            <Button
                              key={template.id}
                              variant="outline"
                              className="w-full justify-start h-auto p-3"
                              onClick={() => onSelectTemplate(template)}
                            >
                              <div className="text-left">
                                <div className="font-medium">{template.name}</div>
                                <div className="text-xs text-muted-foreground line-clamp-2 mt-1">
                                  {template.content}
                                </div>
                              </div>
                            </Button>
                          ))
                        ) : (
                          <p className="text-sm text-muted-foreground text-center py-4">
                            No templates in this category
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}
