import { useCallback } from 'react'
import { useCache } from '@/contexts/CacheContext'

export function useCacheClear() {
  const { clearAllCaches, clearClientCache, clearServerCache, clearSpecificCache, isClearing } = useCache()

  const clearCacheOnPageChange = useCallback(async (pageName: string) => {
    try {
      await clearClientCache()
    } catch (error) {
      console.error(`Failed to clear cache for page change ${pageName}:`, error)
    }
  }, [clearClientCache])

  const clearCacheOnUserAction = useCallback(async (action: string) => {
    try {
      await clearClientCache()
    } catch (error) {
      console.log(``)
    }
  }, [clearClientCache])

  const clearCacheOnDataUpdate = useCallback(async (dataType: string) => {
    try {
      await clearAllCaches()
    } catch (error) {
      console.error(`Failed to clear cache for data update ${dataType}:`, error)
    }
  }, [clearAllCaches])

  const clearCacheOnError = useCallback(async (error: string) => {
    try {
      await clearClientCache()
    } catch (clearError) {
      console.error(`Failed to clear cache due to error ${error}:`, clearError)
    }
  }, [clearClientCache])

  return {
    clearAllCaches,
    clearClientCache,
    clearServerCache,
    clearSpecificCache,
    clearCacheOnPageChange,
    clearCacheOnUserAction,
    clearCacheOnDataUpdate,
    clearCacheOnError,
    isClearing
  }
}
