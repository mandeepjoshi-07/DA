"use client"

import React, { createContext, useContext, useState, useCallback, useRef } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { FeatureModule } from '@/lib/enums/feature-module'
import api from '@/lib/axios'

interface FeatureLimit {
  limit: number | null
  current: number
}

interface FeatureLimits {
  [key: string]: FeatureLimit
}

interface FeatureLimitsContextType {
  featureLimits: FeatureLimits
  loading: boolean
  error: string | null
  canCreate: (module: FeatureModule, currentCount?: number) => Promise<boolean>
  getRemainingCount: (module: FeatureModule, currentCount?: number) => Promise<number>
  getLimit: (module: FeatureModule) => Promise<number | null>
  getCurrentCount: (module: FeatureModule) => Promise<number>
  refetch: (module?: FeatureModule) => Promise<void>
  getRemainingCountSync: (module: FeatureModule, currentCount?: number) => number
  getLimitSync: (module: FeatureModule) => number | null
  getCurrentCountSync: (module: FeatureModule) => number
}

const FeatureLimitsContext = createContext<FeatureLimitsContextType | undefined>(undefined)

// Cache interface
interface CacheEntry {
  data: FeatureLimits
  timestamp: number
}

export function FeatureLimitsProvider({ children }: { children: React.ReactNode }) {
  const [featureLimits, setFeatureLimits] = useState<FeatureLimits>({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { user, loading: authLoading } = useAuth()

  // Cache for feature limits (30 seconds)
  const cacheRef = useRef<CacheEntry | null>(null)
  const CACHE_DURATION = 30 * 1000 // 30 seconds in milliseconds

  const fetchFeatureLimits = useCallback(async (requestedModule?: FeatureModule): Promise<FeatureLimits> => {
    // Check cache first
    if (cacheRef.current) {
      const now = Date.now()
      if (now - cacheRef.current.timestamp < CACHE_DURATION) {
        // If requesting specific module, check if it's in cache
        if (requestedModule) {
          const moduleKey = requestedModule.toString()
          if (cacheRef.current.data[moduleKey]) {
            return { [moduleKey]: cacheRef.current.data[moduleKey] }
          }
        } else {
          return cacheRef.current.data
        }
      }
    }

    try {
      setLoading(true)
      setError(null)

      // If specific module requested, only fetch that module
      const modulesToFetch = requestedModule ? [requestedModule] : Object.values(FeatureModule)
      const modulesParam = modulesToFetch.join(',')

      const response = await api.get(`/api/feature-limits?modules=${encodeURIComponent(modulesParam)}`)
      const data = response.data



      let limits: FeatureLimits = {}
      if (data.success && data.data?.limits) {
        limits = data.data.limits
      } else {
        console.log('No limits found in response')
      }

      // Update cache - merge with existing cache if fetching specific module
      if (requestedModule) {
        const existingCache = cacheRef.current?.data || {}
        cacheRef.current = {
          data: { ...existingCache, ...limits },
          timestamp: Date.now()
        }
      } else {
        cacheRef.current = {
          data: limits,
          timestamp: Date.now()
        }
      }

      setFeatureLimits(prev => ({ ...prev, ...limits }))
      return limits
    } catch (err) {
      console.error('Error fetching feature limits:', err)
      setError('Failed to fetch feature limits')
      const emptyLimits: FeatureLimits = {}
      setFeatureLimits(emptyLimits)
      // Error toast is handled by axios interceptor
      return emptyLimits
    } finally {
      setLoading(false)
    }
  }, [])

  const canCreate = useCallback(async (module: FeatureModule, currentCount?: number): Promise<boolean> => {
    // If not authenticated, return false to be safe
    if (authLoading || !user) return false

    // Fetch feature limits for specific module (will use cache if available)
    const limits = await fetchFeatureLimits(module)

    console.log('Limits:', limits)
    const moduleKey = module?.toString()
    const limit = limits[moduleKey]

    // If no limit defined for this module, return false
    if (!limit) return true;
    console.log('Limit:', limit)
    // If limit is null or undefined, return false
    if (limit.limit === null || limit.limit === undefined) return true

    // If limit is zero, return false
    if (limit.limit === 0) return false
    console.log('Limit is 0')
    // Use provided currentCount or fall back to stored current count
    const actualCurrentCount = limit.current

    // If current count is less than limit, allow creation
    return actualCurrentCount < limit.limit
  }, [fetchFeatureLimits, authLoading, user])

  const getRemainingCount = useCallback(async (module: FeatureModule, currentCount?: number): Promise<number> => {
    if (authLoading || !user) return 0

    // Fetch feature limits for specific module (will use cache if available)
    const limits = await fetchFeatureLimits(module)

    const moduleKey = module?.toString()
    const limit = limits[moduleKey]

    if (!limit || limit.limit === null || limit.limit === undefined || limit.limit === 0) return 0

    // Use provided currentCount or fall back to stored current count
    const actualCurrentCount = currentCount !== undefined ? currentCount : limit.current

    return Math.max(0, limit.limit - actualCurrentCount)
  }, [fetchFeatureLimits, authLoading, user])

  const getLimit = useCallback(async (module: FeatureModule): Promise<number | null> => {
    if (authLoading || !user) return null

    // Fetch feature limits for specific module (will use cache if available)
    const limits = await fetchFeatureLimits(module)

    const moduleKey = module?.toString()
    const limit = limits[moduleKey]

    return limit?.limit || null
  }, [fetchFeatureLimits, authLoading, user])

  const getCurrentCount = useCallback(async (module: FeatureModule): Promise<number> => {
    if (authLoading || !user) return 0

    // Fetch feature limits for specific module (will use cache if available)
    const limits = await fetchFeatureLimits(module)

    const moduleKey = module?.toString()
    const limit = limits[moduleKey]

    return limit?.current || 0
  }, [fetchFeatureLimits, authLoading, user])

  const refetch = useCallback(async (module?: FeatureModule) => {
    // Clear cache to force fresh fetch
    cacheRef.current = null
    await fetchFeatureLimits(module)
  }, [fetchFeatureLimits])



  const getRemainingCountSync = useCallback((module: FeatureModule, currentCount?: number): number => {
    if (authLoading || !user) return 0

    const moduleKey = module?.toString()
    const limit = featureLimits[moduleKey]

    if (!limit || limit.limit === null || limit.limit === undefined || limit.limit === 0) return 0

    // Use provided currentCount or fall back to stored current count
    const actualCurrentCount = currentCount !== undefined ? currentCount : limit.current

    return Math.max(0, limit.limit - actualCurrentCount)
  }, [featureLimits, authLoading, user])

  const getLimitSync = useCallback((module: FeatureModule): number | null => {
    if (authLoading || !user) return null

    const moduleKey = module?.toString()
    const limit = featureLimits[moduleKey]

    return limit?.limit || null
  }, [featureLimits, authLoading, user])

  const getCurrentCountSync = useCallback((module: FeatureModule): number => {
    if (authLoading || !user) return 0

    const moduleKey = module?.toString()
    const limit = featureLimits[moduleKey]

    return limit?.current || 0
  }, [featureLimits, authLoading, user])

  const value: FeatureLimitsContextType = {
    featureLimits,
    loading: loading || authLoading,
    error,
    canCreate,
    getRemainingCount,
    getLimit,
    getCurrentCount,
    refetch,
    getRemainingCountSync,
    getLimitSync,
    getCurrentCountSync
  }

  return (
    <FeatureLimitsContext.Provider value={value}>
      {children}
    </FeatureLimitsContext.Provider>
  )
}

export function useFeatureLimits(): FeatureLimitsContextType {
  const context = useContext(FeatureLimitsContext)
  if (context === undefined) {
    throw new Error('useFeatureLimits must be used within a FeatureLimitsProvider')
  }
  return context
}
