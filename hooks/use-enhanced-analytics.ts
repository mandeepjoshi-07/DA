/**
 * Enhanced Analytics Hook
 * 
 * This hook provides easy access to the enhanced analytics service
 * with proper TypeScript support and meaningful event names.
 */

'use client'

import { useCallback, useContext } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { 
  analyticsService,
  trackUserLogin,
  trackUserLogout,
  trackUserSignup,
  trackPageView,
  trackButtonClick,
  trackFormSubmit,
  trackProjectCreated,
  trackProjectUpdated,
  trackTaskCreated,
  trackTaskStatusChanged,
  trackTasksBulkCompleted,
  trackWorkerCheckIn,
  trackWorkerCheckOut,
  trackTimeTrackingStarted,
  trackTimeTrackingStopped,
  trackCalculatorUsed,
  trackError,
  trackFileDownload,
  trackNotificationSent,
  trackCustomEvent,
  type EnhancedGA4Event
} from '@/lib/analytics-service'

// Enhanced analytics hook with user context
export function useEnhancedAnalytics() {
  const { user } = useAuth()

  // Get user context for events
  const getUserContext = useCallback((): EnhancedGA4Event['user_context'] => {
    if (!user) return undefined
    
    return {
      user_id: user.id,
      user_role: user.role,
      user_company: user.company?.id || (typeof user.company === 'string' ? user.company : undefined),
      user_email: user.email
    }
  }, [user])

  // Get page context for events
  const getPageContext = useCallback((): EnhancedGA4Event['page_context'] => {
    if (typeof window === 'undefined') return undefined
    
    return {
      page_title: document.title,
      page_path: window.location.pathname,
      page_section: getPageSection(window.location.pathname),
      page_category: getPageCategory(window.location.pathname)
    }
  }, [])

  // Helper function to determine page section
  const getPageSection = (pathname: string): string => {
    const sections = {
      '/dashboard': 'Dashboard',
      '/workers': 'Workers',
      '/projects': 'Projects',
      '/admin': 'Admin',
      '/super-admin': 'Super Admin',
      '/auth': 'Authentication',
      '/': 'Home',
      '/about': 'About',
      '/contact': 'Contact',
      '/help': 'Help',
      '/docs': 'Documentation'
    }
    
    for (const [path, section] of Object.entries(sections)) {
      if (pathname.startsWith(path)) {
        return section
      }
    }
    
    return 'Unknown'
  }

  // Helper function to determine page category
  const getPageCategory = (pathname: string): string => {
    if (pathname.startsWith('/dashboard')) return 'Dashboard'
    if (pathname.startsWith('/workers')) return 'Associate Management'
    if (pathname.startsWith('/projects')) return 'Project Management'
    if (pathname.startsWith('/admin')) return 'Administration'
    if (pathname.startsWith('/super-admin')) return 'Super Administration'
    if (pathname.startsWith('/auth')) return 'Authentication'
    if (pathname.startsWith('/')) return 'Public'
    
    return 'Unknown'
  }

  // User Actions
  const trackLogin = useCallback((method: string = 'email') => {
    trackUserLogin(method, getUserContext())
  }, [getUserContext])

  const trackLogout = useCallback(() => {
    trackUserLogout(getUserContext())
  }, [getUserContext])

  const trackSignup = useCallback((method: string = 'email') => {
    trackUserSignup(method, getUserContext())
  }, [getUserContext])

  // Page Tracking
  const trackPage = useCallback((pageData: {
    page_title: string
    page_path: string
    page_section?: string
    page_category?: string
  }) => {
    trackPageView({
      ...pageData,
      user_context: getUserContext()
    })
  }, [getUserContext])

  // Button Clicks
  const trackClick = useCallback((buttonName: string, location?: string, businessContext?: EnhancedGA4Event['business_context']) => {
    trackButtonClick(buttonName, location, {
      user_context: getUserContext(),
      page_context: getPageContext(),
      business_context: businessContext
    })
  }, [getUserContext, getPageContext])

  // Form Submissions
  const trackForm = useCallback((formName: string, success: boolean = true, businessContext?: EnhancedGA4Event['business_context']) => {
    trackFormSubmit(formName, success, {
      user_context: getUserContext(),
      page_context: getPageContext(),
      business_context: businessContext
    })
  }, [getUserContext, getPageContext])

  // Project Management
  const trackProject = useCallback((action: 'created' | 'updated', projectName: string, projectType?: string, updateType?: string) => {
    const businessContext = {
      project_name: projectName,
      project_type: projectType,
      project_id: undefined // Can be added if available
    }

    if (action === 'created') {
      trackProjectCreated(projectName, projectType || 'Unknown', {
        user_context: getUserContext(),
        business_context: businessContext
      })
    } else {
      trackProjectUpdated(projectName, updateType || 'General Update', {
        user_context: getUserContext(),
        business_context: businessContext
      })
    }
  }, [getUserContext])

  // Task Management
  const trackTask = useCallback((action: 'created' | 'status_changed', taskName: string, projectName?: string, oldStatus?: string, newStatus?: string) => {
    const businessContext = {
      task_name: taskName,
      project_name: projectName,
      task_id: undefined // Can be added if available
    }

    if (action === 'created') {
      trackTaskCreated(taskName, projectName || 'Unknown Project', {
        user_context: getUserContext(),
        business_context: businessContext
      })
    } else if (action === 'status_changed' && oldStatus && newStatus) {
      trackTaskStatusChanged(taskName, oldStatus, newStatus, {
        user_context: getUserContext(),
        business_context: businessContext
      })
    }
  }, [getUserContext])

  // Bulk Task Operations
  const trackBulkTasks = useCallback((action: 'completed', taskCount: number, projectName: string) => {
    const businessContext = {
      project_name: projectName,
      project_id: undefined // Can be added if available
    }

    if (action === 'completed') {
      trackTasksBulkCompleted(taskCount, projectName, {
        user_context: getUserContext(),
        business_context: businessContext
      })
    }
  }, [getUserContext])

  // Associate Management
  const trackWorker = useCallback((action: 'checkin' | 'checkout', workerName: string, location?: string, duration?: number) => {
    const businessContext = {
      worker_name: workerName,
      worker_id: undefined // Can be added if available
    }

    if (action === 'checkin') {
      trackWorkerCheckIn(workerName, location || 'Unknown Location', {
        user_context: getUserContext(),
        business_context: businessContext
      })
    } else if (action === 'checkout' && duration !== undefined) {
      trackWorkerCheckOut(workerName, duration, {
        user_context: getUserContext(),
        business_context: businessContext
      })
    }
  }, [getUserContext])

  // Time Tracking
  const trackTime = useCallback((action: 'started' | 'stopped', taskName: string, duration?: number) => {
    const businessContext = {
      task_name: taskName,
      task_id: undefined // Can be added if available
    }

    if (action === 'started') {
      trackTimeTrackingStarted(taskName, {
        user_context: getUserContext(),
        business_context: businessContext
      })
    } else if (action === 'stopped' && duration !== undefined) {
      trackTimeTrackingStopped(taskName, duration, {
        user_context: getUserContext(),
        business_context: businessContext
      })
    }
  }, [getUserContext])

  // Calculator Usage
  const trackCalculator = useCallback((calculatorType: string, inputs: Record<string, any>) => {
    trackCalculatorUsed(calculatorType, inputs, {
      user_context: getUserContext(),
      feature_context: {
        calculator_type: calculatorType,
        tool_name: calculatorType
      }
    })
  }, [getUserContext])

  // Error Tracking
  const trackErrorEvent = useCallback((errorMessage: string, errorLocation: string, fatal: boolean = false) => {
    trackError(errorMessage, errorLocation, fatal, {
      user_context: getUserContext(),
      performance_context: {
        error_message: errorMessage,
        error_location: errorLocation
      }
    })
  }, [getUserContext])

  // File Operations
  const trackFile = useCallback((action: 'downloaded', fileName: string, fileType: string, fileSize?: number) => {
    if (action === 'downloaded') {
      trackFileDownload(fileName, fileType, fileSize, {
        user_context: getUserContext(),
        file_context: {
          file_name: fileName,
          file_type: fileType,
          file_size: fileSize
        }
      })
    }
  }, [getUserContext])

  // Notifications
  const trackNotification = useCallback((notificationType: string, recipient: string, businessContext?: EnhancedGA4Event['business_context']) => {
    trackNotificationSent(notificationType, recipient, {
      user_context: getUserContext(),
      business_context: businessContext
    })
  }, [getUserContext])

  // Custom Events
  const trackCustom = useCallback((event: EnhancedGA4Event) => {
    // Add user and page context if not already provided
    const enhancedEvent: EnhancedGA4Event = {
      ...event,
      user_context: event.user_context || getUserContext(),
      page_context: event.page_context || getPageContext()
    }
    
    trackCustomEvent(enhancedEvent)
  }, [getUserContext, getPageContext])

  // Business-specific tracking methods
  const trackBusinessEvent = useCallback((eventName: string, eventLabel: string, businessContext?: EnhancedGA4Event['business_context'], customParameters?: Record<string, any>) => {
    trackCustom({
      event_name: eventName as any, // Type assertion for flexibility
      event_category: 'business_operation',
      event_label: eventLabel,
      user_context: getUserContext(),
      page_context: getPageContext(),
      business_context: businessContext,
      custom_parameters: customParameters
    })
  }, [getUserContext, getPageContext])

  // Engagement tracking
  const trackEngagement = useCallback((action: string, target: string, context?: string) => {
    trackCustom({
      event_name: 'feature_accessed' as any, // Use a valid event name
      event_category: 'user_engagement',
      event_label: `${action} ${target}${context ? ` (${context})` : ''}`,
      user_context: getUserContext(),
      page_context: getPageContext(),
      custom_parameters: {
        engagement_action: action,
        engagement_target: target,
        engagement_context: context
      }
    })
  }, [getUserContext, getPageContext])

  return {
    // User actions
    trackLogin,
    trackLogout,
    trackSignup,
    
    // Page tracking
    trackPage,
    
    // Interactions
    trackClick,
    trackForm,
    
    // Business operations
    trackProject,
    trackTask,
    trackBulkTasks,
    trackWorker,
    trackTime,
    
    // Tools and features
    trackCalculator,
    
    // System events
    trackError: trackErrorEvent,
    trackFile,
    trackNotification,
    
    // Custom tracking
    trackCustom,
    trackBusinessEvent,
    trackEngagement,
    
    // Context helpers
    getUserContext,
    getPageContext
  }
}

// Export the hook
export default useEnhancedAnalytics
