"use client"

import { useEffect } from "react"
import { toast } from "sonner"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { 
  AlertTriangle, 
  RefreshCw, 
  Home, 
  ArrowLeft,
  Bug,
  HelpCircle,
  Mail
} from "lucide-react"

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    // Log the error to an error reporting service
    console.error("Dashboard Error:", error)
  }, [error])

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      {/* Header */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center justify-center w-20 h-20 bg-red-100 dark:bg-red-900/20 rounded-full mb-4">
          <AlertTriangle className="h-10 w-10 text-red-600 dark:text-red-400" />
        </div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
          Something went wrong
        </h1>
        <p className="text-lg text-muted-foreground max-w-md mx-auto">
          An error occurred while loading this dashboard page. We've been notified and are working on a fix.
        </p>
      </div>

      {/* Error Alert */}
      <Alert className="mb-6 border-red-200 dark:border-red-800">
        <Bug className="h-4 w-4" />
        <AlertDescription>
          <strong>Error:</strong> {error.message || "An unexpected error occurred"}
          {error.digest && (
            <div className="mt-1 text-sm text-muted-foreground">
              Error ID: {error.digest}
            </div>
          )}
        </AlertDescription>
      </Alert>

      {/* Main Actions */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle>What would you like to do?</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Button 
              onClick={reset} 
              size="lg" 
              className="h-auto p-4 flex flex-col gap-2"
              variant="default"
            >
              <RefreshCw className="h-6 w-6" />
              <span className="font-medium">Try Again</span>
              <span className="text-xs opacity-80">Reload this page</span>
            </Button>
            
            <Button 
              size="lg" 
              className="h-auto p-4 flex flex-col gap-2" 
              variant="outline"
              onClick={() => window.location.href = '/dashboard'}
            >
              <Home className="h-6 w-6" />
              <span className="font-medium">Dashboard Home</span>
              <span className="text-xs opacity-80">Go to main dashboard</span>
            </Button>
            
            <Button 
              size="lg" 
              className="h-auto p-4 flex flex-col gap-2" 
              variant="outline"
              onClick={() => window.location.href = '/projects'}
            >
              <ArrowLeft className="h-6 w-6 rotate-180" />
              <span className="font-medium">View Projects</span>
              <span className="text-xs opacity-80">Access your projects</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Help and Support */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <HelpCircle className="h-5 w-5" />
              Need Help?
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              If this error persists, here are some things you can try:
            </p>
            <ul className="text-sm space-y-2">
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 bg-primary rounded-full mt-2 flex-shrink-0" />
                <span>Refresh the page or try again later</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 bg-primary rounded-full mt-2 flex-shrink-0" />
                <span>Clear your browser cache and cookies</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 bg-primary rounded-full mt-2 flex-shrink-0" />
                <span>Check your internet connection</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 bg-primary rounded-full mt-2 flex-shrink-0" />
                <span>Try using a different browser</span>
              </li>
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Mail className="h-5 w-5" />
              Report Issue
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Help us improve by reporting this error:
            </p>
            <div className="space-y-3">
              <Button 
                variant="outline" 
                size="sm" 
                className="w-full justify-start"
                onClick={() => {
                  const subject = encodeURIComponent(`Error Report - ${error.message || 'Unknown Error'}`)
                  const body = encodeURIComponent(`
Error Details:
- Message: ${error.message || 'Unknown error'}
- Stack: ${error.stack || 'No stack trace available'}
- Digest: ${error.digest || 'No digest available'}
- Timestamp: ${new Date().toISOString()}
- URL: ${window.location.href}
- User Agent: ${navigator.userAgent}

Please describe what you were doing when this error occurred:
                  `)
                  window.open(`mailto:support@ductarchitect.com?subject=${subject}&body=${body}`)
                }}
              >
                <Mail className="h-4 w-4 mr-2" />
                Send Error Report
              </Button>
              <Button 
                variant="ghost" 
                size="sm" 
                className="w-full justify-start"
                onClick={() => {
                  const errorDetails = `Error: ${error.message || 'Unknown error'}
ID: ${error.digest || 'No digest available'}
Timestamp: ${new Date().toISOString()}
URL: ${window.location.href}`
                  navigator.clipboard.writeText(errorDetails).then(() => {
                    toast.success('Error details copied to clipboard')
                  }).catch(() => {
                    toast.error('Failed to copy to clipboard')
                  })
                }}
              >
                <Bug className="h-4 w-4 mr-2" />
                Copy Error Details
              </Button>
              <div className="text-xs text-muted-foreground">
                <p>Include error details:</p>
                <code className="block mt-1 p-2 bg-muted rounded text-xs">
                  {error.message}
                  {error.digest && <><br />ID: {error.digest}</>}
                </code>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Technical Details */}
      {process.env.NODE_ENV === 'development' && (
        <Card className="border-yellow-200 dark:border-yellow-800">
          <CardHeader>
            <CardTitle className="text-yellow-800 dark:text-yellow-200">
              Development Details
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              <div>
                <strong>Error Message:</strong> {error.message}
              </div>
              {error.digest && (
                <div>
                  <strong>Error Digest:</strong> {error.digest}
                </div>
              )}
              <div>
                <strong>Stack Trace:</strong>
                <pre className="mt-2 p-3 bg-muted rounded text-xs overflow-auto max-h-40">
                  {error.stack}
                </pre>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Footer */}
      <div className="mt-8 text-center text-sm text-muted-foreground">
        <p>Error occurred at {new Date().toLocaleString()}</p>
      </div>
    </div>
  )
}
