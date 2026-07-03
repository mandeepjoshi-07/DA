"use client"

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { useCache } from '@/contexts/CacheContext'
import { clearCacheOnPageChange } from '@/lib/utils/cache-utils'

interface AutoCacheClearOptions {
  enabled?: boolean
  clearOnRouteChange?: boolean
  clearOnMount?: boolean
  excludePages?: string[]
  includePages?: string[]
  delay?: number
}

export function useAutoCacheClear(options: AutoCacheClearOptions = {}) {
  const {
    enabled = true,
    clearOnRouteChange = true,
    clearOnMount = true,
    excludePages = [],
    includePages = [],
    delay = 0
  } = options

  const pathname = usePathname()
  const { clearClientCache } = useCache()
  const lastPathname = useRef<string | null>(null)
  const isInitialMount = useRef(true)

  useEffect(() => {
    if (!enabled) return

    const currentPage = pathname.split('/').pop() || 'home'
    const shouldExclude = excludePages.length > 0 && excludePages.some(page =>
      pathname.includes(page)
    )
    const shouldInclude = includePages.length === 0 || includePages.some(page =>
      pathname.includes(page)
    )

    // Skip if page is excluded
    if (shouldExclude) {
       return
    }

    // Skip if page is not in include list (when includePages is specified)
    if (includePages.length > 0 && !shouldInclude) {
       return
    }

    const clearCache = async () => {
      try {
 
        // Use utility function for consistent logging
        await clearCacheOnPageChange(currentPage)

        // Also clear client cache for immediate effect
        await clearClientCache()

      } catch (error) {
        console.error(`🧹 CACHE: Error clearing cache for page ${currentPage}:`, error)
      }
    }

    // Handle initial mount
    if (isInitialMount.current && clearOnMount) {
      isInitialMount.current = false

      if (delay > 0) {
        setTimeout(clearCache, delay)
      } else {
        clearCache()
      }
      return
    }

    // Handle route changes
    if (clearOnRouteChange && lastPathname.current && lastPathname.current !== pathname) {
 
      if (delay > 0) {
        setTimeout(clearCache, delay)
      } else {
        clearCache()
      }
    }

    // Update last pathname
    lastPathname.current = pathname
  }, [pathname, enabled, clearOnRouteChange, clearOnMount, excludePages, includePages, delay, clearClientCache])

  return {
    currentPage: pathname.split('/').pop() || 'home',
    isInitialMount: isInitialMount.current
  }
}

// Hook for specific page cache clearing
export function usePageCacheClear(pageName: string, options: Omit<AutoCacheClearOptions, 'excludePages' | 'includePages'> = {}) {
  const { clearClientCache } = useCache()
  const { enabled = true, delay = 0 } = options

  useEffect(() => {
    if (!enabled) return

    const clearCache = async () => {
      await clearCacheOnPageChange(pageName)
      await clearClientCache()
    }

    if (delay > 0) {
      const timeoutId = setTimeout(clearCache, delay)
      return () => clearTimeout(timeoutId)
    } else {
      clearCache()
    }
  }, [pageName, enabled, delay, clearClientCache])
}

// Hook for conditional cache clearing based on conditions
export function useConditionalCacheClear(
  condition: boolean,
  pageName: string,
  options: Omit<AutoCacheClearOptions, 'enabled'> = {}
) {
  const { clearClientCache } = useCache()
  const { delay = 0 } = options

  useEffect(() => {
    if (!condition) return

    const clearCache = async () => {
      try {
        await clearCacheOnPageChange(pageName)
        await clearClientCache()
      } catch (error) {
        console.log(``)
      }
    }

    if (delay > 0) {
      const timeoutId = setTimeout(clearCache, delay)
      return () => clearTimeout(timeoutId)
    } else {
      clearCache()
    }
  }, [condition, pageName, delay, clearClientCache])
}
