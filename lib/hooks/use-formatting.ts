import { usePreferences } from "@/lib/contexts/preferences-context"
import { getCurrencySymbol, getCurrencyInfo, getCurrencyIcon } from "@/lib/utils/currency-utils"

/**
 * Custom hook for easy access to formatting functions
 * This provides a convenient way to format dates, currencies, and other data
 * across the entire application using the global preferences
 */
export function useFormatting() {
  const { formatDate, formatCurrency, formatDateTime, preferences } = usePreferences()

  return {
    // Date formatting
    formatDate,
    formatDateTime,
    
    // Currency formatting
    formatCurrency,
    
    // Number formatting with currency
    formatNumber: (value: number, options?: Intl.NumberFormatOptions) => {
      // Use Indian number formatting for INR, otherwise use standard formatting
      const locale = preferences.currency === 'INR' ? 'en-IN' : 'en-US'
      return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: preferences.currency,
        ...options
      }).format(value)
    },
    
    // Percentage formatting
    formatPercentage: (value: number, decimals: number = 2) => {
      return new Intl.NumberFormat('en-US', {
        style: 'percent',
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }).format(value / 100)
    },
    
    // Number formatting without currency
    formatNumberOnly: (value: number, options?: Intl.NumberFormatOptions) => {
      // Use Indian number formatting for INR, otherwise use standard formatting
      const locale = preferences.currency === 'INR' ? 'en-IN' : 'en-US'
      return new Intl.NumberFormat(locale, {
        ...options
      }).format(value)
    },
    
    // Time formatting - converts UTC times to user's timezone
    formatTime: (date: Date | string) => {
      if (!date || date === null || date === undefined) {
        return '-'
      }
      
      let dateObj: Date
      if (typeof date === 'string') {
        // Dates with 'Z' are already UTC, parse directly
        // Dates without timezone info in ISO format should be treated as UTC
        if (date.includes('T')) {
          if (date.includes('Z') || date.includes('+') || date.includes('-', 10)) {
            // Has timezone info, parse directly
            dateObj = new Date(date)
          } else {
            // ISO format without timezone - assume UTC
            dateObj = new Date(date + 'Z')
          }
        } else {
          dateObj = new Date(date)
        }
      } else {
        dateObj = date
      }
      
      if (isNaN(dateObj.getTime())) {
        return 'Invalid Time'
      }
      
      // Convert UTC time to user's preferred timezone for display
      return dateObj.toLocaleTimeString('en-US', {
        timeZone: preferences.timezone,
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      })
    },
    
    // Relative time formatting (e.g., "2 hours ago")
    formatRelativeTime: (date: Date | string) => {
      const dateObj = typeof date === 'string' ? new Date(date) : date
      const now = new Date()
      const diffInSeconds = Math.floor((now.getTime() - dateObj.getTime()) / 1000)
      
      if (diffInSeconds < 60) return 'Just now'
      if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)} minutes ago`
      if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)} hours ago`
      if (diffInSeconds < 2592000) return `${Math.floor(diffInSeconds / 86400)} days ago`
      if (diffInSeconds < 31536000) return `${Math.floor(diffInSeconds / 2592000)} months ago`
      return `${Math.floor(diffInSeconds / 31536000)} years ago`
    },
    
    // File size formatting
    formatFileSize: (bytes: number) => {
      if (bytes === 0) return '0 Bytes'
      const k = 1024
      const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB']
      const i = Math.floor(Math.log(bytes) / Math.log(k))
      return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
    },
    
    // Duration formatting (e.g., "2h 30m")
    formatDuration: (minutes: number) => {
      const hours = Math.floor(minutes / 60)
      const mins = minutes % 60
      
      if (hours === 0) return `${mins}m`
      if (mins === 0) return `${hours}h`
      return `${hours}h ${mins}m`
    },
    
    // Get current preferences
    preferences,
    
    // Currency utilities
    getCurrencySymbol: () => getCurrencySymbol(preferences.currency),
    getCurrencyInfo: () => getCurrencyInfo(preferences.currency),
    currencyIcon: getCurrencyIcon(preferences.currency),
    
    // Format currency with symbol only
    formatCurrencySymbol: (amount: number) => {
      const symbol = getCurrencySymbol(preferences.currency)
      // Use Indian number formatting for INR
      if (preferences.currency === 'INR') {
        const formattedNumber = new Intl.NumberFormat('en-IN').format(amount)
        return `${symbol}${formattedNumber}`
      }
      return `${symbol}${amount.toFixed(2)}`
    },
    
    // Format currency with symbol and code
    formatCurrencyWithCode: (amount: number) => {
      const currencyInfo = getCurrencyInfo(preferences.currency)
      // Use Indian number formatting for INR
      if (preferences.currency === 'INR') {
        const formattedNumber = new Intl.NumberFormat('en-IN').format(amount)
        return `${currencyInfo.symbol}${formattedNumber} ${currencyInfo.code}`
      }
      return `${currencyInfo.symbol}${amount.toFixed(2)} ${currencyInfo.code}`
    },
    
    // Indian number formatting with proper comma placement
    formatIndianNumber: (value: number, options?: Intl.NumberFormatOptions) => {
      return new Intl.NumberFormat('en-IN', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
        ...options
      }).format(value)
    },
    
    // Format large numbers with Indian comma system (lakhs, crores)
    formatIndianCurrency: (amount: number) => {
      console.log("Formatting amount:", amount);
      const symbol = getCurrencySymbol(preferences.currency)
      const formattedNumber = new Intl.NumberFormat('en-IN', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(amount)
      return `${symbol}${formattedNumber}`
    },
    
    // Format currency in short form (k, lakh, M)
    formatCurrencyShort: (amount: number) => {
      const symbol = getCurrencySymbol(preferences.currency)
      const absAmount = Math.abs(amount)
      const sign = amount < 0 ? '-' : ''
      
      // For millions (>= 1,000,000)
      if (absAmount >= 1000000) {
        const millions = absAmount / 1000000
        const formatted = millions % 1 === 0 ? millions.toString() : millions.toFixed(1)
        return `${sign}${symbol}${formatted}M`
      }
      
      // For lakhs (>= 100,000) - Indian numbering system
      if (absAmount >= 100000) {
        const lakhs = absAmount / 100000
        const formatted = lakhs % 1 === 0 ? lakhs.toString() : lakhs.toFixed(1)
        return `${sign}${symbol}${formatted} lakh`
      }
      
      // For thousands (>= 1,000)
      if (absAmount >= 1000) {
        const thousands = absAmount / 1000
        const formatted = thousands % 1 === 0 ? thousands.toString() : thousands.toFixed(1)
        return `${sign}${symbol}${formatted}k`
      }
      
      // For numbers less than 1000, show full number
      const formattedNumber = new Intl.NumberFormat('en-US', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(absAmount)
      return `${sign}${symbol}${formattedNumber}`
    },

    // Format with explicit currency code (project currency takes priority over settings)
    formatCurrencyFor: (amount: number, currencyCode?: string | null) => {
      const code = (currencyCode || preferences.currency || 'USD').toUpperCase().trim()
      const locale = code === 'INR' ? 'en-IN' : 'en-US'
      try {
        return new Intl.NumberFormat(locale, { style: 'currency', currency: code }).format(amount)
      } catch {
        return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)
      }
    },

    // Short format with explicit currency code
    formatCurrencyShortFor: (amount: number, currencyCode?: string | null) => {
      const code = (currencyCode || preferences.currency || 'USD').toUpperCase().trim()
      const symbol = getCurrencySymbol(code)
      const absAmount = Math.abs(amount)
      const sign = amount < 0 ? '-' : ''
      if (absAmount >= 1000000) return `${sign}${symbol}${(absAmount / 1000000).toFixed(1)}M`
      if (absAmount >= 100000) return `${sign}${symbol}${(absAmount / 100000).toFixed(1)} lakh`
      if (absAmount >= 1000) return `${sign}${symbol}${(absAmount / 1000).toFixed(1)}k`
      return `${sign}${symbol}${new Intl.NumberFormat('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(absAmount)}`
    },
  }
}
