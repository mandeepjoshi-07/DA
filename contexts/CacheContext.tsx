"use client"

import React, { createContext, useContext, useState, useCallback } from 'react'
import api from '@/lib/axios'

interface CacheContextType {
  clearAllCaches: () => Promise<void>
  clearClientCache: () => Promise<void>
  clearServerCache: () => Promise<void>
  clearSpecificCache: (cacheType: string) => Promise<void>
  isClearing: boolean
  lastCleared: Date | null
  clearLogs: string[]
}

const CacheContext = createContext<CacheContextType | undefined>(undefined)

export function CacheProvider({ children }: { children: React.ReactNode }) {
  const [isClearing, setIsClearing] = useState(false)
  const [lastCleared, setLastCleared] = useState<Date | null>(null)
  const [clearLogs, setClearLogs] = useState<string[]>([])

  const addLog = useCallback((message: string) => {
    const timestamp = new Date().toISOString()
    const logMessage = `[${timestamp}] ${message}`
    console.log(`🧹 CACHE CLEAR: ${logMessage}`)
    setClearLogs(prev => [...prev.slice(-49), logMessage]) // Keep last 50 logs
  }, [])

  const clearClientCache = useCallback(async () => {
    addLog("Starting client-side cache clearing...")
    
    try {
      // Clear localStorage (excluding protected keys)
      const protectedKeys = [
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
        "profile",
        "workerToken",
        "workerUser"
      ]
      
      const keysToRemove: string[] = []
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i)
        if (key && !protectedKeys.some(protectedKey => key.includes(protectedKey))) {
          keysToRemove.push(key)
        }
      }
      
      keysToRemove.forEach(key => {
        localStorage.removeItem(key)
        addLog(`Removed localStorage key: ${key}`)
      })
      
      // Clear sessionStorage (excluding protected keys)
      const sessionKeysToRemove: string[] = []
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i)
        if (key && !protectedKeys.some(protectedKey => key.includes(protectedKey))) {
          sessionKeysToRemove.push(key)
        }
      }
      
      sessionKeysToRemove.forEach(key => {
        sessionStorage.removeItem(key)
        addLog(`Removed sessionStorage key: ${key}`)
      })
      
      // Clear IndexedDB (excluding protected databases)
      if ('indexedDB' in window) {
        try {
          const databases = await indexedDB.databases()
          const excludedDatabases = ['google-analytics', 'firebase-fcm', 'razorpay', 'authToken', 'user', 'preferences', 'settings', 'notifications', 'security', 'password', 'profile', 'workerToken', 'workerUser']
          
          for (const db of databases) {
            if (db.name && !excludedDatabases.some(excluded => db.name!.includes(excluded))) {
              indexedDB.deleteDatabase(db.name)
              addLog(`Deleted IndexedDB database: ${db.name}`)
            }
          }
        } catch (error) {
          addLog(`Error clearing IndexedDB: ${error}`)
        }
      }
      
      // Clear service worker caches (excluding protected caches)
      if ('caches' in window) {
        try {
          const cacheNames = await caches.keys()
          const excludedCaches = ['google-analytics', 'firebase-fcm', 'razorpay', 'workbox']
          
          for (const cacheName of cacheNames) {
            if (!excludedCaches.some(excluded => cacheName.includes(excluded))) {
              await caches.delete(cacheName)
              addLog(`Deleted cache: ${cacheName}`)
            }
          }
        } catch (error) {
          addLog(`Error clearing caches: ${error}`)
        }
      }
      
      // Clear browser memory cache (force reload)
      if ('serviceWorker' in navigator) {
        try {
          const registrations = await navigator.serviceWorker.getRegistrations()
          for (const registration of registrations) {
            const excludedScopes = ['google-analytics', 'firebase-fcm', 'razorpay']
            if (!excludedScopes.some(excluded => registration.scope.includes(excluded))) {
              await registration.unregister()
              addLog(`Unregistered service worker: ${registration.scope}`)
            }
          }
        } catch (error) {
          addLog(`Error clearing service workers: ${error}`)
        }
      }
      
      addLog("Client-side cache clearing completed successfully")
      
    } catch (error) {
      addLog(`Error during client-side cache clearing: ${error}`)
      throw error
    }
  }, [addLog])

  const clearServerCache = useCallback(async () => {
    addLog("Starting server-side cache clearing...")
    
    try {
      // Call server-side cache clearing API
      const response = await api.post('/api/cache/clear', {
        exclude: ['google-analytics', 'firebase-fcm', 'razorpay', 'gtag', 'gtm']
      })
      
      if (response.data.success) {
        addLog("Server-side cache clearing completed successfully")
        addLog(`Server response: ${response.data.message}`)
      } else {
        throw new Error(response.data.error || 'Server cache clearing failed')
      }
      
    } catch (error) {
      addLog(`Error during server-side cache clearing: ${error}`)
      throw error
    }
  }, [addLog])

  const clearSpecificCache = useCallback(async (cacheType: string) => {
    addLog(`Starting specific cache clearing for: ${cacheType}`)
    
    try {
      switch (cacheType.toLowerCase()) {
        case 'localstorage':
          const protectedKeys = ['google-analytics', 'firebase-fcm', 'razorpay', 'ga_', 'firebase_', 'razorpay_', 'gtag_', 'gtm_']
          const keysToRemove: string[] = []
          for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i)
            if (key && !protectedKeys.some(protectedKey => key.includes(protectedKey))) {
              keysToRemove.push(key)
            }
          }
          keysToRemove.forEach(key => {
            localStorage.removeItem(key)
            addLog(`Removed localStorage key: ${key}`)
          })
          break
          
        case 'sessionstorage':
          const sessionProtectedKeys = ['google-analytics', 'firebase-fcm', 'razorpay', 'ga_', 'firebase_', 'razorpay_', 'gtag_', 'gtm_']
          const sessionKeysToRemove: string[] = []
          for (let i = 0; i < sessionStorage.length; i++) {
            const key = sessionStorage.key(i)
            if (key && !sessionProtectedKeys.some(protectedKey => key.includes(protectedKey))) {
              sessionKeysToRemove.push(key)
            }
          }
          sessionKeysToRemove.forEach(key => {
            sessionStorage.removeItem(key)
            addLog(`Removed sessionStorage key: ${key}`)
          })
          break
          
        case 'indexeddb':
          if ('indexedDB' in window) {
            const databases = await indexedDB.databases()
            const excludedDatabases = ['google-analytics', 'firebase-fcm', 'razorpay']
            for (const db of databases) {
              if (db.name && !excludedDatabases.some(excluded => db.name!.includes(excluded))) {
                indexedDB.deleteDatabase(db.name)
                addLog(`Deleted IndexedDB database: ${db.name}`)
              }
            }
          }
          break
          
        case 'caches':
          if ('caches' in window) {
            const cacheNames = await caches.keys()
            const excludedCaches = ['google-analytics', 'firebase-fcm', 'razorpay', 'workbox']
            for (const cacheName of cacheNames) {
              if (!excludedCaches.some(excluded => cacheName.includes(excluded))) {
                await caches.delete(cacheName)
                addLog(`Deleted cache: ${cacheName}`)
              }
            }
          }
          break
          
        case 'server':
          await clearServerCache()
          break
          
        default:
          addLog(`Unknown cache type: ${cacheType}`)
          return
      }
      
      addLog(`Specific cache clearing completed for: ${cacheType}`)
      
    } catch (error) {
      addLog(`Error during specific cache clearing for ${cacheType}: ${error}`)
      throw error
    }
  }, [addLog, clearServerCache])

  const clearAllCaches = useCallback(async () => {
    setIsClearing(true)
    addLog("=== STARTING COMPREHENSIVE CACHE CLEARING ===")
    
    try {
      // Clear client-side caches first
      await clearClientCache()
      
      // Then clear server-side caches
      await clearServerCache()
      
      setLastCleared(new Date())
      addLog("=== CACHE CLEARING COMPLETED SUCCESSFULLY ===")
      
    } catch (error) {
      addLog(`=== CACHE CLEARING FAILED: ${error} ===`)
      throw error
    } finally {
      setIsClearing(false)
    }
  }, [clearClientCache, clearServerCache, addLog])

  const value: CacheContextType = {
    clearAllCaches,
    clearClientCache,
    clearServerCache,
    clearSpecificCache,
    isClearing,
    lastCleared,
    clearLogs
  }

  return (
    <CacheContext.Provider value={value}>
      {children}
    </CacheContext.Provider>
  )
}

export function useCache() {
  const context = useContext(CacheContext)
  if (context === undefined) {
    throw new Error('useCache must be used within a CacheProvider')
  }
  return context
}
