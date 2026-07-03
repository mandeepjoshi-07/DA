"use client"

import React, { useState } from 'react'
import { useCache } from '@/contexts/CacheContext'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { 
  Trash2, 
  RefreshCw, 
  Server, 
  Monitor, 
  Database, 
  HardDrive, 
  Cpu,
  Clock,
  CheckCircle,
  XCircle,
  AlertTriangle
} from 'lucide-react'

export default function CacheManager() {
  const { 
    clearAllCaches, 
    clearClientCache, 
    clearServerCache, 
    clearSpecificCache,
    isClearing, 
    lastCleared, 
    clearLogs 
  } = useCache()

  const [selectedCache, setSelectedCache] = useState<string>('')

  const cacheTypes = [
    { id: 'localstorage', name: 'Local Storage', icon: <HardDrive className="h-4 w-4" />, description: 'Browser local storage data' },
    { id: 'sessionstorage', name: 'Session Storage', icon: <Monitor className="h-4 w-4" />, description: 'Browser session storage data' },
    { id: 'indexeddb', name: 'IndexedDB', icon: <Database className="h-4 w-4" />, description: 'Browser IndexedDB databases' },
    { id: 'caches', name: 'Browser Caches', icon: <Cpu className="h-4 w-4" />, description: 'Service worker caches' },
    { id: 'server', name: 'Server Cache', icon: <Server className="h-4 w-4" />, description: 'Server-side caches' }
  ]

  const handleClearAll = async () => {
    try {
      await clearAllCaches()
    } catch (error) {
      console.error('Failed to clear all caches:', error)
    }
  }

  const handleClearClient = async () => {
    try {
      await clearClientCache()
    } catch (error) {
      console.error('Failed to clear client cache:', error)
    }
  }

  const handleClearServer = async () => {
    try {
      await clearServerCache()
    } catch (error) {
      console.error('Failed to clear server cache:', error)
    }
  }

  const handleClearSpecific = async () => {
    if (!selectedCache) return
    
    try {
      await clearSpecificCache(selectedCache)
    } catch (error) {
      console.error(`Failed to clear ${selectedCache} cache:`, error)
    }
  }

  const getStatusIcon = () => {
    if (isClearing) return <RefreshCw className="h-4 w-4 animate-spin text-blue-500" />
    if (lastCleared) return <CheckCircle className="h-4 w-4 text-green-500" />
    return <AlertTriangle className="h-4 w-4 text-yellow-500" />
  }

  const getStatusText = () => {
    if (isClearing) return 'Clearing...'
    if (lastCleared) return `Last cleared: ${lastCleared.toLocaleString()}`
    return 'Never cleared'
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Cache Management</h2>
          <p className="text-gray-600">Manage application caches and storage</p>
        </div>
        <div className="flex items-center gap-2">
          {getStatusIcon()}
          <span className="text-sm text-gray-600">{getStatusText()}</span>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Trash2 className="h-5 w-5" />
              Clear All Caches
            </CardTitle>
            <CardDescription>
              Clear both client and server-side caches
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              onClick={handleClearAll} 
              disabled={isClearing}
              className="w-full"
              variant="destructive"
            >
              {isClearing ? (
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4 mr-2" />
              )}
              Clear All
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Monitor className="h-5 w-5" />
              Client Cache
            </CardTitle>
            <CardDescription>
              Clear browser-side caches only
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              onClick={handleClearClient} 
              disabled={isClearing}
              className="w-full"
              variant="outline"
            >
              {isClearing ? (
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Monitor className="h-4 w-4 mr-2" />
              )}
              Clear Client
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Server className="h-5 w-5" />
              Server Cache
            </CardTitle>
            <CardDescription>
              Clear server-side caches only
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              onClick={handleClearServer} 
              disabled={isClearing}
              className="w-full"
              variant="outline"
            >
              {isClearing ? (
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Server className="h-4 w-4 mr-2" />
              )}
              Clear Server
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Specific Cache Clearing */}
      <Card>
        <CardHeader>
          <CardTitle>Clear Specific Cache</CardTitle>
          <CardDescription>
            Select and clear a specific type of cache
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {cacheTypes.map((cache) => (
              <div
                key={cache.id}
                className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                  selectedCache === cache.id
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
                onClick={() => setSelectedCache(cache.id)}
              >
                <div className="flex items-center gap-2 mb-1">
                  {cache.icon}
                  <span className="font-medium">{cache.name}</span>
                </div>
                <p className="text-sm text-gray-600">{cache.description}</p>
              </div>
            ))}
          </div>
          
          <div className="flex items-center gap-2">
            <Button 
              onClick={handleClearSpecific} 
              disabled={isClearing || !selectedCache}
              size="sm"
            >
              {isClearing ? (
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4 mr-2" />
              )}
              Clear Selected
            </Button>
            {selectedCache && (
              <Badge variant="secondary">
                {cacheTypes.find(c => c.id === selectedCache)?.name}
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Protected Caches Info */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-green-500" />
            Protected Caches
          </CardTitle>
          <CardDescription>
            These caches are excluded from clearing operations
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {['Google Analytics', 'Firebase FCM', 'Razorpay', 'GTM', 'GTag'].map((service) => (
              <Badge key={service} variant="outline" className="text-green-600 border-green-200">
                {service}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Cache Logs */}
      {clearLogs.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Cache Clear Logs
            </CardTitle>
            <CardDescription>
              Recent cache clearing operations and their results
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-64 w-full">
              <div className="space-y-2">
                {clearLogs.map((log, index) => (
                  <div key={index} className="text-sm font-mono bg-gray-50 p-2 rounded">
                    {log}
                  </div>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
