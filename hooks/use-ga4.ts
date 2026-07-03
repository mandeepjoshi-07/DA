'use client'

import { useCallback } from 'react'
import { 
  trackEvent, 
  trackButtonClick, 
  trackFormSubmit, 
  trackSearch,
  trackSignUp,
  trackLogin,
  trackSubscription,
  trackError,
  trackTiming,
  setUserProperties,
  setUserId,
  trackPurchase,
  trackAddToCart,
  trackRemoveFromCart,
  GA4Event,
  GA4UserProperties,
  GA4PurchaseEvent,
  GA4AddToCartEvent
} from '@/lib/analytics'

// Main GA4 hook with all tracking functions
export function useGA4() {
  // Track custom events
  const trackCustomEvent = useCallback((event: GA4Event) => {
    trackEvent(event)
  }, [])

  // Track button clicks
  const trackClick = useCallback((buttonName: string, location?: string) => {
    trackButtonClick(buttonName, location)
  }, [])

  // Track form submissions
  const trackForm = useCallback((formName: string, success: boolean = true) => {
    trackFormSubmit(formName, success)
  }, [])

  // Track search queries
  const trackSearchQuery = useCallback((searchTerm: string, resultsCount?: number) => {
    trackSearch(searchTerm, resultsCount)
  }, [])

  // Track user authentication
  const trackUserSignUp = useCallback((method: string = 'email') => {
    trackSignUp(method)
  }, [])

  const trackUserLogin = useCallback((method: string = 'email') => {
    trackLogin(method)
  }, [])

  // Track subscriptions
  const trackUserSubscription = useCallback((planName: string, value: number, currency: string = 'USD') => {
    trackSubscription(planName, value, currency)
  }, [])

  // Track errors
  const trackUserError = useCallback((errorMessage: string, errorLocation: string, fatal: boolean = false) => {
    trackError(errorMessage, errorLocation, fatal)
  }, [])

  // Track performance
  const trackUserTiming = useCallback((name: string, value: number, category: string = 'performance') => {
    trackTiming(name, value, category)
  }, [])

  // Set user properties
  const setUser = useCallback((properties: GA4UserProperties) => {
    setUserProperties(properties)
  }, [])

  // Set user ID
  const setUserID = useCallback((userId: string) => {
    setUserId(userId)
  }, [])

  // Track e-commerce events
  const trackUserPurchase = useCallback((purchaseData: GA4PurchaseEvent) => {
    trackPurchase(purchaseData)
  }, [])

  const trackUserAddToCart = useCallback((cartData: GA4AddToCartEvent) => {
    trackAddToCart(cartData)
  }, [])

  const trackUserRemoveFromCart = useCallback((cartData: GA4AddToCartEvent) => {
    trackRemoveFromCart(cartData)
  }, [])

  return {
    // Event tracking
    trackEvent: trackCustomEvent,
    trackClick,
    trackForm,
    trackSearch: trackSearchQuery,
    
    // User tracking
    trackSignUp: trackUserSignUp,
    trackLogin: trackUserLogin,
    trackSubscription: trackUserSubscription,
    setUser,
    setUserId: setUserID,
    
    // Error and performance tracking
    trackError: trackUserError,
    trackTiming: trackUserTiming,
    
    // E-commerce tracking
    trackPurchase: trackUserPurchase,
    trackAddToCart: trackUserAddToCart,
    trackRemoveFromCart: trackUserRemoveFromCart,
  }
}

// Hook for tracking specific business events
export function useBusinessTracking() {
  const ga4 = useGA4()

  // Track project-related events
  const trackProjectCreated = useCallback((projectName: string, projectType: string) => {
    ga4.trackEvent({
      event_name: 'project_created',
      event_category: 'business',
      event_label: projectName,
      custom_parameters: {
        project_type: projectType,
      },
    })
  }, [ga4])

  const trackProjectUpdated = useCallback((projectName: string, updateType: string) => {
    ga4.trackEvent({
      event_name: 'project_updated',
      event_category: 'business',
      event_label: projectName,
      custom_parameters: {
        update_type: updateType,
      },
    })
  }, [ga4])

  const trackProjectCompleted = useCallback((projectName: string, duration: number) => {
    ga4.trackEvent({
      event_name: 'project_completed',
      event_category: 'business',
      event_label: projectName,
      custom_parameters: {
        duration_days: duration,
      },
    })
  }, [ga4])

  // Track worker-related events
  const trackWorkerAssigned = useCallback((workerName: string, projectName: string) => {
    ga4.trackEvent({
      event_name: 'worker_assigned',
      event_category: 'business',
      event_label: workerName,
      custom_parameters: {
        project_name: projectName,
      },
    })
  }, [ga4])

  const trackWorkerCheckIn = useCallback((workerName: string, location: string) => {
    ga4.trackEvent({
      event_name: 'worker_checkin',
      event_category: 'business',
      event_label: workerName,
      custom_parameters: {
        location,
      },
    })
  }, [ga4])

  const trackWorkerCheckOut = useCallback((workerName: string, duration: number) => {
    ga4.trackEvent({
      event_name: 'worker_checkout',
      event_category: 'business',
      event_label: workerName,
      custom_parameters: {
        duration_hours: duration,
      },
    })
  }, [ga4])

  // Track inventory events
  const trackItemAdded = useCallback((itemName: string, category: string, quantity: number) => {
    ga4.trackEvent({
      event_name: 'item_added',
      event_category: 'inventory',
      event_label: itemName,
      custom_parameters: {
        category,
        quantity,
      },
    })
  }, [ga4])

  const trackItemUpdated = useCallback((itemName: string, updateType: string) => {
    ga4.trackEvent({
      event_name: 'item_updated',
      event_category: 'inventory',
      event_label: itemName,
      custom_parameters: {
        update_type: updateType,
      },
    })
  }, [ga4])

  // Track maintenance events
  const trackMaintenanceScheduled = useCallback((equipmentName: string, maintenanceType: string) => {
    ga4.trackEvent({
      event_name: 'maintenance_scheduled',
      event_category: 'maintenance',
      event_label: equipmentName,
      custom_parameters: {
        maintenance_type: maintenanceType,
      },
    })
  }, [ga4])

  const trackMaintenanceCompleted = useCallback((equipmentName: string, duration: number) => {
    ga4.trackEvent({
      event_name: 'maintenance_completed',
      event_category: 'maintenance',
      event_label: equipmentName,
      custom_parameters: {
        duration_hours: duration,
      },
    })
  }, [ga4])

  // Track calculator usage
  const trackCalculatorUsed = useCallback((calculatorType: string, inputs: Record<string, any>) => {
    ga4.trackEvent({
      event_name: 'calculator_used',
      event_category: 'tools',
      event_label: calculatorType,
      custom_parameters: {
        calculator_type: calculatorType,
        input_count: Object.keys(inputs).length,
      },
    })
  }, [ga4])

  return {
    // Project tracking
    trackProjectCreated,
    trackProjectUpdated,
    trackProjectCompleted,
    
    // Associate tracking
    trackWorkerAssigned,
    trackWorkerCheckIn,
    trackWorkerCheckOut,
    
    // Inventory tracking
    trackItemAdded,
    trackItemUpdated,
    
    // Maintenance tracking
    trackMaintenanceScheduled,
    trackMaintenanceCompleted,
    
    // Tool tracking
    trackCalculatorUsed,
  }
}

// Hook for tracking user engagement
export function useEngagementTracking() {
  const ga4 = useGA4()

  // Track page engagement
  const trackPageEngagement = useCallback((pageName: string, timeSpent: number) => {
    ga4.trackEvent({
      event_name: 'page_engagement',
      event_category: 'engagement',
      event_label: pageName,
      value: timeSpent,
    })
  }, [ga4])

  // Track feature usage
  const trackFeatureUsed = useCallback((featureName: string, context?: string) => {
    ga4.trackEvent({
      event_name: 'feature_used',
      event_category: 'engagement',
      event_label: featureName,
      custom_parameters: {
        context: context || 'unknown',
      },
    })
  }, [ga4])

  // Track help/support usage
  const trackHelpAccessed = useCallback((helpTopic: string, source: string) => {
    ga4.trackEvent({
      event_name: 'help_accessed',
      event_category: 'engagement',
      event_label: helpTopic,
      custom_parameters: {
        source,
      },
    })
  }, [ga4])

  // Track file downloads
  const trackFileDownload = useCallback((fileName: string, fileType: string) => {
    ga4.trackEvent({
      event_name: 'file_download',
      event_category: 'engagement',
      event_label: fileName,
      custom_parameters: {
        file_type: fileType,
      },
    })
  }, [ga4])

  return {
    trackPageEngagement,
    trackFeatureUsed,
    trackHelpAccessed,
    trackFileDownload,
  }
}
