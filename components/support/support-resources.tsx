"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { 
  ExternalLink, 
  BookOpen, 
  MessageSquare, 
  Phone, 
  Mail, 
  Video, 
  FileText, 
  Users, 
  Calendar,
  Clock,
  ArrowRight,
  Construction,
  HelpCircle,
  Lightbulb,
  Settings,
  Globe,
  Shield,
  Zap,
  X
} from "lucide-react"
import { toast } from "sonner"

interface SupportResource {
  id: string
  name: string
  description: string
  category: string
  url?: string
  status: "available" | "coming_soon" | "maintenance"
  estimatedLaunch?: string
  icon: React.ReactNode
}

interface SupportResourcesProps {
  onClose: () => void
}

const supportResources: SupportResource[] = [
  {
    id: "knowledge-base",
    name: "Knowledge Base",
    description: "Comprehensive documentation, tutorials, and FAQs for all features",
    category: "documentation",
    url: "https://help.ductarchitect.com",
    status: "available",
    icon: <BookOpen className="h-5 w-5" />
  },
  {
    id: "video-tutorials",
    name: "Video Tutorials",
    description: "Step-by-step video guides for common tasks and workflows",
    category: "learning",
    url: "https://tutorials.ductarchitect.com",
    status: "available",
    icon: <Video className="h-5 w-5" />
  },
  {
    id: "community-forum",
    name: "Community Forum",
    description: "Connect with other users, share tips, and get community support",
    category: "community",
    status: "coming_soon",
    estimatedLaunch: "Q1 2024",
    icon: <Users className="h-5 w-5" />
  },
  {
    id: "live-chat",
    name: "Live Chat Support",
    description: "Real-time chat with our support team during business hours",
    category: "support",
    status: "coming_soon",
    estimatedLaunch: "Q2 2024",
    icon: <MessageSquare className="h-5 w-5" />
  },
  {
    id: "phone-support",
    name: "Phone Support",
    description: "Direct phone support for urgent technical issues",
    category: "support",
    status: "coming_soon",
    estimatedLaunch: "Q2 2024",
    icon: <Phone className="h-5 w-5" />
  },
  {
    id: "email-support",
    name: "Email Support",
    description: "Send detailed inquiries and receive comprehensive responses",
    category: "support",
    url: "mailto:support@ductarchitect.com",
    status: "available",
    icon: <Mail className="h-5 w-5" />
  },
  {
    id: "api-documentation",
    name: "API Documentation",
    description: "Developer resources and API reference for integrations",
    category: "development",
    status: "coming_soon",
    estimatedLaunch: "Q3 2024",
    icon: <FileText className="h-5 w-5" />
  },
  {
    id: "training-programs",
    name: "Training Programs",
    description: "Structured learning paths and certification programs",
    category: "learning",
    status: "coming_soon",
    estimatedLaunch: "Q4 2024",
    icon: <Lightbulb className="h-5 w-5" />
  },
  {
    id: "webinars",
    name: "Webinars & Workshops",
    description: "Live online sessions and interactive workshops",
    category: "learning",
    status: "coming_soon",
    estimatedLaunch: "Q1 2025",
    icon: <Calendar className="h-5 w-5" />
  },
  {
    id: "status-page",
    name: "System Status",
    description: "Real-time system status and incident updates",
    category: "monitoring",
    status: "coming_soon",
    estimatedLaunch: "Q1 2024",
    icon: <Shield className="h-5 w-5" />
  },
  {
    id: "feature-requests",
    name: "Feature Request Portal",
    description: "Submit and vote on new feature ideas",
    category: "feedback",
    status: "coming_soon",
    estimatedLaunch: "Q2 2024",
    icon: <Zap className="h-5 w-5" />
  },
  {
    id: "integration-hub",
    name: "Integration Hub",
    description: "Third-party integrations and plugins marketplace",
    category: "development",
    status: "coming_soon",
    estimatedLaunch: "Q3 2024",
    icon: <Globe className="h-5 w-5" />
  }
]

export function SupportResources({ onClose }: SupportResourcesProps) {
  const [activeTab, setActiveTab] = useState("all")

  const handleResourceClick = (resource: SupportResource) => {
    if (resource.status === "available" && resource.url) {
      if (resource.url.startsWith("mailto:")) {
        window.location.href = resource.url
      } else {
        window.open(resource.url, "_blank", "noopener,noreferrer")
      }
    } else if (resource.status === "coming_soon") {
      toast.info(`${resource.name} is coming soon! Estimated launch: ${resource.estimatedLaunch}`)
    } else if (resource.status === "maintenance") {
      toast.warning(`${resource.name} is currently under maintenance`)
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "available":
        return <Badge className="bg-green-100 text-green-800">Available</Badge>
      case "coming_soon":
        return <Badge className="bg-blue-100 text-blue-800">Coming Soon</Badge>
      case "maintenance":
        return <Badge className="bg-yellow-100 text-yellow-800">Maintenance</Badge>
      default:
        return <Badge variant="outline">Unknown</Badge>
    }
  }

  const getCategoryColor = (category: string) => {
    switch (category) {
      case "documentation":
        return "bg-blue-50 border-blue-200"
      case "learning":
        return "bg-green-50 border-green-200"
      case "community":
        return "bg-purple-50 border-purple-200"
      case "support":
        return "bg-orange-50 border-orange-200"
      case "development":
        return "bg-indigo-50 border-indigo-200"
      case "feedback":
        return "bg-pink-50 border-pink-200"
      case "monitoring":
        return "bg-red-50 border-red-200"
      default:
        return "bg-gray-50 border-gray-200"
    }
  }

  const filteredResources = activeTab === "all" 
    ? supportResources 
    : supportResources.filter(resource => resource.category === activeTab)

  const categories = [
    { id: "all", name: "All Resources", count: supportResources.length },
    { id: "documentation", name: "Documentation", count: supportResources.filter(r => r.category === "documentation").length },
    { id: "learning", name: "Learning", count: supportResources.filter(r => r.category === "learning").length },
    { id: "community", name: "Community", count: supportResources.filter(r => r.category === "community").length },
    { id: "support", name: "Support", count: supportResources.filter(r => r.category === "support").length },
    { id: "development", name: "Development", count: supportResources.filter(r => r.category === "development").length },
    { id: "feedback", name: "Feedback", count: supportResources.filter(r => r.category === "feedback").length },
    { id: "monitoring", name: "Monitoring", count: supportResources.filter(r => r.category === "monitoring").length }
  ]

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <Card className="w-full max-w-6xl max-h-[90vh] overflow-y-auto">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <div>
            <CardTitle>Support Resources</CardTitle>
            <CardDescription>Access helpful resources, documentation, and support channels</CardDescription>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>
        
        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
            <TabsList className="grid w-full grid-cols-8">
              {categories.map((category) => (
                <TabsTrigger key={category.id} value={category.id} className="text-xs">
                  {category.name}
                  <Badge variant="secondary" className="ml-1 text-xs">
                    {category.count}
                  </Badge>
                </TabsTrigger>
              ))}
            </TabsList>

            <TabsContent value={activeTab} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredResources.map((resource) => (
                  <Card 
                    key={resource.id} 
                    className={`hover:shadow-md transition-all duration-200 cursor-pointer border-2 ${getCategoryColor(resource.category)}`}
                    onClick={() => handleResourceClick(resource)}
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="p-2 rounded-lg bg-white/80">
                            {resource.icon}
                          </div>
                          <div>
                            <CardTitle className="text-base">{resource.name}</CardTitle>
                            {getStatusBadge(resource.status)}
                          </div>
                        </div>
                        {resource.status === "available" && (
                          <ExternalLink className="h-4 w-4 text-muted-foreground" />
                        )}
                      </div>
                    </CardHeader>
                    
                    <CardContent className="pt-0">
                      <CardDescription className="text-sm mb-3">
                        {resource.description}
                      </CardDescription>
                      
                      {resource.status === "coming_soon" && resource.estimatedLaunch && (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          <span>Estimated: {resource.estimatedLaunch}</span>
                        </div>
                      )}
                      
                      {resource.status === "maintenance" && (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Construction className="h-3 w-3" />
                          <span>Under maintenance</span>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Coming Soon Section */}
              <div className="mt-8 p-6 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg border border-blue-200">
                <div className="text-center space-y-4">
                  <div className="flex items-center justify-center gap-2 text-blue-600">
                    <Construction className="h-8 w-8" />
                    <h3 className="text-xl font-semibold">More Resources Coming Soon!</h3>
                  </div>
                  <p className="text-blue-700 max-w-2xl mx-auto">
                    We're constantly expanding our support ecosystem to provide you with the best possible experience. 
                    Our team is working hard to bring you new learning resources, community features, and enhanced support channels.
                  </p>
                  <div className="flex items-center justify-center gap-4 text-sm text-blue-600">
                    <div className="flex items-center gap-1">
                      <Calendar className="h-4 w-4" />
                      <span>Regular updates</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Users className="h-4 w-4" />
                      <span>Community-driven</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Settings className="h-4 w-4" />
                      <span>User feedback</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Quick Actions */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="border-2 border-dashed border-gray-300 hover:border-gray-400 transition-colors">
                  <CardContent className="p-4 text-center">
                    <HelpCircle className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                    <h4 className="font-medium mb-1">Need Help?</h4>
                    <p className="text-sm text-muted-foreground mb-3">
                      Can't find what you're looking for?
                    </p>
                    <Button variant="outline" size="sm" className="w-full">
                      Contact Support
                    </Button>
                  </CardContent>
                </Card>

                <Card className="border-2 border-dashed border-gray-300 hover:border-gray-400 transition-colors">
                  <CardContent className="p-4 text-center">
                    <Lightbulb className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                    <h4 className="font-medium mb-1">Suggest a Resource</h4>
                    <p className="text-sm text-muted-foreground mb-3">
                      Have an idea for a new resource?
                    </p>
                    <Button variant="outline" size="sm" className="w-full">
                      Submit Idea
                    </Button>
                  </CardContent>
                </Card>

                <Card className="border-2 border-dashed border-gray-300 hover:border-gray-400 transition-colors">
                  <CardContent className="p-4 text-center">
                    <BookOpen className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                    <h4 className="font-medium mb-1">Documentation</h4>
                    <p className="text-sm text-muted-foreground mb-3">
                      Browse our comprehensive guides
                    </p>
                    <Button variant="outline" size="sm" className="w-full">
                      View Docs
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}
