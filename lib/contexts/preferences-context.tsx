"use client"

import React, { createContext, useContext, useEffect, useState } from 'react'
import api from '@/lib/axios'
import { useAuth } from '@/contexts/AuthContext'
import { UnitSystem } from '@/lib/constants/preferences'
import { getAreaUnitLabel, getVolumeUnitLabel, getLengthUnitLabel } from '@/lib/utils/unit-utils'

export interface SystemPreferences {
  timezone: string
  dateFormat: string
  currency: string
  language: string
  unitSystem: UnitSystem
}

export interface PreferencesContextType {
  preferences: SystemPreferences
  updatePreferences: (preferences: Partial<SystemPreferences>) => Promise<void>
  formatDate: (date: Date | string) => string
  formatCurrency: (amount: number) => string
  formatDateTime: (date: Date | string) => string
  getTimezoneOffset: () => number
  formatUnit: (value: number, unit: 'length' | 'weight' | 'temperature' | 'area' | 'volume') => string
  getAreaUnit: () => string
  getVolumeUnit: () => string
  getLengthUnit: () => string
  getDatePlaceholder: () => string
  isLoading: boolean
}

const defaultPreferences: SystemPreferences = {
  timezone: 'America/New_York',
  dateFormat: 'MM/DD/YYYY',
  currency: 'USD',
  language: 'en',
  unitSystem: UnitSystem.IMPERIAL
}

export const PreferencesContext = createContext<PreferencesContextType | undefined>(undefined)

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth()
  const [preferences, setPreferences] = useState<SystemPreferences>(defaultPreferences)
  const [isLoading, setIsLoading] = useState(true)

  // Load preferences from API only when user is authenticated
  useEffect(() => {
    if (!authLoading && user) {
      loadPreferences()
    } else if (!authLoading && !user) {
      // User is not authenticated, use default preferences
      setIsLoading(false)
    }
  }, [user, authLoading])

  const loadPreferences = async () => {
    try {
      const response = await api.get('/api/settings/preferences', { suppressErrorToast: true } as any)
      if (response.data.success) {
        setPreferences(response.data.data)
      }
    } catch {
      // Non-critical — fall back to defaults silently
    } finally {
      setIsLoading(false)
    }
  }

  const updatePreferences = async (newPreferences: Partial<SystemPreferences>) => {
    if (!user) {
      throw new Error('User must be authenticated to update preferences')
    }
    
    try {
      const response = await api.post('/api/settings/preferences', newPreferences)
      if (response.data.success) {
        setPreferences(prev => ({ ...prev, ...newPreferences }))
      }
    } catch (error) {
      console.error('Failed to update preferences:', error)
      throw error
    }
  }

  const formatDate = (date: Date | string | any): string => {
    if (!date || date === null || date === undefined) {
      return '-'
    }

    let dateObj: Date
    if (typeof date === 'string') {
      // Date-only string (YYYY-MM-DD) — parse as local to avoid UTC offset shift
      if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        const [y, m, d] = date.split('-').map(Number)
        dateObj = new Date(y, m - 1, d)
      } else if (date.includes('T') && !date.includes('Z') && !date.includes('+') && !date.includes('-', 10)) {
        // ISO format without timezone - assume UTC
        dateObj = new Date(date + 'Z')
      } else {
        dateObj = new Date(date)
      }
    } else {
      dateObj = date
    }

    if (isNaN(dateObj.getTime())) {
      return '-'
    }

    // Use local date parts to avoid timezone-based day shift for date-only display
    const y = dateObj.getFullYear()
    const m = dateObj.getMonth() + 1
    const d = dateObj.getDate()
    const mm = String(m).padStart(2, '0')
    const dd = String(d).padStart(2, '0')
    const monthShort = dateObj.toLocaleString('en-US', { month: 'short' })
    const monthLong = dateObj.toLocaleString('en-US', { month: 'long' })

    switch (preferences.dateFormat) {
      case 'MM/DD/YYYY':
        return `${mm}/${dd}/${y}`
      case 'DD/MM/YYYY':
        return `${dd}/${mm}/${y}`
      case 'YYYY-MM-DD':
        return `${y}-${mm}-${dd}`
      case 'DD.MM.YYYY':
        return `${dd}.${mm}.${y}`
      case 'YYYY/MM/DD':
        return `${y}/${mm}/${dd}`
      case 'DD-MM-YYYY':
        return `${dd}-${mm}-${y}`
      case 'MM-DD-YYYY':
        return `${mm}-${dd}-${y}`
      case 'DD MMM YYYY':
        return `${dd} ${monthShort} ${y}`
      case 'MMMM DD, YYYY':
        return `${monthLong} ${d}, ${y}`
      default:
        return `${mm}/${dd}/${y}`
    }
  }

  const formatDateTime = (date: Date | string): string => {
    if (!date || date === null || date === undefined) {
      return '-'
    }
    
    let dateObj: Date
    if (typeof date === 'string') {
      // If the string doesn't have timezone info and looks like ISO format, treat it as UTC
      if (date.includes('T') && !date.includes('Z') && !date.includes('+') && !date.includes('-', 10)) {
        // ISO format without timezone - assume UTC
        dateObj = new Date(date + 'Z')
      } else {
        dateObj = new Date(date)
      }
    } else {
      dateObj = date
    }
    
    if (isNaN(dateObj.getTime())) {
      return 'Invalid Date'
    }

    // Format date and time using the user's timezone preference
    const dateStr = formatDate(dateObj)
    const timeStr = dateObj.toLocaleTimeString('en-US', {
      timeZone: preferences.timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    })

    return `${dateStr} ${timeStr}`
  }

  const formatCurrency = (amount: number): string => {
    const code = (preferences.currency || 'USD').toUpperCase().trim()
    const locale = code === 'INR' ? 'en-IN' : 'en'
    try {
      return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: code,
      }).format(amount)
    } catch (_e) {
      // Fallback to USD if an unknown/invalid currency code is provided
      return new Intl.NumberFormat('en', {
        style: 'currency',
        currency: 'USD',
      }).format(amount)
    }
  }

  const getTimezoneOffset = (): number => {
    const now = new Date()
    const utc = new Date(now.getTime() + (now.getTimezoneOffset() * 60000))
    const targetTime = new Date(utc.toLocaleString('en-US', { timeZone: preferences.timezone }))
    return (targetTime.getTime() - utc.getTime()) / (1000 * 60 * 60)
  }

  const formatUnit = (value: number, unit: 'length' | 'weight' | 'temperature' | 'area' | 'volume'): string => {
    switch (preferences.unitSystem) {
      case UnitSystem.SI:
        switch (unit) {
          case 'length':
            return value >= 1000 ? `${(value / 1000).toFixed(2)} km` : `${value.toFixed(2)} m`
          case 'weight':
            return value >= 1000 ? `${(value / 1000).toFixed(2)} t` : `${value.toFixed(2)} kg`
          case 'temperature':
            return `${value.toFixed(1)}°C`
          case 'area':
            return `${value.toFixed(2)} ${getAreaUnitLabel(UnitSystem.SI)}`
          case 'volume':
            return `${value.toFixed(2)} ${getVolumeUnitLabel(UnitSystem.SI)}`
          default:
            return value.toString()
        }
      case UnitSystem.IMPERIAL:
        switch (unit) {
          case 'length':
            const feet = value * 3.28084
            if (feet >= 5280) {
              return `${(feet / 5280).toFixed(2)} mi`
            }
            return `${feet.toFixed(2)} ft`
          case 'weight':
            const pounds = value * 2.20462
            if (pounds >= 2000) {
              return `${(pounds / 2000).toFixed(2)} t`
            }
            return `${pounds.toFixed(2)} lb`
          case 'temperature':
            const fahrenheit = (value * 9/5) + 32
            return `${fahrenheit.toFixed(1)}°F`
          case 'area':
            return `${value.toFixed(2)} ${getAreaUnitLabel(UnitSystem.IMPERIAL)}`
          case 'volume':
            return `${value.toFixed(2)} ${getVolumeUnitLabel(UnitSystem.IMPERIAL)}`
          default:
            return value.toString()
        }
      default:
        return value.toString()
    }
  }

  const getAreaUnit = (): string => {
    return getAreaUnitLabel(preferences.unitSystem)
  }

  const getVolumeUnit = (): string => {
    return getVolumeUnitLabel(preferences.unitSystem)
  }

  const getLengthUnit = (): string => {
    return getLengthUnitLabel(preferences.unitSystem)
  }

  const getDatePlaceholder = (): string => {
    return preferences.dateFormat || 'MM/DD/YYYY'
  }

  return (
    <PreferencesContext.Provider
      value={{
        preferences,
        updatePreferences,
        formatDate,
        formatCurrency,
        formatDateTime,
        getTimezoneOffset,
        formatUnit,
        getAreaUnit,
        getVolumeUnit,
        getLengthUnit,
        getDatePlaceholder,
        isLoading
      }}
    >
      {children}
    </PreferencesContext.Provider>
  )
}

export function usePreferences() {
  const context = useContext(PreferencesContext)
  if (context === undefined) {
    throw new Error('usePreferences must be used within a PreferencesProvider')
  }
  return context
}
