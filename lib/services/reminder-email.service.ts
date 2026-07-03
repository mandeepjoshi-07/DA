import { EmailService } from './email.service'
import { prisma } from '@/lib/db'

/**
 * ============================================================
 * REMINDER CONFIGURATION - All timing values in one place
 * Modify these values to adjust reminder schedules
 * Matches the configuration in lib/cron/reminder-emails.cron.js
 * ============================================================
 */
const REMINDER_CONFIG = {
  // Email Verification Reminder Timings (in minutes or days)
  EMAIL_VERIFICATION: {
    FIRST_REMINDER_MINUTES: 1,            // First reminder: 1 minute after signup (change to 15 for production)
    FIRST_REMINDER_WINDOW: 1,             // Window to check (in minutes)
    SECOND_REMINDER_DAYS: 1,              // Second reminder: 1 day after signup
    SECOND_REMINDER_WINDOW: 0.1,          // Window to check (in days)
    THIRD_REMINDER_DAYS: 7,               // Third reminder: 7 days after signup
    THIRD_REMINDER_WINDOW: 0.1,           // Window to check (in days)
    WEEKLY_INTERVAL_DAYS: 7,              // Weekly reminders: every 7 days after third
  },

  // Onboarding Reminder Timings (in days)
  ONBOARDING: {
    FIRST_REMINDER_DAYS: 1,               // First reminder: 1 day after email verification
    FIRST_REMINDER_WINDOW: 0.1,           // Window to check (in days)
    SECOND_REMINDER_DAYS: 3,              // Second reminder: 3 days after verification
    SECOND_REMINDER_WINDOW: 0.1,          // Window to check (in days)
    THIRD_REMINDER_DAYS: 7,               // Third reminder: 7 days after verification
    THIRD_REMINDER_WINDOW: 0.1,           // Window to check (in days)
    WEEKLY_INTERVAL_DAYS: 7,              // Weekly reminders: every 7 days after third
  },
}

export class ReminderEmailService {
  private emailService: EmailService

  constructor(emailService: EmailService) {
    this.emailService = emailService
  }

  /**
   * Case 1: Send email verification reminder emails
   * Timings configured in REMINDER_CONFIG
   */
  async sendEmailVerificationReminders(): Promise<void> {
    try {
      const now = new Date()
      const config = REMINDER_CONFIG.EMAIL_VERIFICATION

      // Get users with unverified emails
      const unverifiedUsers = await (prisma.user.findMany as any)({
        where: {
          emailVerified: false,
          createdAt: {
            lte: now
          }
        }
      })

      for (const user of unverifiedUsers) {
        const timeSinceSignup = now.getTime() - user.createdAt.getTime()
        const minutesSinceSignup = timeSinceSignup / (1000 * 60)
        const daysSinceSignup = timeSinceSignup / (1000 * 60 * 60 * 24)
        const remindersSent = user.emailVerificationRemindersSent || 0

        let shouldSendReminder = false
        let reminderType = ''

        // Calculate timing thresholds from config
        const firstMin = config.FIRST_REMINDER_MINUTES
        const firstMax = firstMin + config.FIRST_REMINDER_WINDOW
        const secondMin = config.SECOND_REMINDER_DAYS
        const secondMax = secondMin + config.SECOND_REMINDER_WINDOW
        const thirdMin = config.THIRD_REMINDER_DAYS
        const thirdMax = thirdMin + config.THIRD_REMINDER_WINDOW

        // First reminder
        if (minutesSinceSignup >= firstMin && minutesSinceSignup < firstMax && remindersSent === 0) {
          shouldSendReminder = true
          reminderType = 'first'
        }
        // Second reminder
        else if (daysSinceSignup >= secondMin && daysSinceSignup < secondMax && remindersSent === 1) {
          shouldSendReminder = true
          reminderType = 'second'
        }
        // Third reminder
        else if (daysSinceSignup >= thirdMin && daysSinceSignup < thirdMax && remindersSent === 2) {
          shouldSendReminder = true
          reminderType = 'third'
        }
        // Weekly reminders after third reminder
        else if (daysSinceSignup >= config.THIRD_REMINDER_DAYS && remindersSent >= 3) {
          const lastReminderTime = user.lastEmailVerificationReminderSentAt?.getTime() || 0
          const daysSinceLastReminder = (now.getTime() - lastReminderTime) / (1000 * 60 * 60 * 24)
          if (daysSinceLastReminder >= config.WEEKLY_INTERVAL_DAYS) {
            shouldSendReminder = true
            reminderType = 'weekly'
          }
        }

        if (shouldSendReminder) {
          const html = this.generateEmailVerificationReminderHTML(
            user.firstName || 'User',
            reminderType
          )

          const sent = await this.emailService.sendEmail({
            to: user.email,
            subject: this.getEmailVerificationReminderSubject(reminderType),
            html
          })

          if (sent) {
            await (prisma.user.update as any)({
              where: { id: user.id },
              data: {
                emailVerificationRemindersSent: remindersSent + 1,
                lastEmailVerificationReminderSentAt: now
              }
            })
            console.log(`Email verification reminder (${reminderType}) sent to ${user.email}`)
          }
        }
      }
    } catch (error) {
      console.error('Error sending email verification reminders:', error)
    }
  }

  /**
   * Case 2: Send onboarding reminder emails
   * Timings configured in REMINDER_CONFIG
   * 
   * Note: Onboarding is tracked at Company level, not User level
   */
  async sendOnboardingReminders(): Promise<void> {
    try {
      const now = new Date()
      const config = REMINDER_CONFIG.ONBOARDING

      // Get companies with verified users but incomplete onboarding
      const companiesNeedingOnboarding = await (prisma.company.findMany as any)({
        where: {
          onboardingCompleted: false,
          users: {
            some: {
              emailVerified: true,
              emailVerifiedAt: {
                not: null
              }
            }
          }
        },
        include: {
          users: {
            where: {
              emailVerified: true
            },
            take: 1
          }
        }
      })

      for (const company of companiesNeedingOnboarding) {
        const primaryUser = company.users[0]
        if (!primaryUser) continue

        const timeSinceVerification = now.getTime() - (primaryUser.emailVerifiedAt?.getTime() || 0)
        const daysSinceVerification = timeSinceVerification / (1000 * 60 * 60 * 24)
        const remindersSent = company.onboardingRemindersSent || 0

        let shouldSendReminder = false
        let reminderType = ''

        // Calculate timing thresholds from config
        const firstMin = config.FIRST_REMINDER_DAYS
        const firstMax = firstMin + config.FIRST_REMINDER_WINDOW
        const secondMin = config.SECOND_REMINDER_DAYS
        const secondMax = secondMin + config.SECOND_REMINDER_WINDOW
        const thirdMin = config.THIRD_REMINDER_DAYS
        const thirdMax = thirdMin + config.THIRD_REMINDER_WINDOW

        // First reminder
        if (daysSinceVerification >= firstMin && daysSinceVerification < firstMax && remindersSent === 0) {
          shouldSendReminder = true
          reminderType = 'first'
        }
        // Second reminder
        else if (daysSinceVerification >= secondMin && daysSinceVerification < secondMax && remindersSent === 1) {
          shouldSendReminder = true
          reminderType = 'second'
        }
        // Third reminder
        else if (daysSinceVerification >= thirdMin && daysSinceVerification < thirdMax && remindersSent === 2) {
          shouldSendReminder = true
          reminderType = 'third'
        }
        // Weekly reminders after third reminder
        else if (daysSinceVerification >= config.THIRD_REMINDER_DAYS && remindersSent >= 3) {
          const lastReminderTime = company.lastOnboardingReminderSentAt?.getTime() || 0
          const daysSinceLastReminder = (now.getTime() - lastReminderTime) / (1000 * 60 * 60 * 24)
          if (daysSinceLastReminder >= config.WEEKLY_INTERVAL_DAYS) {
            shouldSendReminder = true
            reminderType = 'weekly'
          }
        }

        if (shouldSendReminder) {
          const html = this.generateOnboardingReminderHTML(
            primaryUser.firstName || 'User',
            reminderType
          )

          const sent = await this.emailService.sendEmail({
            to: primaryUser.email,
            subject: this.getOnboardingReminderSubject(reminderType),
            html
          })

          if (sent) {
            await (prisma.company.update as any)({
              where: { id: company.id },
              data: {
                onboardingRemindersSent: remindersSent + 1,
                lastOnboardingReminderSentAt: now
              }
            })
            console.log(`Onboarding reminder (${reminderType}) sent to company ${company.name} (${primaryUser.email})`)
          }
        }
      }
    } catch (error) {
      console.error('Error sending onboarding reminders:', error)
    }
  }

  /**
   * Stop email verification reminders when user verifies email
   */
  async stopEmailVerificationReminders(userId: string): Promise<void> {
    try {
      await (prisma.user.update as any)({
        where: { id: userId },
        data: {
          emailVerificationRemindersSent: 0,
          lastEmailVerificationReminderSentAt: null
        }
      })
      console.log(`Email verification reminders stopped for user ${userId}`)
    } catch (error) {
      console.error('Error stopping email verification reminders:', error)
    }
  }

  /**
   * Stop onboarding reminders when company completes onboarding
   */
  async stopOnboardingReminders(companyId: string): Promise<void> {
    try {
      await (prisma.company.update as any)({
        where: { id: companyId },
        data: {
          onboardingRemindersSent: 0,
          lastOnboardingReminderSentAt: null,
          onboardingCompleted: true
        }
      })
      console.log(`Onboarding reminders stopped for company ${companyId}`)
    } catch (error) {
      console.error('Error stopping onboarding reminders:', error)
    }
  }

  private getEmailVerificationReminderSubject(reminderType: string): string {
    const subjects: Record<string, string> = {
      first: 'Verify Your Email - Complete Your Duct Architect Setup',
      second: 'Don\'t Miss Out - Verify Your Email to Access Duct Architect',
      third: 'Last Chance - Verify Your Email to Unlock Full Features',
      weekly: 'Your Duct Architect Account is Waiting - Verify Your Email'
    }
    return subjects[reminderType] || 'Verify Your Email - Duct Architect'
  }

  private getOnboardingReminderSubject(reminderType: string): string {
    const subjects: Record<string, string> = {
      first: 'Get Started with Duct Architect - Complete Your Setup',
      second: 'You\'re Almost There - Finish Your Duct Architect Setup',
      third: 'Complete Your Onboarding - Unlock All Features',
      weekly: 'Ready to Get Started? Complete Your Duct Architect Setup'
    }
    return subjects[reminderType] || 'Complete Your Duct Architect Setup'
  }

  private generateEmailVerificationReminderHTML(firstName: string, reminderType: string): string {
    const messages: Record<string, { title: string; body: string; cta: string }> = {
      first: {
        title: 'Verify Your Email',
        body: 'We\'re excited to have you join Duct Architect! To get started, please verify your email address. It only takes 30 seconds.',
        cta: 'Verify Email Now'
      },
      second: {
        title: 'Your Account is Ready',
        body: 'Your Duct Architect account is all set up and ready to go. Just verify your email to unlock all the powerful features waiting for you.',
        cta: 'Complete Verification'
      },
      third: {
        title: 'Don\'t Miss Out',
        body: 'You\'re just one step away from accessing Duct Architect\'s full suite of HVAC tools. Verify your email now to get started.',
        cta: 'Verify Now'
      },
      weekly: {
        title: 'Your Account Awaits',
        body: 'We\'d love to have you on board! Verify your email to start using Duct Architect and transform your HVAC business.',
        cta: 'Get Started'
      }
    }

    const message = messages[reminderType] || messages.first

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${message.title} - Duct Architect</title>
        <style>
          body { 
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; 
            line-height: 1.6; 
            color: #333; 
            margin: 0; 
            padding: 0; 
            background-color: #f5f5f5;
          }
          .email-container { 
            max-width: 600px;
            margin: 0 auto;
            background-color: #fff;
            border-radius: 8px;
            overflow: hidden;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
          }
          .header { 
            background: linear-gradient(135deg, #1e40af 0%, #1e3a8a 100%);
            padding: 30px 20px;
            text-align: center;
            color: white;
          }
          .logo-text { 
            font-size: 24px;
            font-weight: bold;
            margin: 0;
          }
          .content { 
            padding: 40px 30px;
          }
          .greeting { 
            font-size: 18px;
            font-weight: 600;
            color: #1e40af;
            margin-bottom: 15px;
          }
          .message-body { 
            font-size: 16px;
            color: #555;
            line-height: 1.8;
            margin-bottom: 25px;
          }
          .cta-button { 
            display: inline-block;
            background: #1e40af;
            color: white;
            text-decoration: none;
            padding: 14px 32px;
            border-radius: 6px;
            font-weight: 600;
            font-size: 16px;
            text-align: center;
            margin: 20px 0;
          }
          .cta-button:hover {
            background: #1e3a8a;
          }
          .benefits { 
            background: #f0f4ff;
            padding: 20px;
            border-radius: 6px;
            margin: 25px 0;
            border-left: 4px solid #1e40af;
          }
          .benefits-title { 
            font-weight: 600;
            color: #1e40af;
            margin-bottom: 10px;
          }
          .benefits-list { 
            list-style: none;
            padding: 0;
            margin: 0;
          }
          .benefits-list li { 
            padding: 5px 0;
            color: #555;
            font-size: 14px;
          }
          .benefits-list li:before { 
            content: '✓ ';
            color: #1e40af;
            font-weight: bold;
            margin-right: 8px;
          }
          .footer { 
            background: #f8f9fa;
            padding: 20px;
            text-align: center;
            border-top: 1px solid #e0e0e0;
            font-size: 12px;
            color: #999;
          }
          .footer-link { 
            color: #1e40af;
            text-decoration: none;
          }
          @media (max-width: 600px) {
            .content { padding: 20px; }
            .cta-button { display: block; width: 100%; box-sizing: border-box; }
          }
        </style>
      </head>
      <body>
        <div class="email-container">
          <div class="header">
            <div class="logo-text">Duct Architect</div>
          </div>
          
          <div class="content">
            <div class="greeting">Hi ${firstName},</div>
            
            <div class="message-body">
              ${message.body}
            </div>
            
            <div style="text-align: center;">
              <a href="\${VERIFICATION_URL}" class="cta-button">${message.cta}</a>
            </div>
            
            <div class="benefits">
              <div class="benefits-title">Once verified, you'll unlock:</div>
              <ul class="benefits-list">
                <li>Smart HVAC duct design tools</li>
                <li>Advanced heat load calculations</li>
                <li>Project management features</li>
                <li>Team collaboration tools</li>
                <li>Inventory & scheduling</li>
              </ul>
            </div>
            
            <div class="message-body">
              If you have any questions, our support team is here to help at <a href="mailto:support@ductarchitect.com" class="footer-link">support@ductarchitect.com</a>
            </div>
            
            <div class="message-body">
              Best regards,<br>
              <strong>The Duct Architect Team</strong>
            </div>
          </div>
          
          <div class="footer">
            <p>&copy; ${new Date().getFullYear()} Duct Architect. All rights reserved.</p>
            <p>
              <a href="https://ductarchitect.com/privacy" class="footer-link">Privacy Policy</a> | 
              <a href="https://ductarchitect.com/terms" class="footer-link">Terms of Service</a>
            </p>
          </div>
        </div>
      </body>
      </html>
    `
  }

  private generateOnboardingReminderHTML(firstName: string, reminderType: string): string {
    const messages: Record<string, { title: string; body: string; cta: string }> = {
      first: {
        title: 'Get Started with Duct Architect',
        body: 'Your email is verified! Now let\'s set up your account so you can start managing your HVAC projects. Complete your onboarding in just a few minutes.',
        cta: 'Start Onboarding'
      },
      second: {
        title: 'Complete Your Setup',
        body: 'You\'re almost there! Finish your onboarding to unlock all the powerful features of Duct Architect. It only takes a few more minutes.',
        cta: 'Continue Setup'
      },
      third: {
        title: 'Unlock Full Access',
        body: 'Don\'t miss out on the full power of Duct Architect. Complete your onboarding today and start transforming your HVAC business.',
        cta: 'Complete Onboarding'
      },
      weekly: {
        title: 'Ready to Get Started?',
        body: 'Your Duct Architect account is ready to go. Complete your onboarding to access all features and start managing your projects efficiently.',
        cta: 'Finish Setup'
      }
    }

    const message = messages[reminderType] || messages.first

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${message.title} - Duct Architect</title>
        <style>
          body { 
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; 
            line-height: 1.6; 
            color: #333; 
            margin: 0; 
            padding: 0; 
            background-color: #f5f5f5;
          }
          .email-container { 
            max-width: 600px;
            margin: 0 auto;
            background-color: #fff;
            border-radius: 8px;
            overflow: hidden;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
          }
          .header { 
            background: linear-gradient(135deg, #059669 0%, #047857 100%);
            padding: 30px 20px;
            text-align: center;
            color: white;
          }
          .logo-text { 
            font-size: 24px;
            font-weight: bold;
            margin: 0;
          }
          .content { 
            padding: 40px 30px;
          }
          .greeting { 
            font-size: 18px;
            font-weight: 600;
            color: #059669;
            margin-bottom: 15px;
          }
          .message-body { 
            font-size: 16px;
            color: #555;
            line-height: 1.8;
            margin-bottom: 25px;
          }
          .cta-button { 
            display: inline-block;
            background: #059669;
            color: white;
            text-decoration: none;
            padding: 14px 32px;
            border-radius: 6px;
            font-weight: 600;
            font-size: 16px;
            text-align: center;
            margin: 20px 0;
          }
          .cta-button:hover {
            background: #047857;
          }
          .features { 
            background: #f0fdf4;
            padding: 20px;
            border-radius: 6px;
            margin: 25px 0;
            border-left: 4px solid #059669;
          }
          .features-title { 
            font-weight: 600;
            color: #059669;
            margin-bottom: 10px;
          }
          .features-list { 
            list-style: none;
            padding: 0;
            margin: 0;
          }
          .features-list li { 
            padding: 5px 0;
            color: #555;
            font-size: 14px;
          }
          .features-list li:before { 
            content: '→ ';
            color: #059669;
            font-weight: bold;
            margin-right: 8px;
          }
          .footer { 
            background: #f8f9fa;
            padding: 20px;
            text-align: center;
            border-top: 1px solid #e0e0e0;
            font-size: 12px;
            color: #999;
          }
          .footer-link { 
            color: #059669;
            text-decoration: none;
          }
          @media (max-width: 600px) {
            .content { padding: 20px; }
            .cta-button { display: block; width: 100%; box-sizing: border-box; }
          }
        </style>
      </head>
      <body>
        <div class="email-container">
          <div class="header">
            <div class="logo-text">Duct Architect</div>
          </div>
          
          <div class="content">
            <div class="greeting">Hi ${firstName},</div>
            
            <div class="message-body">
              ${message.body}
            </div>
            
            <div style="text-align: center;">
              <a href="\${ONBOARDING_URL}" class="cta-button">${message.cta}</a>
            </div>
            
            <div class="features">
              <div class="features-title">What you'll set up:</div>
              <ul class="features-list">
                <li>Your company profile & settings</li>
                <li>Team members & permissions</li>
                <li>Project templates</li>
                <li>Calculation preferences</li>
                <li>Integration settings</li>
              </ul>
            </div>
            
            <div class="message-body">
              Need help? Our support team is available at <a href="mailto:support@ductarchitect.com" class="footer-link">support@ductarchitect.com</a>
            </div>
            
            <div class="message-body">
              Best regards,<br>
              <strong>The Duct Architect Team</strong>
            </div>
          </div>
          
          <div class="footer">
            <p>&copy; ${new Date().getFullYear()} Duct Architect. All rights reserved.</p>
            <p>
              <a href="https://ductarchitect.com/privacy" class="footer-link">Privacy Policy</a> | 
              <a href="https://ductarchitect.com/terms" class="footer-link">Terms of Service</a>
            </p>
          </div>
        </div>
      </body>
      </html>
    `
  }
}
