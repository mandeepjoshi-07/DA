/**
 * Google Analytics 4 Event Naming Conventions
 * 
 * This file defines standardized event names, categories, and parameters
 * for consistent and meaningful analytics tracking across the application.
 */

// Event Categories
export const EVENT_CATEGORIES = {
  // User Actions
  USER_ACTION: 'user_action',
  USER_ENGAGEMENT: 'user_engagement',
  USER_NAVIGATION: 'user_navigation',
  
  // Business Operations
  BUSINESS_OPERATION: 'business_operation',
  PROJECT_MANAGEMENT: 'project_management',
  TASK_MANAGEMENT: 'task_management',
  WORKER_MANAGEMENT: 'worker_management',
  
  // System Events
  SYSTEM_EVENT: 'system_event',
  ERROR_EVENT: 'error_event',
  PERFORMANCE_EVENT: 'performance_event',
  
  // E-commerce
  ECOMMERCE: 'ecommerce',
  SUBSCRIPTION: 'subscription',
  
  // Tools & Features
  TOOLS: 'tools',
  CALCULATOR: 'calculator',
  INVENTORY: 'inventory',
  MAINTENANCE: 'maintenance',
  
  // Communication
  NOTIFICATION: 'notification',
  COMMUNICATION: 'communication',
  
  // File Operations
  FILE_OPERATION: 'file_operation',
  DOWNLOAD: 'download',
  UPLOAD: 'upload'
} as const

// Event Names - User Actions
export const USER_EVENTS = {
  // Authentication
  USER_LOGIN: 'user_login',
  USER_LOGOUT: 'user_logout',
  USER_SIGNUP: 'user_signup',
  USER_PASSWORD_RESET: 'user_password_reset',
  
  // Navigation
  PAGE_VIEW: 'page_view',
  PAGE_LEAVE: 'page_leave',
  SECTION_VIEW: 'section_view',
  
  // Engagement
  BUTTON_CLICK: 'button_click',
  LINK_CLICK: 'link_click',
  FORM_SUBMIT: 'form_submit',
  FORM_ABANDON: 'form_abandon',
  SEARCH_PERFORMED: 'search_performed',
  FILTER_APPLIED: 'filter_applied',
  
  // Feature Usage
  FEATURE_ACCESSED: 'feature_accessed',
  FEATURE_USED: 'feature_used',
  HELP_ACCESSED: 'help_accessed',
  TUTORIAL_STARTED: 'tutorial_started',
  TUTORIAL_COMPLETED: 'tutorial_completed'
} as const

// Event Names - Business Operations
export const BUSINESS_EVENTS = {
  // Project Management
  PROJECT_CREATED: 'project_created',
  PROJECT_UPDATED: 'project_updated',
  PROJECT_DELETED: 'project_deleted',
  PROJECT_COMPLETED: 'project_completed',
  PROJECT_ARCHIVED: 'project_archived',
  PROJECT_RESTORED: 'project_restored',
  
  // Task Management
  TASK_CREATED: 'task_created',
  TASK_UPDATED: 'task_updated',
  TASK_DELETED: 'task_deleted',
  TASK_COMPLETED: 'task_completed',
  TASK_ASSIGNED: 'task_assigned',
  TASK_UNASSIGNED: 'task_unassigned',
  TASK_STATUS_CHANGED: 'task_status_changed',
  TASK_PRIORITY_CHANGED: 'task_priority_changed',
  TASK_DUE_DATE_CHANGED: 'task_due_date_changed',
  
  // Bulk Operations
  TASKS_BULK_UPDATED: 'tasks_bulk_updated',
  TASKS_BULK_COMPLETED: 'tasks_bulk_completed',
  TASKS_BULK_DELETED: 'tasks_bulk_deleted',
  
  // Stage Management
  STAGE_CREATED: 'stage_created',
  STAGE_UPDATED: 'stage_updated',
  STAGE_DELETED: 'stage_deleted',
  STAGE_COMPLETED: 'stage_completed',
  STAGE_STARTED: 'stage_started',
  STAGE_PAUSED: 'stage_paused',
  STAGE_REOPENED: 'stage_reopened',
  
  // Worker Management
  WORKER_ASSIGNED: 'worker_assigned',
  WORKER_UNASSIGNED: 'worker_unassigned',
  WORKER_CHECKED_IN: 'worker_checked_in',
  WORKER_CHECKED_OUT: 'worker_checked_out',
  WORKER_LOCATION_UPDATED: 'worker_location_updated',
  WORKER_SESSION_STARTED: 'worker_session_started',
  WORKER_SESSION_ENDED: 'worker_session_ended',
  
  // Time Tracking
  TIME_TRACKING_STARTED: 'time_tracking_started',
  TIME_TRACKING_STOPPED: 'time_tracking_stopped',
  TIME_TRACKING_PAUSED: 'time_tracking_paused',
  TIME_TRACKING_RESUMED: 'time_tracking_resumed'
} as const

// Event Names - System Events
export const SYSTEM_EVENTS = {
  // Errors
  ERROR_OCCURRED: 'error_occurred',
  API_ERROR: 'api_error',
  VALIDATION_ERROR: 'validation_error',
  NETWORK_ERROR: 'network_error',
  
  // Performance
  PAGE_LOAD_TIME: 'page_load_time',
  API_RESPONSE_TIME: 'api_response_time',
  COMPONENT_RENDER_TIME: 'component_render_time',
  
  // Notifications
  NOTIFICATION_SENT: 'notification_sent',
  NOTIFICATION_RECEIVED: 'notification_received',
  NOTIFICATION_READ: 'notification_read',
  NOTIFICATION_DISMISSED: 'notification_dismissed',
  
  // Activity Logging
  ACTIVITY_LOGGED: 'activity_logged',
  AUDIT_TRAIL_CREATED: 'audit_trail_created'
} as const

// Event Names - Tools & Features
export const TOOL_EVENTS = {
  // Calculator
  CALCULATOR_OPENED: 'calculator_opened',
  CALCULATOR_USED: 'calculator_used',
  CALCULATOR_RESULT_GENERATED: 'calculator_result_generated',
  CALCULATOR_RESULT_DOWNLOADED: 'calculator_result_downloaded',
  
  // HVAC Tools
  HEAT_LOAD_CALCULATED: 'heat_load_calculated',
  DUCT_SIZING_CALCULATED: 'duct_sizing_calculated',
  HVAC_DESIGN_CREATED: 'hvac_design_created',
  
  // Inventory
  ITEM_ADDED: 'item_added',
  ITEM_UPDATED: 'item_updated',
  ITEM_DELETED: 'item_deleted',
  ITEM_SEARCHED: 'item_searched',
  INVENTORY_EXPORTED: 'inventory_exported',
  INVENTORY_IMPORTED: 'inventory_imported',
  
  // Maintenance
  MAINTENANCE_SCHEDULED: 'maintenance_scheduled',
  MAINTENANCE_COMPLETED: 'maintenance_completed',
  MAINTENANCE_OVERDUE: 'maintenance_overdue',
  MAINTENANCE_REMINDER_SENT: 'maintenance_reminder_sent'
} as const

// Event Names - File Operations
export const FILE_EVENTS = {
  FILE_UPLOADED: 'file_uploaded',
  FILE_DOWNLOADED: 'file_downloaded',
  FILE_DELETED: 'file_deleted',
  FILE_SHARED: 'file_shared',
  FILE_EXPORTED: 'file_exported',
  FILE_IMPORTED: 'file_imported',
  DOCUMENT_GENERATED: 'document_generated',
  REPORT_GENERATED: 'report_generated'
} as const

// Event Names - E-commerce
export const ECOMMERCE_EVENTS = {
  SUBSCRIPTION_STARTED: 'subscription_started',
  SUBSCRIPTION_UPDATED: 'subscription_updated',
  SUBSCRIPTION_CANCELLED: 'subscription_cancelled',
  SUBSCRIPTION_RENEWED: 'subscription_renewed',
  PAYMENT_PROCESSED: 'payment_processed',
  PAYMENT_FAILED: 'payment_failed',
  INVOICE_GENERATED: 'invoice_generated',
  INVOICE_PAID: 'invoice_paid'
} as const

// Common Event Parameters
export const EVENT_PARAMETERS = {
  // User Context
  USER_ID: 'user_id',
  USER_ROLE: 'user_role',
  USER_COMPANY: 'user_company',
  USER_EMAIL: 'user_email',
  
  // Page Context
  PAGE_TITLE: 'page_title',
  PAGE_PATH: 'page_path',
  PAGE_SECTION: 'page_section',
  PAGE_CATEGORY: 'page_category',
  
  // Action Context
  ACTION_TYPE: 'action_type',
  ACTION_SOURCE: 'action_source',
  ACTION_LOCATION: 'action_location',
  ACTION_TIMESTAMP: 'action_timestamp',
  
  // Business Context
  PROJECT_ID: 'project_id',
  PROJECT_NAME: 'project_name',
  PROJECT_TYPE: 'project_type',
  TASK_ID: 'task_id',
  TASK_NAME: 'task_name',
  TASK_STATUS: 'task_status',
  STAGE_ID: 'stage_id',
  STAGE_NAME: 'stage_name',
  WORKER_ID: 'worker_id',
  WORKER_NAME: 'worker_name',
  
  // Performance Context
  LOAD_TIME: 'load_time',
  RESPONSE_TIME: 'response_time',
  ERROR_MESSAGE: 'error_message',
  ERROR_CODE: 'error_code',
  ERROR_LOCATION: 'error_location',
  
  // Feature Context
  FEATURE_NAME: 'feature_name',
  FEATURE_VERSION: 'feature_version',
  TOOL_NAME: 'tool_name',
  CALCULATOR_TYPE: 'calculator_type',
  
  // File Context
  FILE_NAME: 'file_name',
  FILE_TYPE: 'file_type',
  FILE_SIZE: 'file_size',
  DOWNLOAD_URL: 'download_url',
  
  // E-commerce Context
  PLAN_NAME: 'plan_name',
  PLAN_PRICE: 'plan_price',
  CURRENCY: 'currency',
  TRANSACTION_ID: 'transaction_id',
  PAYMENT_METHOD: 'payment_method'
} as const

// Event Labels - Predefined Labels for Common Actions
export const EVENT_LABELS = {
  // Button Actions
  CREATE: 'Create',
  UPDATE: 'Update',
  DELETE: 'Delete',
  SAVE: 'Save',
  CANCEL: 'Cancel',
  SUBMIT: 'Submit',
  RESET: 'Reset',
  EXPORT: 'Export',
  IMPORT: 'Import',
  DOWNLOAD: 'Download',
  UPLOAD: 'Upload',
  SHARE: 'Share',
  COPY: 'Copy',
  EDIT: 'Edit',
  VIEW: 'View',
  CLOSE: 'Close',
  OPEN: 'Open',
  START: 'Start',
  STOP: 'Stop',
  PAUSE: 'Pause',
  RESUME: 'Resume',
  COMPLETE: 'Complete',
  ASSIGN: 'Assign',
  UNASSIGN: 'Unassign',
  
  // Status Changes
  PENDING: 'Pending',
  IN_PROGRESS: 'In Progress',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  BLOCKED: 'Blocked',
  ARCHIVED: 'Archived',
  
  // Priorities
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  URGENT: 'Urgent',
  
  // Project Types
  INSTALLATION: 'Installation',
  REPAIR: 'Repair',
  MAINTENANCE: 'Maintenance',
  INSPECTION: 'Inspection',
  CONSULTATION: 'Consultation',
  
  // Calculator Types
  HEAT_LOAD: 'Heat Load Calculator',
  DUCT_SIZING: 'Duct Sizing Calculator',
  HVAC_DESIGN: 'HVAC Design Tool',
  
  // File Types
  PDF: 'PDF',
  EXCEL: 'Excel',
  IMAGE: 'Image',
  DOCUMENT: 'Document',
  DRAWING: 'Drawing',
  
  // Notification Types
  EMAIL: 'Email',
  PUSH: 'Push Notification',
  SMS: 'SMS',
  IN_APP: 'In-App Notification'
} as const

// Helper function to create standardized event names
export function createEventName(category: string, action: string, context?: string): string {
  const parts = [category, action]
  if (context) {
    parts.push(context)
  }
  return parts.join('_')
}

// Helper function to create event labels
export function createEventLabel(action: string, target?: string, context?: string): string {
  const parts = [action]
  if (target) {
    parts.push(target)
  }
  if (context) {
    parts.push(`(${context})`)
  }
  return parts.join(' ')
}

// Type definitions for better TypeScript support
export type EventCategory = typeof EVENT_CATEGORIES[keyof typeof EVENT_CATEGORIES]
export type UserEvent = typeof USER_EVENTS[keyof typeof USER_EVENTS]
export type BusinessEvent = typeof BUSINESS_EVENTS[keyof typeof BUSINESS_EVENTS]
export type SystemEvent = typeof SYSTEM_EVENTS[keyof typeof SYSTEM_EVENTS]
export type ToolEvent = typeof TOOL_EVENTS[keyof typeof TOOL_EVENTS]
export type FileEvent = typeof FILE_EVENTS[keyof typeof FILE_EVENTS]
export type EcommerceEvent = typeof ECOMMERCE_EVENTS[keyof typeof ECOMMERCE_EVENTS]
export type EventParameter = typeof EVENT_PARAMETERS[keyof typeof EVENT_PARAMETERS]
export type EventLabel = typeof EVENT_LABELS[keyof typeof EVENT_LABELS]

// Union type for all event names
export type AllEventNames = 
  | UserEvent 
  | BusinessEvent 
  | SystemEvent 
  | ToolEvent 
  | FileEvent 
  | EcommerceEvent
