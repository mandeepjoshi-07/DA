/**
 * Cron Job Configuration for Reminder Emails
 * 
 * This file sets up scheduled tasks for sending reminder emails to users
 * in two scenarios:
 * 1. Email verification reminders (for unverified emails)
 * 2. Onboarding completion reminders (for verified but incomplete onboarding)
 */

import cron from 'node-cron'
import { EmailService } from '@/lib/services/email.service'
import { ReminderEmailService } from '@/lib/services/reminder-email.service'

let emailService: EmailService
let reminderEmailService: ReminderEmailService

/**
 * Initialize the email service with configuration
 */
function initializeEmailService(): void {
  if (!emailService) {
    const emailConfig = {
      host: process.env.EMAIL_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.EMAIL_PORT || '587'),
      secure: process.env.EMAIL_SECURE === 'true',
      auth: {
        user: process.env.EMAIL_USER || '',
        pass: process.env.EMAIL_PASSWORD || ''
      }
    }

    emailService = new EmailService(emailConfig)
    reminderEmailService = new ReminderEmailService(emailService)
  }
}

/**
 * CRON JOB 1: Email Verification Reminders
 * 
 * Schedule: Every 15 minutes
 * Purpose: Send email verification reminder emails to users with unverified emails
 * 
 * Timing:
 * - First reminder: 15 minutes after signup
 * - Second reminder: 1 day after signup
 * - Third reminder: 7 days after signup
 * - Weekly reminders: Every 7 days after the third reminder
 * 
 * Stops when: User verifies their email
 */
export function startEmailVerificationReminderCron(): string {
  initializeEmailService()

  cron.schedule('*/15 * * * *', async () => {
    console.log('[CRON] Running email verification reminder job...')
    try {
      await reminderEmailService.sendEmailVerificationReminders()
      console.log('[CRON] Email verification reminder job completed successfully')
    } catch (error) {
      console.error('[CRON] Error in email verification reminder job:', error)
    }
  })

  console.log('[CRON] Email verification reminder job started (every 15 minutes)')
  return 'email-verification-reminders'
}

/**
 * CRON JOB 2: Onboarding Reminders
 * 
 * Schedule: Every 6 hours
 * Purpose: Send onboarding completion reminder emails to users with verified email but incomplete onboarding
 * 
 * Timing:
 * - First reminder: 1 day after email verification
 * - Second reminder: 3 days after email verification
 * - Third reminder: 7 days after email verification
 * - Weekly reminders: Every 7 days after the third reminder
 * 
 * Stops when: User completes onboarding
 */
export function startOnboardingReminderCron(): string {
  initializeEmailService()

  cron.schedule('0 */6 * * *', async () => {
    console.log('[CRON] Running onboarding reminder job...')
    try {
      await reminderEmailService.sendOnboardingReminders()
      console.log('[CRON] Onboarding reminder job completed successfully')
    } catch (error) {
      console.error('[CRON] Error in onboarding reminder job:', error)
    }
  })

  console.log('[CRON] Onboarding reminder job started (every 6 hours)')
  return 'onboarding-reminders'
}

/**
 * Start all reminder email cron jobs
 */
export function startAllReminderCrons(): void {
  console.log('[CRON] Initializing reminder email cron jobs...')
  startEmailVerificationReminderCron()
  startOnboardingReminderCron()
  console.log('[CRON] All reminder email cron jobs initialized')
}

/**
 * Stop all cron jobs (useful for graceful shutdown)
 */
export function stopAllReminderCrons(): void {
  cron.getTasks().forEach((task) => {
    task.stop()
  })
  console.log('[CRON] All reminder email cron jobs stopped')
}
