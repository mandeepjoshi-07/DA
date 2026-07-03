'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Clock, CheckCircle } from 'lucide-react'
import { toast } from 'sonner'
import api from '@/lib/axios'

interface ClockStatus {
  id: string
  clockInTime: string
  status: string
  currentDuration: number
  location?: {
    latitude: number
    longitude: number
    accuracy?: number
  } | null
  notes?: string | null
}

export default function ClockButton() {
  const [status, setStatus] = useState<ClockStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [duration, setDuration] = useState(0)

  // Fetch clock status
  const fetchStatus = async () => {
    try {
      setLoading(true)
      const response = await api.get('/api/workers/clock/status')
      const data = response.data

      if (data.success) {
        setStatus(data.data)
        if (data.data) {
          setDuration(data.data.currentDuration)
        }
      }
    } catch (error) {
      console.error('Error fetching clock status:', error)
    } finally {
      setLoading(false)
    }
  }

  // Update duration every minute when clocked in
  useEffect(() => {
    if (status && status.status === 'active') {
      const interval = setInterval(() => {
        if (status.clockInTime) {
          const now = new Date().getTime()
          const clockIn = new Date(status.clockInTime).getTime()
          const minutes = Math.round((now - clockIn) / (1000 * 60))
          setDuration(minutes)
        }
      }, 60000) // Update every minute

      return () => clearInterval(interval)
    }
  }, [status])

  // Fetch status on mount
  useEffect(() => {
    fetchStatus()
  }, [])

  // Listen for custom events to refresh clock status (e.g., when project check-in creates header session)
  useEffect(() => {
    const handleClockStatusRefresh = () => {
      fetchStatus()
    }

    // Listen for custom event dispatched after project check-in
    window.addEventListener('clockStatusRefresh', handleClockStatusRefresh)
    
    // Also listen for storage events as a fallback
    window.addEventListener('storage', handleClockStatusRefresh)

    return () => {
      window.removeEventListener('clockStatusRefresh', handleClockStatusRefresh)
      window.removeEventListener('storage', handleClockStatusRefresh)
    }
  }, [])

  // Get current location
  const getCurrentLocation = (): Promise<{ latitude: number; longitude: number; accuracy?: number } | null> => {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        resolve(null)
        return
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy
          })
        },
        () => {
          resolve(null)
        },
        { timeout: 5000 }
      )
    })
  }

  // Format duration
  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    if (hours > 0) {
      return `${hours}h ${mins}m`
    }
    return `${mins}m`
  }

  // Handle clock in
  const handleClockIn = async () => {
    try {
      setActionLoading(true)
      const location = await getCurrentLocation()

      const response = await api.post('/api/workers/clock/in', {
        latitude: location?.latitude,
        longitude: location?.longitude,
        accuracy: location?.accuracy
      })

      const data = response.data

      if (data.success) {
        toast.success('Clocked in successfully')
        await fetchStatus()
      } else {
        toast.error(data.error || 'Failed to clock in')
      }
    } catch (error) {
      console.error('Clock in error:', error)
      toast.error('Failed to clock in')
    } finally {
      setActionLoading(false)
    }
  }

  // Handle clock out
  const handleClockOut = async () => {
    try {
      setActionLoading(true)
      const location = await getCurrentLocation()

      const response = await api.post('/api/workers/clock/out', {
        latitude: location?.latitude,
        longitude: location?.longitude,
        accuracy: location?.accuracy
      })

      const data = response.data

      if (data.success) {
        toast.success(`Clocked out successfully. Duration: ${formatDuration(data.data.duration || 0)}`)
        await fetchStatus()
        
        // Dispatch custom event to refresh sessions page (header checkout also checks out from project)
        window.dispatchEvent(new CustomEvent('sessionStatusRefresh'))
      } else {
        toast.error(data.error || 'Failed to clock out')
      }
    } catch (error) {
      console.error('Clock out error:', error)
      toast.error('Failed to clock out')
    } finally {
      setActionLoading(false)
    }
  }

  if (loading) {
    return (
      <Button
        variant="outline"
        size="sm"
        disabled
        className="flex items-center gap-2"
      >
        <Clock className="h-4 w-4 animate-spin" />
        <span className="hidden sm:inline">Loading...</span>
      </Button>
    )
  }

  const isClockedIn = status && status.status === 'active'

  return (
    <Button
      variant={isClockedIn ? "default" : "outline"}
      size="sm"
      onClick={isClockedIn ? handleClockOut : handleClockIn}
      disabled={actionLoading}
      className={`flex items-center gap-2 ${
        isClockedIn 
          ? "bg-green-600 hover:bg-green-700 text-white" 
          : "border-green-600 text-green-600 hover:bg-green-50"
      }`}
    >
      {isClockedIn ? (
        <>
          <div className="relative">
            <CheckCircle className="h-4 w-4" />
            <div className="absolute -top-0.5 -right-0.5 h-2 w-2 bg-green-400 rounded-full border border-white" />
          </div>
          <span className="hidden sm:inline">
            Clock Out {duration > 0 && `(${formatDuration(duration)})`}
          </span>
          <span className="sm:hidden">
            Out {duration > 0 && `(${formatDuration(duration)})`}
          </span>
        </>
      ) : (
        <>
          <Clock className="h-4 w-4" />
          <span className="hidden sm:inline">Clock In</span>
          <span className="sm:hidden">In</span>
        </>
      )}
    </Button>
  )
}

