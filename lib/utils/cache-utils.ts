/**
 * Cache utility functions for automatic cache management
 */

export interface CacheClearOptions {
  exclude?: string[]
  include?: string[]
  logPrefix?: string
  silent?: boolean
}

export class CacheManager {
  private static instance: CacheManager
  private logs: string[] = []
  private protectedKeys = [
    'google-analytics',
    'firebase-fcm',
    'razorpay',
    'ga_',
    'firebase_',
    'razorpay_',
    'gtag_',
    'gtm_',
    "authToken",
    "user",
    "preferences",
    "settings",
    "notifications",
    "security",
    "password",
    "profile",
    "workerToken",
    "workerUser"
  ]

  static getInstance(): CacheManager {
    if (!CacheManager.instance) {
      CacheManager.instance = new CacheManager()
    }
    return CacheManager.instance
  }

  private addLog(message: string, options?: CacheClearOptions) {
    if (options?.silent) return
    
    const timestamp = new Date().toISOString()
    const prefix = options?.logPrefix || 'CACHE'
    const logMessage = `[${timestamp}] ${prefix}: ${message}`
    
    console.log(`🧹 ${logMessage}`)
    this.logs.push(logMessage)
    
    // Keep only last 100 logs
    if (this.logs.length > 100) {
      this.logs = this.logs.slice(-100)
    }
  }

  async clearLocalStorage(options?: CacheClearOptions): Promise<void> {
    this.addLog('Starting localStorage clearing...', options)
    
    try {
      const keysToRemove: string[] = []
      const exclude = options?.exclude || this.protectedKeys
      
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i)
        if (key && !exclude.some(excludedKey => key.includes(excludedKey))) {
          keysToRemove.push(key)
        }
      }
      
      keysToRemove.forEach(key => {
        localStorage.removeItem(key)
        this.addLog(`Removed localStorage key: ${key}`, options)
      })
      
      this.addLog(`Cleared ${keysToRemove.length} localStorage items`, options)
    } catch (error) {
      this.addLog(`Error clearing localStorage: ${error}`, options)
      throw error
    }
  }

  async clearSessionStorage(options?: CacheClearOptions): Promise<void> {
    this.addLog('Starting sessionStorage clearing...', options)
    
    try {
      const keysToRemove: string[] = []
      const exclude = options?.exclude || this.protectedKeys
      
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i)
        if (key && !exclude.some(excludedKey => key.includes(excludedKey))) {
          keysToRemove.push(key)
        }
      }
      
      keysToRemove.forEach(key => {
        sessionStorage.removeItem(key)
        this.addLog(`Removed sessionStorage key: ${key}`, options)
      })
      
      this.addLog(`Cleared ${keysToRemove.length} sessionStorage items`, options)
    } catch (error) {
      this.addLog(`Error clearing sessionStorage: ${error}`, options)
      throw error
    }
  }

  async clearIndexedDB(options?: CacheClearOptions): Promise<void> {
    this.addLog('Starting IndexedDB clearing...', options)
    
    try {
      if (!('indexedDB' in window)) {
        this.addLog('IndexedDB not available', options)
        return
      }

      const databases = await indexedDB.databases()
      const exclude = options?.exclude || this.protectedKeys
      let clearedCount = 0
      
      for (const db of databases) {
        if (db.name && !exclude.some(excludedKey => db.name!.includes(excludedKey))) {
          indexedDB.deleteDatabase(db.name)
          this.addLog(`Deleted IndexedDB database: ${db.name}`, options)
          clearedCount++
        }
      }
      
      this.addLog(`Cleared ${clearedCount} IndexedDB databases`, options)
    } catch (error) {
      this.addLog(`Error clearing IndexedDB: ${error}`, options)
      throw error
    }
  }

  async clearCaches(options?: CacheClearOptions): Promise<void> {
    this.addLog('Starting cache clearing...', options)
    
    try {
      if (!('caches' in window)) {
        this.addLog('Cache API not available', options)
        return
      }

      const cacheNames = await caches.keys()
      const exclude = options?.exclude || [...this.protectedKeys, 'workbox']
      let clearedCount = 0
      
      for (const cacheName of cacheNames) {
        if (!exclude.some(excludedKey => cacheName.includes(excludedKey))) {
          await caches.delete(cacheName)
          this.addLog(`Deleted cache: ${cacheName}`, options)
          clearedCount++
        }
      }
      
      this.addLog(`Cleared ${clearedCount} caches`, options)
    } catch (error) {
      this.addLog(`Error clearing caches: ${error}`, options)
      throw error
    }
  }

  async clearServiceWorkers(options?: CacheClearOptions): Promise<void> {
    this.addLog('Starting service worker clearing...', options)
    
    try {
      if (!('serviceWorker' in navigator)) {
        this.addLog('Service Associate API not available', options)
        return
      }

      const registrations = await navigator.serviceWorker.getRegistrations()
      const exclude = options?.exclude || this.protectedKeys
      let clearedCount = 0
      
      for (const registration of registrations) {
        const shouldExclude = exclude.some(excludedKey => 
          registration.scope.includes(excludedKey)
        )
        
        if (!shouldExclude) {
          await registration.unregister()
          this.addLog(`Unregistered service worker: ${registration.scope}`, options)
          clearedCount++
        }
      }
      
      this.addLog(`Cleared ${clearedCount} service workers`, options)
    } catch (error) {
      this.addLog(`Error clearing service workers: ${error}`, options)
      throw error
    }
  }

  async clearAllClientCaches(options?: CacheClearOptions): Promise<void> {
    this.addLog('Starting comprehensive client cache clearing...', options)
    
    try {
      await Promise.all([
        this.clearLocalStorage(options),
        this.clearSessionStorage(options),
        this.clearIndexedDB(options),
        this.clearCaches(options),
        this.clearServiceWorkers(options)
      ])
      
      this.addLog('Client cache clearing completed successfully', options)
    } catch (error) {
      this.addLog(`Error during client cache clearing: ${error}`, options)
      throw error
    }
  }

  getLogs(): string[] {
    return [...this.logs]
  }

  clearLogs(): void {
    this.logs = []
  }

  // Utility methods for common scenarios
  async clearOnPageChange(pageName: string): Promise<void> {
    await this.clearAllClientCaches({
      logPrefix: `PAGE_CHANGE_${pageName.toUpperCase()}`,
      silent: false
    })
  }

  async clearOnUserAction(action: string): Promise<void> {
    await this.clearAllClientCaches({
      logPrefix: `USER_ACTION_${action.toUpperCase()}`,
      silent: false
    })
  }

  async clearOnDataUpdate(dataType: string): Promise<void> {
    await this.clearAllClientCaches({
      logPrefix: `DATA_UPDATE_${dataType.toUpperCase()}`,
      silent: false
    })
  }

  async clearOnError(error: string): Promise<void> {
    await this.clearAllClientCaches({
      logPrefix: `ERROR_${error.toUpperCase()}`,
      silent: false
    })
  }
}

// Export singleton instance
export const cacheManager = CacheManager.getInstance()

// Export utility functions
export const clearCacheOnPageChange = (pageName: string) => 
  cacheManager.clearOnPageChange(pageName)

export const clearCacheOnUserAction = (action: string) => 
  cacheManager.clearOnUserAction(action)

export const clearCacheOnDataUpdate = (dataType: string) => 
  cacheManager.clearOnDataUpdate(dataType)

export const clearCacheOnError = (error: string) => 
  cacheManager.clearOnError(error)

export const clearAllCaches = (options?: CacheClearOptions) => 
  cacheManager.clearAllClientCaches(options)

export const getCacheLogs = () => cacheManager.getLogs()

export const clearCacheLogs = () => cacheManager.clearLogs()
