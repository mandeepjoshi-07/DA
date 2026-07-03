/**
 * Enhanced Google Analytics 4 Service
 * 
 * This service provides structured, meaningful analytics tracking with
 * proper naming conventions and comprehensive logging.
 */

import {
  trackEvent as baseTrackEvent,
  trackPageView as baseTrackPageView,
  isGA4Enabled
} from './analytics'
import {
  EVENT_CATEGORIES,
  USER_EVENTS,
  BUSINESS_EVENTS,
  SYSTEM_EVENTS,
  TOOL_EVENTS,
  FILE_EVENTS,
  ECOMMERCE_EVENTS,
  EVENT_PARAMETERS,
  EVENT_LABELS,
  createEventName,
  createEventLabel,
  type EventCategory,
  type AllEventNames,
  type EventParameter
} from './analytics-events'

// Enhanced event interface with better typing
export interface EnhancedGA4Event {
  event_name: AllEventNames
  event_category: EventCategory
  event_label: string
  value?: number
  custom_parameters?: Record<string, any>
  user_context?: {
    user_id?: string
    user_role?: string
    user_company?: string
    user_email?: string
  }
  page_context?: {
    page_title?: string
    page_path?: string
    page_section?: string
    page_category?: string
  }
  business_context?: {
    project_id?: string
    project_name?: string
    project_type?: string
    task_id?: string
    task_name?: string
    stage_id?: string
    stage_name?: string
    worker_id?: string
    worker_name?: string
  }
  performance_context?: {
    load_time?: number
    response_time?: number
    error_message?: string
    error_code?: string
    error_location?: string
  }
  feature_context?: {
    feature_name?: string
    feature_version?: string
    tool_name?: string
    calculator_type?: string
  }
  file_context?: {
    file_name?: string
    file_type?: string
    file_size?: number
    download_url?: string
  }
  ecommerce_context?: {
    plan_name?: string
    plan_price?: number
    currency?: string
    transaction_id?: string
    payment_method?: string
  }
}

// Enhanced analytics service class
export class AnalyticsService {
  private static instance: AnalyticsService
  private isEnabled: boolean = false

  constructor() {
    this.isEnabled = isGA4Enabled() as any;
    if (this.isEnabled) {
      console.log('')
    } else {
      console.warn('')
    }
  }

  static getInstance(): AnalyticsService {
    if (!AnalyticsService.instance) {
      AnalyticsService.instance = new AnalyticsService()
    }
    return AnalyticsService.instance
  }

  // Core tracking method with enhanced logging
  private track(event: EnhancedGA4Event): void {
    if (!this.isEnabled) {
      console.log('')
      return
    }

    // Log the event for debugging
    this.logEvent(event)

    // Prepare the event for GA4
    const ga4Event = {
      event_name: event.event_name,
      event_category: event.event_category,
      event_label: event.event_label,
      value: event.value,
      custom_parameters: {
        // Merge all context objects into custom_parameters
        ...event.user_context,
        ...event.page_context,
        ...event.business_context,
        ...event.performance_context,
        ...event.feature_context,
        ...event.file_context,
        ...event.ecommerce_context,
        ...event.custom_parameters,
        // Add timestamp
        timestamp: new Date().toISOString(),
        // Add session info
        session_id: this.getSessionId(),
        // Add page info
        page_url: window.location.href,
        page_referrer: document.referrer,
        // Add user agent info
        user_agent: navigator.userAgent,
        // Add screen info
        screen_resolution: `${screen.width}x${screen.height}`,
        // Add viewport info
        viewport_size: `${window.innerWidth}x${window.innerHeight}`
      }
    }

    // Send to GA4
    baseTrackEvent(ga4Event)
  }

  // Enhanced logging for better debugging
  private logEvent(event: EnhancedGA4Event): void {
    const logData = {
      event: event.event_name,
      category: event.event_category,
      label: event.event_label,
      value: event.value,
      contexts: {
        user: event.user_context,
        page: event.page_context,
        business: event.business_context,
        performance: event.performance_context,
        feature: event.feature_context,
        file: event.file_context,
        ecommerce: event.ecommerce_context
      },
      custom: event.custom_parameters,
      timestamp: new Date().toISOString()
    }

    console.log('')
  }

  // Get or create session ID
  private getSessionId(): string {
    let sessionId = sessionStorage.getItem('ga4_session_id')
    if (!sessionId) {
      sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      sessionStorage.setItem('ga4_session_id', sessionId)
    }
    return sessionId
  }

  // User Action Events
  trackUserLogin(method: string = 'email', userContext?: EnhancedGA4Event['user_context']): void {
    this.track({
      event_name: USER_EVENTS.USER_LOGIN,
      event_category: EVENT_CATEGORIES.USER_ACTION,
      event_label: createEventLabel('User Login', method),
      user_context: userContext,
      custom_parameters: {
        login_method: method,
        login_timestamp: new Date().toISOString()
      }
    })
  }

  trackUserLogout(userContext?: EnhancedGA4Event['user_context']): void {
    this.track({
      event_name: USER_EVENTS.USER_LOGOUT,
      event_category: EVENT_CATEGORIES.USER_ACTION,
      event_label: createEventLabel('User Logout'),
      user_context: userContext,
      custom_parameters: {
        logout_timestamp: new Date().toISOString()
      }
    })
  }

  trackUserSignup(method: string = 'email', userContext?: EnhancedGA4Event['user_context']): void {
    this.track({
      event_name: USER_EVENTS.USER_SIGNUP,
      event_category: EVENT_CATEGORIES.USER_ACTION,
      event_label: createEventLabel('User Signup', method),
      user_context: userContext,
      custom_parameters: {
        signup_method: method,
        signup_timestamp: new Date().toISOString()
      }
    })
  }

  // Page View Events
  trackPageView(pageData: {
    page_title: string
    page_path: string
    page_section?: string
    page_category?: string
    user_context?: EnhancedGA4Event['user_context']
  }): void {
    this.track({
      event_name: USER_EVENTS.PAGE_VIEW,
      event_category: EVENT_CATEGORIES.USER_NAVIGATION,
      event_label: createEventLabel('Page View', pageData.page_title),
      page_context: {
        page_title: pageData.page_title,
        page_path: pageData.page_path,
        page_section: pageData.page_section,
        page_category: pageData.page_category
      },
      user_context: pageData.user_context,
      custom_parameters: {
        page_load_time: performance.now(),
        navigation_type: 'page_view'
      }
    })
  }

  // Button Click Events
  trackButtonClick(buttonName: string, location?: string, context?: {
    user_context?: EnhancedGA4Event['user_context']
    page_context?: EnhancedGA4Event['page_context']
    business_context?: EnhancedGA4Event['business_context']
  }): void {
    this.track({
      event_name: USER_EVENTS.BUTTON_CLICK,
      event_category: EVENT_CATEGORIES.USER_ENGAGEMENT,
      event_label: createEventLabel('Button Click', buttonName, location),
      user_context: context?.user_context,
      page_context: context?.page_context,
      business_context: context?.business_context,
      custom_parameters: {
        button_name: buttonName,
        button_location: location,
        click_timestamp: new Date().toISOString()
      }
    })
  }

  // Form Events
  trackFormSubmit(formName: string, success: boolean = true, context?: {
    user_context?: EnhancedGA4Event['user_context']
    page_context?: EnhancedGA4Event['page_context']
    business_context?: EnhancedGA4Event['business_context']
  }): void {
    this.track({
      event_name: USER_EVENTS.FORM_SUBMIT,
      event_category: EVENT_CATEGORIES.USER_ENGAGEMENT,
      event_label: createEventLabel('Form Submit', formName, success ? 'Success' : 'Failed'),
      value: success ? 1 : 0,
      user_context: context?.user_context,
      page_context: context?.page_context,
      business_context: context?.business_context,
      custom_parameters: {
        form_name: formName,
        form_success: success,
        submit_timestamp: new Date().toISOString()
      }
    })
  }

  // Project Management Events
  trackProjectCreated(projectName: string, projectType: string, context?: {
    user_context?: EnhancedGA4Event['user_context']
    business_context?: EnhancedGA4Event['business_context']
  }): void {
    this.track({
      event_name: BUSINESS_EVENTS.PROJECT_CREATED,
      event_category: EVENT_CATEGORIES.PROJECT_MANAGEMENT,
      event_label: createEventLabel('Project Created', projectName, projectType),
      user_context: context?.user_context,
      business_context: {
        project_name: projectName,
        project_type: projectType,
        ...context?.business_context
      },
      custom_parameters: {
        project_creation_timestamp: new Date().toISOString()
      }
    })
  }

  trackProjectUpdated(projectName: string, updateType: string, context?: {
    user_context?: EnhancedGA4Event['user_context']
    business_context?: EnhancedGA4Event['business_context']
  }): void {
    this.track({
      event_name: BUSINESS_EVENTS.PROJECT_UPDATED,
      event_category: EVENT_CATEGORIES.PROJECT_MANAGEMENT,
      event_label: createEventLabel('Project Updated', projectName, updateType),
      user_context: context?.user_context,
      business_context: {
        project_name: projectName,
        ...context?.business_context
      },
      custom_parameters: {
        update_type: updateType,
        update_timestamp: new Date().toISOString()
      }
    })
  }

  // Task Management Events
  trackTaskCreated(taskName: string, projectName: string, context?: {
    user_context?: EnhancedGA4Event['user_context']
    business_context?: EnhancedGA4Event['business_context']
  }): void {
    this.track({
      event_name: BUSINESS_EVENTS.TASK_CREATED,
      event_category: EVENT_CATEGORIES.TASK_MANAGEMENT,
      event_label: createEventLabel('Task Created', taskName, projectName),
      user_context: context?.user_context,
      business_context: {
        task_name: taskName,
        project_name: projectName,
        ...context?.business_context
      },
      custom_parameters: {
        task_creation_timestamp: new Date().toISOString()
      }
    })
  }

  trackTaskStatusChanged(taskName: string, oldStatus: string, newStatus: string, context?: {
    user_context?: EnhancedGA4Event['user_context']
    business_context?: EnhancedGA4Event['business_context']
  }): void {
    this.track({
      event_name: BUSINESS_EVENTS.TASK_STATUS_CHANGED,
      event_category: EVENT_CATEGORIES.TASK_MANAGEMENT,
      event_label: createEventLabel('Task Status Changed', taskName, `${oldStatus} → ${newStatus}`),
      user_context: context?.user_context,
      business_context: {
        task_name: taskName,
        ...context?.business_context
      },
      custom_parameters: {
        old_status: oldStatus,
        new_status: newStatus,
        status_change_timestamp: new Date().toISOString()
      }
    })
  }

  trackTasksBulkCompleted(taskCount: number, projectName: string, context?: {
    user_context?: EnhancedGA4Event['user_context']
    business_context?: EnhancedGA4Event['business_context']
  }): void {
    this.track({
      event_name: BUSINESS_EVENTS.TASKS_BULK_COMPLETED,
      event_category: EVENT_CATEGORIES.TASK_MANAGEMENT,
      event_label: createEventLabel('Tasks Bulk Completed', `${taskCount} tasks`, projectName),
      value: taskCount,
      user_context: context?.user_context,
      business_context: {
        project_name: projectName,
        ...context?.business_context
      },
      custom_parameters: {
        task_count: taskCount,
        bulk_completion_timestamp: new Date().toISOString()
      }
    })
  }

  // Associate Management Events
  trackWorkerCheckIn(workerName: string, location: string, context?: {
    user_context?: EnhancedGA4Event['user_context']
    business_context?: EnhancedGA4Event['business_context']
  }): void {
    this.track({
      event_name: BUSINESS_EVENTS.WORKER_CHECKED_IN,
      event_category: EVENT_CATEGORIES.WORKER_MANAGEMENT,
      event_label: createEventLabel('Associate Checked In', workerName, location),
      user_context: context?.user_context,
      business_context: {
        worker_name: workerName,
        ...context?.business_context
      },
      custom_parameters: {
        checkin_location: location,
        checkin_timestamp: new Date().toISOString()
      }
    })
  }

  trackWorkerCheckOut(workerName: string, duration: number, context?: {
    user_context?: EnhancedGA4Event['user_context']
    business_context?: EnhancedGA4Event['business_context']
  }): void {
    this.track({
      event_name: BUSINESS_EVENTS.WORKER_CHECKED_OUT,
      event_category: EVENT_CATEGORIES.WORKER_MANAGEMENT,
      event_label: createEventLabel('Associate Checked Out', workerName, `${duration} minutes`),
      value: duration,
      user_context: context?.user_context,
      business_context: {
        worker_name: workerName,
        ...context?.business_context
      },
      custom_parameters: {
        session_duration: duration,
        checkout_timestamp: new Date().toISOString()
      }
    })
  }

  // Time Tracking Events
  trackTimeTrackingStarted(taskName: string, context?: {
    user_context?: EnhancedGA4Event['user_context']
    business_context?: EnhancedGA4Event['business_context']
  }): void {
    this.track({
      event_name: BUSINESS_EVENTS.TIME_TRACKING_STARTED,
      event_category: EVENT_CATEGORIES.TASK_MANAGEMENT,
      event_label: createEventLabel('Time Tracking Started', taskName),
      user_context: context?.user_context,
      business_context: {
        task_name: taskName,
        ...context?.business_context
      },
      custom_parameters: {
        tracking_start_timestamp: new Date().toISOString()
      }
    })
  }

  trackTimeTrackingStopped(taskName: string, duration: number, context?: {
    user_context?: EnhancedGA4Event['user_context']
    business_context?: EnhancedGA4Event['business_context']
  }): void {
    this.track({
      event_name: BUSINESS_EVENTS.TIME_TRACKING_STOPPED,
      event_category: EVENT_CATEGORIES.TASK_MANAGEMENT,
      event_label: createEventLabel('Time Tracking Stopped', taskName, `${duration} minutes`),
      value: duration,
      user_context: context?.user_context,
      business_context: {
        task_name: taskName,
        ...context?.business_context
      },
      custom_parameters: {
        tracking_duration: duration,
        tracking_stop_timestamp: new Date().toISOString()
      }
    })
  }

  // Calculator Events
  trackCalculatorUsed(calculatorType: string, inputs: Record<string, any>, context?: {
    user_context?: EnhancedGA4Event['user_context']
    feature_context?: EnhancedGA4Event['feature_context']
  }): void {
    this.track({
      event_name: TOOL_EVENTS.CALCULATOR_USED,
      event_category: EVENT_CATEGORIES.CALCULATOR,
      event_label: createEventLabel('Calculator Used', calculatorType),
      user_context: context?.user_context,
      feature_context: {
        calculator_type: calculatorType,
        ...context?.feature_context
      },
      custom_parameters: {
        calculator_inputs: inputs,
        calculation_timestamp: new Date().toISOString()
      }
    })
  }

  // Error Events
  trackError(errorMessage: string, errorLocation: string, fatal: boolean = false, context?: {
    user_context?: EnhancedGA4Event['user_context']
    performance_context?: EnhancedGA4Event['performance_context']
  }): void {
    this.track({
      event_name: SYSTEM_EVENTS.ERROR_OCCURRED,
      event_category: EVENT_CATEGORIES.ERROR_EVENT,
      event_label: createEventLabel('Error Occurred', errorLocation, fatal ? 'Fatal' : 'Non-fatal'),
      value: fatal ? 1 : 0,
      user_context: context?.user_context,
      performance_context: {
        error_message: errorMessage,
        error_location: errorLocation,
        ...context?.performance_context
      },
      custom_parameters: {
        error_fatal: fatal,
        error_timestamp: new Date().toISOString()
      }
    })
  }

  // File Events
  trackFileDownload(fileName: string, fileType: string, fileSize?: number, context?: {
    user_context?: EnhancedGA4Event['user_context']
    file_context?: EnhancedGA4Event['file_context']
  }): void {
    this.track({
      event_name: FILE_EVENTS.FILE_DOWNLOADED,
      event_category: EVENT_CATEGORIES.DOWNLOAD,
      event_label: createEventLabel('File Downloaded', fileName, fileType),
      user_context: context?.user_context,
      file_context: {
        file_name: fileName,
        file_type: fileType,
        file_size: fileSize,
        ...context?.file_context
      },
      custom_parameters: {
        download_timestamp: new Date().toISOString()
      }
    })
  }

  // Notification Events
  trackNotificationSent(notificationType: string, recipient: string, context?: {
    user_context?: EnhancedGA4Event['user_context']
    business_context?: EnhancedGA4Event['business_context']
  }): void {
    this.track({
      event_name: SYSTEM_EVENTS.NOTIFICATION_SENT,
      event_category: EVENT_CATEGORIES.NOTIFICATION,
      event_label: createEventLabel('Notification Sent', notificationType, recipient),
      user_context: context?.user_context,
      business_context: context?.business_context,
      custom_parameters: {
        notification_type: notificationType,
        notification_recipient: recipient,
        notification_timestamp: new Date().toISOString()
      }
    })
  }

  // Generic event tracking method
  trackCustomEvent(event: EnhancedGA4Event): void {
    this.track(event)
  }
}

// Export singleton instance
export const analyticsService = AnalyticsService.getInstance()

// Export convenience functions
export const trackUserLogin = (method?: string, userContext?: EnhancedGA4Event['user_context']) =>
  analyticsService.trackUserLogin(method, userContext)

export const trackUserLogout = (userContext?: EnhancedGA4Event['user_context']) =>
  analyticsService.trackUserLogout(userContext)

export const trackUserSignup = (method?: string, userContext?: EnhancedGA4Event['user_context']) =>
  analyticsService.trackUserSignup(method, userContext)

export const trackPageView = (pageData: Parameters<typeof analyticsService.trackPageView>[0]) =>
  analyticsService.trackPageView(pageData)

export const trackButtonClick = (buttonName: string, location?: string, context?: Parameters<typeof analyticsService.trackButtonClick>[2]) =>
  analyticsService.trackButtonClick(buttonName, location, context)

export const trackFormSubmit = (formName: string, success?: boolean, context?: Parameters<typeof analyticsService.trackFormSubmit>[2]) =>
  analyticsService.trackFormSubmit(formName, success, context)

export const trackProjectCreated = (projectName: string, projectType: string, context?: Parameters<typeof analyticsService.trackProjectCreated>[2]) =>
  analyticsService.trackProjectCreated(projectName, projectType, context)

export const trackProjectUpdated = (projectName: string, updateType: string, context?: Parameters<typeof analyticsService.trackProjectUpdated>[2]) =>
  analyticsService.trackProjectUpdated(projectName, updateType, context)

export const trackTaskCreated = (taskName: string, projectName: string, context?: Parameters<typeof analyticsService.trackTaskCreated>[2]) =>
  analyticsService.trackTaskCreated(taskName, projectName, context)

export const trackTaskStatusChanged = (taskName: string, oldStatus: string, newStatus: string, context?: Parameters<typeof analyticsService.trackTaskStatusChanged>[3]) =>
  analyticsService.trackTaskStatusChanged(taskName, oldStatus, newStatus, context)

export const trackTasksBulkCompleted = (taskCount: number, projectName: string, context?: Parameters<typeof analyticsService.trackTasksBulkCompleted>[2]) =>
  analyticsService.trackTasksBulkCompleted(taskCount, projectName, context)

export const trackWorkerCheckIn = (workerName: string, location: string, context?: Parameters<typeof analyticsService.trackWorkerCheckIn>[2]) =>
  analyticsService.trackWorkerCheckIn(workerName, location, context)

export const trackWorkerCheckOut = (workerName: string, duration: number, context?: Parameters<typeof analyticsService.trackWorkerCheckOut>[2]) =>
  analyticsService.trackWorkerCheckOut(workerName, duration, context)

export const trackTimeTrackingStarted = (taskName: string, context?: Parameters<typeof analyticsService.trackTimeTrackingStarted>[1]) =>
  analyticsService.trackTimeTrackingStarted(taskName, context)

export const trackTimeTrackingStopped = (taskName: string, duration: number, context?: Parameters<typeof analyticsService.trackTimeTrackingStopped>[2]) =>
  analyticsService.trackTimeTrackingStopped(taskName, duration, context)

export const trackCalculatorUsed = (calculatorType: string, inputs: Record<string, any>, context?: Parameters<typeof analyticsService.trackCalculatorUsed>[2]) =>
  analyticsService.trackCalculatorUsed(calculatorType, inputs, context)

export const trackError = (errorMessage: string, errorLocation: string, fatal?: boolean, context?: Parameters<typeof analyticsService.trackError>[3]) =>
  analyticsService.trackError(errorMessage, errorLocation, fatal, context)

export const trackFileDownload = (fileName: string, fileType: string, fileSize?: number, context?: Parameters<typeof analyticsService.trackFileDownload>[3]) =>
  analyticsService.trackFileDownload(fileName, fileType, fileSize, context)

export const trackNotificationSent = (notificationType: string, recipient: string, context?: Parameters<typeof analyticsService.trackNotificationSent>[2]) =>
  analyticsService.trackNotificationSent(notificationType, recipient, context)

export const trackCustomEvent = (event: EnhancedGA4Event) =>
  analyticsService.trackCustomEvent(event)
