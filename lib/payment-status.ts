// Payment status management utilities

export enum PaymentStatus {
  PENDING = 'pending',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
  EXPIRED = 'expired'
}

export enum CompanyStatus {
  ACTIVE = 'Active',
  PENDING = 'Pending',
  SUSPENDED = 'Suspended',
  TRIAL = 'Trial'
}

export interface PaymentReminder {
  id: string
  userId: string
  companyId: string
  planId: string
  amount: number
  currency: string
  reminderSent: boolean
  reminderCount: number
  lastReminderSent: Date | null
  nextReminderDate: Date | null
  createdAt: Date
}

/**
 * Get company status based on payment status and plan
 */
export function getCompanyStatus(
  plan: string, 
  paymentStatus: PaymentStatus, 
  hasActivePayment: boolean
): CompanyStatus {
  // Free plan is always active
  if (plan === 'free') {
    return CompanyStatus.ACTIVE
  }
  
  // Paid plans
  switch (paymentStatus) {
    case PaymentStatus.COMPLETED:
      return CompanyStatus.ACTIVE
    case PaymentStatus.PENDING:
      return CompanyStatus.PENDING
    case PaymentStatus.FAILED:
    case PaymentStatus.CANCELLED:
    case PaymentStatus.EXPIRED:
      return CompanyStatus.SUSPENDED
    default:
      return hasActivePayment ? CompanyStatus.ACTIVE : CompanyStatus.PENDING
  }
}

/**
 * Check if user needs to complete payment
 */
export function needsPaymentCompletion(
  plan: string,
  paymentStatus: PaymentStatus,
  companyStatus: string
): boolean {
  // Free plan doesn't need payment
  if (plan === 'free') {
    return false
  }
  
  // Check if payment is pending or failed
  return paymentStatus === PaymentStatus.PENDING || 
         paymentStatus === PaymentStatus.FAILED ||
         companyStatus === CompanyStatus.PENDING
}

/**
 * Get payment reminder schedule
 */
export function getPaymentReminderSchedule(reminderCount: number): Date {
  const now = new Date()
  
  // Reminder schedule: 1 hour, 1 day, 3 days, 7 days, 14 days
  const intervals = [1, 24, 72, 168, 336] // hours
  
  if (reminderCount >= intervals.length) {
    // After 14 days, send weekly reminders
    return new Date(now.getTime() + (7 * 24 * 60 * 60 * 1000))
  }
  
  const hoursToAdd = intervals[reminderCount] || 168 // Default to 7 days
  return new Date(now.getTime() + (hoursToAdd * 60 * 60 * 1000))
}

/**
 * Check if payment reminder should be sent
 */
export function shouldSendPaymentReminder(
  lastReminderSent: Date | null,
  reminderCount: number,
  maxReminders: number = 5
): boolean {
  // Don't send more than max reminders
  if (reminderCount >= maxReminders) {
    return false
  }
  
  // If no reminder sent yet, send immediately
  if (!lastReminderSent) {
    return true
  }
  
  // Check if enough time has passed since last reminder
  const nextReminderDate = getPaymentReminderSchedule(reminderCount)
  return new Date() >= nextReminderDate
}

/**
 * Get user access level based on payment status
 */
export function getUserAccessLevel(
  plan: string,
  paymentStatus: PaymentStatus,
  companyStatus: string
): {
  canAccessDashboard: boolean
  canAccessFeatures: boolean
  needsPayment: boolean
  trialDaysLeft?: number
} {
  const needsPayment = needsPaymentCompletion(plan, paymentStatus, companyStatus)
  
  // Free plan users have full access
  if (plan === 'free') {
    return {
      canAccessDashboard: true,
      canAccessFeatures: true,
      needsPayment: false
    }
  }
  
  // Paid plan users
  if (paymentStatus === PaymentStatus.COMPLETED && companyStatus === CompanyStatus.ACTIVE) {
    return {
      canAccessDashboard: true,
      canAccessFeatures: true,
      needsPayment: false
    }
  }
  
  // Pending payment - limited access
  if (paymentStatus === PaymentStatus.PENDING) {
    return {
      canAccessDashboard: true,
      canAccessFeatures: false,
      needsPayment: true,
      trialDaysLeft: 7 // 7-day trial for pending payments
    }
  }
  
  // Failed/Cancelled payment - no access
  return {
    canAccessDashboard: false,
    canAccessFeatures: false,
    needsPayment: true
  }
}
