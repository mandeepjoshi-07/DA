"use client"

import { useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ServerCrash, RefreshCw, Home } from "lucide-react"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    // Log the error to an error reporting service
    console.error("Global Error:", error)
  }, [error])

  return (
    <html>
      <body>
        <div className="min-h-screen bg-gradient-to-br from-red-50 via-white to-orange-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 flex items-center justify-center p-4">
          <div className="max-w-2xl mx-auto text-center">
            {/* Error Icon */}
            <div className="mb-8">
              <div className="inline-flex items-center justify-center w-24 h-24 bg-red-100 dark:bg-red-900/20 rounded-full">
                <ServerCrash className="h-12 w-12 text-red-600 dark:text-red-400" />
              </div>
            </div>

            {/* Content Card */}
            <Card className="shadow-lg border-0 bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-2xl font-bold text-gray-900 dark:text-white">
                  Server Error
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                <p className="text-lg text-gray-600 dark:text-gray-300 mb-6 max-w-md mx-auto">
                  We're experiencing technical difficulties. Our team has been notified and is working on a fix.
                </p>

                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
                  <Button 
                    onClick={reset} 
                    size="lg" 
                    className="min-w-[140px] bg-red-600 hover:bg-red-700"
                  >
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Try Again
                  </Button>
                  
                  <Button asChild variant="outline" size="lg" className="min-w-[140px]">
                    <a href="/" className="flex items-center gap-2">
                      <Home className="h-4 w-4" />
                      Go Home
                    </a>
                  </Button>
                </div>

                {/* Error ID */}
                {error.digest && (
                  <div className="mt-6 p-3 bg-gray-100 dark:bg-gray-800 rounded-lg">
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      Error ID: <code className="font-mono">{error.digest}</code>
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">
                      Please include this ID when reporting the issue
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Footer */}
            <div className="mt-8 text-sm text-gray-500 dark:text-gray-400">
              <p>We apologize for the inconvenience</p>
            </div>
          </div>
        </div>
      </body>
    </html>
  )
}
