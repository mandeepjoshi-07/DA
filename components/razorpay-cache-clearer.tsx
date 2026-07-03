"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Trash2, RefreshCw, CheckCircle } from "lucide-react"
import { clearRazorpayCache, clearRazorpayStorage, reloadRazorpayScript } from "@/lib/razorpay-script"

interface RazorpayCacheClearerProps {
  onClear?: () => void
  showDetails?: boolean
}

export function RazorpayCacheClearer({ onClear, showDetails = false }: RazorpayCacheClearerProps) {
  const [isClearing, setIsClearing] = useState(false)
  const [lastCleared, setLastCleared] = useState<Date | null>(null)
  const [clearStatus, setClearStatus] = useState<'idle' | 'success' | 'error'>('idle')

  const handleClearCache = async () => {
    try {
      setIsClearing(true)
      setClearStatus('idle')

      console.log('🧹 Manual Razorpay cache clear initiated...')
      
      // Clear all Razorpay-related data
      clearRazorpayCache()
      
      // Reload the script
      const reloaded = await reloadRazorpayScript()
      
      if (reloaded) {
        setClearStatus('success')
        setLastCleared(new Date())
        console.log('✅ Razorpay cache cleared successfully')
      } else {
        setClearStatus('error')
        console.error('❌ Failed to reload Razorpay script')
      }

      onClear?.()
    } catch (error) {
      console.error('Error clearing Razorpay cache:', error)
      setClearStatus('error')
    } finally {
      setIsClearing(false)
    }
  }

  const handleClearStorageOnly = () => {
    try {
      clearRazorpayStorage()
      setLastCleared(new Date())
      setClearStatus('success')
      console.log('✅ Razorpay storage cleared')
    } catch (error) {
      console.error('Error clearing Razorpay storage:', error)
      setClearStatus('error')
    }
  }

  if (!showDetails) {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={handleClearCache}
        disabled={isClearing}
        className="gap-2"
      >
        {isClearing ? (
          <RefreshCw className="h-4 w-4 animate-spin" />
        ) : (
          <Trash2 className="h-4 w-4" />
        )}
        {isClearing ? 'Clearing...' : 'Clear Razorpay Cache'}
      </Button>
    )
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Trash2 className="h-5 w-5" />
          Razorpay Cache Cleaner
        </CardTitle>
        <CardDescription>
          Clear all Razorpay-related cache, storage, and cookies for fresh checkout data
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {clearStatus === 'success' && (
          <Alert>
            <CheckCircle className="h-4 w-4" />
            <AlertDescription>
              Cache cleared successfully! {lastCleared && `Last cleared: ${lastCleared.toLocaleTimeString()}`}
            </AlertDescription>
          </Alert>
        )}

        {clearStatus === 'error' && (
          <Alert variant="destructive">
            <AlertDescription>
              Failed to clear cache. Check console for details.
            </AlertDescription>
          </Alert>
        )}

        <div className="space-y-2">
          <Button
            onClick={handleClearCache}
            disabled={isClearing}
            className="w-full gap-2"
          >
            {isClearing ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
            {isClearing ? 'Clearing All Cache...' : 'Clear All Razorpay Data'}
          </Button>

          <Button
            variant="outline"
            onClick={handleClearStorageOnly}
            className="w-full gap-2"
          >
            <Trash2 className="h-4 w-4" />
            Clear Storage Only
          </Button>
        </div>

        <div className="text-xs text-gray-500 space-y-1">
          <p><strong>Clears:</strong></p>
          <ul className="list-disc list-inside space-y-1">
            <li>localStorage items</li>
            <li>sessionStorage items</li>
            <li>Razorpay cookies</li>
            <li>Browser cache</li>
            <li>Global Razorpay variables</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  )
}
