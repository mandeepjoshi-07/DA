"use client"

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { useCache } from '@/contexts/CacheContext'
import { clearCacheOnPageChange } from '@/lib/utils/cache-utils'

interface PageCacheClearProps {
  pageName?: string
  enabled?: boolean
  delay?: number
  onCacheCleared?: () => void
  onCacheClearError?: (error: Error) => void
}

export default function PageCacheClear({
  pageName,
  enabled = true,
  delay = 0,
  onCacheCleared,
  onCacheClearError
}: PageCacheClearProps) {
  const pathname = usePathname()
  const { clearClientCache } = useCache()

  useEffect(() => {
    if (!enabled) return

    const currentPage = pageName || pathname.split('/').pop() || 'unknown'
    
    const clearCache = async () => {
      try {
        console.log(`🧹 PAGE CACHE: Clearing cache for page: ${currentPage}`)
        
        // Use utility function for consistent logging
        await clearCacheOnPageChange(currentPage)
        
        // Also clear client cache for immediate effect
        await clearClientCache()
        
         
        // Call success callback
        if (onCacheCleared) {
          onCacheCleared()
        }
      } catch (error) {
        console.error(`🧹 PAGE CACHE: Error clearing cache for page ${currentPage}:`, error)
        
        // Call error callback
        if (onCacheClearError) {
          onCacheClearError(error as Error)
        }
      }
    }

    if (delay > 0) {
      const timeoutId = setTimeout(clearCache, delay)
      return () => clearTimeout(timeoutId)
    } else {
      clearCache()
    }
  }, [enabled, pageName, pathname, delay, clearClientCache, onCacheCleared, onCacheClearError])

  return null // This component doesn't render anything
}
