/**
 * API Route for Testing Reminder Emails
 * 
 * Endpoint: POST /api/admin/test-reminders
 * 
 * This route allows admins to manually trigger reminder email jobs for testing purposes.
 * Should only be accessible to authenticated admin users.
 * 
 * Usage:
 * POST /api/admin/test-reminders
 * Body: {
 *   "type": "email-verification" | "onboarding" | "all"
 * }
 */

import { NextRequest, NextResponse } from 'next/server'
import { EmailService } from '@/lib/services/email.service'
import { ReminderEmailService } from '@/lib/services/reminder-email.service'

// Verify admin authentication (disabled for testing)
async function verifyAdminAuth(request: NextRequest): Promise<boolean> {
  // AUTHENTICATION DISABLED FOR CRON JOB TESTING
  // To re-enable, uncomment the code below:
  //
  // const apiKey = request.headers.get('x-admin-api-key')
  // return apiKey === process.env.ADMIN_API_KEY

  return true // Always allow access (authentication disabled)
}

export async function POST(request: NextRequest) {
  try {
    // Verify admin authentication
    const isAdmin = await verifyAdminAuth(request)
    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { type = 'all' } = body

    // Validate type
    if (!['email-verification', 'onboarding', 'all'].includes(type)) {
      return NextResponse.json(
        { error: 'Invalid type. Must be: email-verification, onboarding, or all' },
        { status: 400 }
      )
    }

    // Initialize email service
    const emailConfig = {
      host: process.env.EMAIL_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.EMAIL_PORT || '587'),
      secure: process.env.EMAIL_SECURE === 'true',
      auth: {
        user: process.env.EMAIL_USER || '',
        pass: process.env.EMAIL_PASSWORD || ''
      }
    }

    const emailService = new EmailService(emailConfig)
    const reminderService = new ReminderEmailService(emailService)

    const results = {
      timestamp: new Date().toISOString(),
      type,
      status: 'completed',
      messages: [] as string[]
    }

    // Send email verification reminders
    if (type === 'email-verification' || type === 'all') {
      try {
        await reminderService.sendEmailVerificationReminders()
        results.messages.push('✓ Email verification reminders sent successfully')
      } catch (error) {
        results.messages.push(`✗ Error sending email verification reminders: ${error}`)
      }
    }

    // Send onboarding reminders
    if (type === 'onboarding' || type === 'all') {
      try {
        await reminderService.sendOnboardingReminders()
        results.messages.push('✓ Onboarding reminders sent successfully')
      } catch (error) {
        results.messages.push(`✗ Error sending onboarding reminders: ${error}`)
      }
    }

    return NextResponse.json(results, { status: 200 })
  } catch (error) {
    console.error('Error in test-reminders endpoint:', error)
    return NextResponse.json(
      { error: 'Internal server error', details: String(error) },
      { status: 500 }
    )
  }
}

/**
 * GET endpoint to check cron job status
 */
export async function GET(request: NextRequest) {
  try {
    // Verify admin authentication
    const isAdmin = await verifyAdminAuth(request)
    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Import cron to check tasks
    const cron = require('node-cron')
    const tasks = cron.getTasks()

    return NextResponse.json({
      status: 'ok',
      cronJobsActive: tasks.size,
      timestamp: new Date().toISOString(),
      message: `${tasks.size} cron jobs are currently active`
    })
  } catch (error) {
    console.error('Error checking cron status:', error)
    return NextResponse.json(
      { error: 'Internal server error', details: String(error) },
      { status: 500 }
    )
  }
}

/**
 * Example curl commands for testing:
 * 
 * Test email verification reminders:
 * curl -X POST http://localhost:3000/api/admin/test-reminders \
 *   -H "Content-Type: application/json" \
 *   -H "x-admin-api-key: your-admin-key" \
 *   -d '{"type": "email-verification"}'
 * 
 * Test onboarding reminders:
 * curl -X POST http://localhost:3000/api/admin/test-reminders \
 *   -H "Content-Type: application/json" \
 *   -H "x-admin-api-key: your-admin-key" \
 *   -d '{"type": "onboarding"}'
 * 
 * Test all reminders:
 * curl -X POST http://localhost:3000/api/admin/test-reminders \
 *   -H "Content-Type: application/json" \
 *   -H "x-admin-api-key: your-admin-key" \
 *   -d '{"type": "all"}'
 * 
 * Check cron status:
 * curl -X GET http://localhost:3000/api/admin/test-reminders \
 *   -H "x-admin-api-key: your-admin-key"
 */
