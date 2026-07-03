"use client"

import { useState, useEffect } from 'react'
import { useCache } from '@/contexts/CacheContext'
import { Badge } from '@/components/ui/badge'
import { RefreshCw, CheckCircle, XCircle } from 'lucide-react'

interface CacheClearingIndicatorProps {
  show?: boolean
  position?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left'
  autoHide?: boolean
  hideDelay?: number
}

export default function CacheClearingIndicator({
  show = true,
  position = 'top-right',
  autoHide = true,
  hideDelay = 3000
}: CacheClearingIndicatorProps) {
  const { isClearing, lastCleared, clearLogs } = useCache()
  const [isVisible, setIsVisible] = useState(false)
  const [status, setStatus] = useState<'idle' | 'clearing' | 'success' | 'error'>('idle')

  useEffect(() => {
    if (isClearing) {
      setStatus('clearing')
      setIsVisible(true)
    } else if (lastCleared) {
      setStatus('success')
      setIsVisible(true)
      
      if (autoHide) {
        const timer = setTimeout(() => {
          setIsVisible(false)
        }, hideDelay)
        
        return () => clearTimeout(timer)
      }
    }
  }, [isClearing, lastCleared, autoHide, hideDelay])

  useEffect(() => {
    // Check for errors in recent logs
    const recentLogs = clearLogs.slice(-5)
    const hasError = recentLogs.some(log => 
      log.toLowerCase().includes('error') || log.toLowerCase().includes('failed')
    )
    
    if (hasError && !isClearing) {
      setStatus('error')
      setIsVisible(true)
      
      if (autoHide) {
        const timer = setTimeout(() => {
          setIsVisible(false)
        }, hideDelay)
        
        return () => clearTimeout(timer)
      }
    }
  }, [clearLogs, isClearing, autoHide, hideDelay])

  if (!show || !isVisible) return null

  const getPositionClasses = () => {
    switch (position) {
      case 'top-right':
        return 'top-4 right-4'
      case 'top-left':
        return 'top-4 left-4'
      case 'bottom-right':
        return 'bottom-4 right-4'
      case 'bottom-left':
        return 'bottom-4 left-4'
      default:
        return 'top-4 right-4'
    }
  }

  const getStatusIcon = () => {
    switch (status) {
      case 'clearing':
        return <RefreshCw className="h-3 w-3 animate-spin text-blue-500" />
      case 'success':
        return <CheckCircle className="h-3 w-3 text-green-500" />
      case 'error':
        return <XCircle className="h-3 w-3 text-red-500" />
      default:
        return null
    }
  }

  const getStatusText = () => {
    switch (status) {
      case 'clearing':
        return 'Clearing cache...'
      case 'success':
        return 'Cache cleared successfully'
      case 'error':
        return 'Cache clear failed'
      default:
        return ''
    }
  }

  const getStatusColor = () => {
    switch (status) {
      case 'clearing':
        return 'bg-blue-50 border-blue-200 text-blue-800'
      case 'success':
        return 'bg-green-50 border-green-200 text-green-800'
      case 'error':
        return 'bg-red-50 border-red-200 text-red-800'
      default:
        return 'bg-gray-50 border-gray-200 text-gray-800'
    }
  }

  return (
    <div className={`fixed ${getPositionClasses()} z-50 transition-all duration-300`}>
      <Badge 
        variant="outline" 
        className={`flex items-center gap-2 px-3 py-2 shadow-lg ${getStatusColor()}`}
      >
        {getStatusIcon()}
        <span className="text-sm font-medium">{getStatusText()}</span>
      </Badge>
    </div>
  )
}
