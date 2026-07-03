"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { 
  Construction, 
  Calendar, 
  Users, 
  Lightbulb, 
  ArrowLeft,
  Clock,
  Star,
  MessageSquare
} from "lucide-react"

interface ComingSoonPageProps {
  feature: string
  description: string
  estimatedLaunch: string
  onBack: () => void
}

export function ComingSoonPage({ feature, description, estimatedLaunch, onBack }: ComingSoonPageProps) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <Card className="w-full max-w-2xl">
        <CardHeader className="text-center pb-4">
          <div className="flex items-center justify-center mb-4">
            <Construction className="h-16 w-16 text-blue-600" />
          </div>
          <CardTitle className="text-2xl">Coming Soon!</CardTitle>
          <CardDescription className="text-lg">
            {feature} is currently under development
          </CardDescription>
        </CardHeader>
        
        <CardContent className="space-y-6">
          <div className="text-center space-y-4">
            <p className="text-muted-foreground">
              {description}
            </p>
            
            <div className="flex items-center justify-center gap-2">
              <Clock className="h-4 w-4 text-blue-600" />
              <span className="font-medium">Estimated Launch: {estimatedLaunch}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="border-2 border-dashed border-blue-200 bg-blue-50/50">
              <CardContent className="p-4 text-center">
                <Users className="h-8 w-8 mx-auto mb-2 text-blue-600" />
                <h4 className="font-medium text-sm">User Feedback</h4>
                <p className="text-xs text-muted-foreground">
                  We're listening to your needs
                </p>
              </CardContent>
            </Card>

            <Card className="border-2 border-dashed border-green-200 bg-green-50/50">
              <CardContent className="p-4 text-center">
                <Lightbulb className="h-8 w-8 mx-auto mb-2 text-green-600" />
                <h4 className="font-medium text-sm">Innovation</h4>
                <p className="text-xs text-muted-foreground">
                  Building the best experience
                </p>
              </CardContent>
            </Card>

            <Card className="border-2 border-dashed border-purple-200 bg-purple-50/50">
              <CardContent className="p-4 text-center">
                <Star className="h-8 w-8 mx-auto mb-2 text-purple-600" />
                <h4 className="font-medium text-sm">Quality</h4>
                <p className="text-xs text-muted-foreground">
                  Ensuring excellence
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-lg border border-blue-200">
            <div className="text-center space-y-3">
              <h4 className="font-medium text-blue-900">Stay Updated</h4>
              <p className="text-sm text-blue-700">
                We'll notify you when this feature is ready. In the meantime, 
                feel free to explore our other available resources.
              </p>
              <div className="flex items-center justify-center gap-4 text-xs text-blue-600">
                <div className="flex items-center gap-1">
                  <MessageSquare className="h-3 w-3" />
                  <span>Email notifications</span>
                </div>
                <div className="flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  <span>Progress updates</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center gap-3 pt-4">
            <Button variant="outline" onClick={onBack}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Go Back
            </Button>
            <Button>
              <MessageSquare className="h-4 w-4 mr-2" />
              Get Notified
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
