/**
 * Cron Job Configuration for Reminder Emails (JavaScript version for server.js)
 * 
 * This file sets up scheduled tasks for sending reminder emails to users
 * in two scenarios:
 * 1. Email verification reminders (for unverified emails)
 * 2. Onboarding completion reminders (for verified but incomplete onboarding)
 */

const cron = require('node-cron');
const nodemailer = require('nodemailer');

/**
 * ============================================================
 * REMINDER CONFIGURATION - All timing values in one place
 * Modify these values to adjust reminder schedules
 * ============================================================
 */
const REMINDER_CONFIG = {
    // Cron schedule expressions
    CRON_SCHEDULES: {
        EMAIL_VERIFICATION: '*/1 * * * *',    // Every 1 minute (for testing) - Change to '*/15 * * * *' for production
        ONBOARDING: '0 */6 * * *',            // Every 6 hours
    },

    // Email Verification Reminder Timings (in minutes or days)
    EMAIL_VERIFICATION: {
        FIRST_REMINDER_MINUTES: 1,            // First reminder: 1 minute after signup (change to 15 for production)
        FIRST_REMINDER_WINDOW: 1,             // Window to check (in minutes), e.g., between 1-2 minutes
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
};

let emailTransporter = null;
let prismaClient = null;

/**
 * Initialize the email transporter
 */
function initializeEmailTransporter() {
    if (!emailTransporter) {
        emailTransporter = nodemailer.createTransport({
            host: process.env.EMAIL_HOST || 'smtp.gmail.com',
            port: parseInt(process.env.EMAIL_PORT || '587'),
            secure: process.env.EMAIL_SECURE === 'true',
            auth: {
                user: process.env.EMAIL_USER || '',
                pass: process.env.EMAIL_PASSWORD || ''
            }
        });
    }
    return emailTransporter;
}

/**
 * Initialize Prisma client
 */
async function initializePrisma() {
    if (!prismaClient) {
        try {
            // Directly use PrismaClient instead of requiring TypeScript db file
            const { PrismaClient } = require('@prisma/client');
            prismaClient = new PrismaClient({
                log: ['error', 'warn'],
            });
        } catch (error) {
            console.error('[CRON] Failed to initialize Prisma:', error.message);
            return null;
        }
    }
    return prismaClient;
}

/**
 * CC support only when app is on ductarchitect.com (not ductmaster.microlent.com).
 */
function shouldCcSupport() {
    const url = (process.env.NEXT_PUBLIC_BASE_URL || process.env.NEXT_PUBLIC_API_URL || '').toLowerCase();
    return url.includes('ductarchitect.com');
}

/**
 * Send an email
 */
async function sendEmail(to, subject, html) {
    try {
        const transporter = initializeEmailTransporter();
        const mailOptions = {
            from: process.env.EMAIL_USER,
            to: to,
            subject: subject,
            html: html,
            ...(shouldCcSupport() && process.env.ADMIN_EMAIL ? { cc: process.env.ADMIN_EMAIL } : {})
        };

        const info = await transporter.sendMail(mailOptions);
        console.log('[CRON] Email sent successfully:', info.messageId);
        return true;
    } catch (error) {
        console.error('[CRON] Error sending email:', error);
        return false;
    }
}

/**
 * Get email subject based on reminder type
 */
function getEmailVerificationReminderSubject(reminderType) {
    const subjects = {
        first: 'Verify Your Email - Complete Your Duct Architect Setup',
        second: "Don't Miss Out - Verify Your Email to Access Duct Architect",
        third: 'Last Chance - Verify Your Email to Unlock Full Features',
        weekly: 'Your Duct Architect Account is Waiting - Verify Your Email'
    };
    return subjects[reminderType] || 'Verify Your Email - Duct Architect';
}

function getOnboardingReminderSubject(reminderType) {
    const subjects = {
        first: 'Get Started with Duct Architect - Complete Your Setup',
        second: "You're Almost There - Finish Your Duct Architect Setup",
        third: 'Complete Your Onboarding - Unlock All Features',
        weekly: 'Ready to Get Started? Complete Your Duct Architect Setup'
    };
    return subjects[reminderType] || 'Complete Your Duct Architect Setup';
}

/**
 * Generate simple email verification reminder HTML
 */
function generateEmailVerificationReminderHTML(firstName, reminderType) {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://ductarchitect.com';

    return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Verify Your Email - Duct Architect</title>
    </head>
    <body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f5f5f5;">
      <div style="max-width: 600px; margin: 0 auto; background-color: #fff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
        <div style="background: linear-gradient(135deg, #1e40af 0%, #1e3a8a 100%); padding: 30px 20px; text-align: center; color: white;">
          <div style="font-size: 24px; font-weight: bold; margin: 0;">Duct Architect</div>
        </div>
        
        <div style="padding: 40px 30px;">
          <div style="font-size: 18px; font-weight: 600; color: #1e40af; margin-bottom: 15px;">Hi ${firstName},</div>
          
          <div style="font-size: 16px; color: #555; line-height: 1.8; margin-bottom: 25px;">
            We're excited to have you join Duct Architect! Please verify your email address to get started.
          </div>
          
          <div style="text-align: center;">
            <a href="${appUrl}/verify-email" style="display: inline-block; background: #1e40af; color: white; text-decoration: none; padding: 14px 32px; border-radius: 6px; font-weight: 600; font-size: 16px;">Verify Email Now</a>
          </div>
          
          <div style="font-size: 16px; color: #555; line-height: 1.8; margin-top: 25px;">
            Best regards,<br>
            <strong>The Duct Architect Team</strong>
          </div>
        </div>
        
        <div style="background: #f8f9fa; padding: 20px; text-align: center; border-top: 1px solid #e0e0e0; font-size: 12px; color: #999;">
          <p>&copy; ${new Date().getFullYear()} Duct Architect. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `;
}

/**
 * Generate onboarding reminder HTML
 */
function generateOnboardingReminderHTML(firstName, reminderType) {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://ductarchitect.com';

    return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Complete Your Setup - Duct Architect</title>
    </head>
    <body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f5f5f5;">
      <div style="max-width: 600px; margin: 0 auto; background-color: #fff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
        <div style="background: linear-gradient(135deg, #059669 0%, #047857 100%); padding: 30px 20px; text-align: center; color: white;">
          <div style="font-size: 24px; font-weight: bold; margin: 0;">Duct Architect</div>
        </div>
        
        <div style="padding: 40px 30px;">
          <div style="font-size: 18px; font-weight: 600; color: #059669; margin-bottom: 15px;">Hi ${firstName},</div>
          
          <div style="font-size: 16px; color: #555; line-height: 1.8; margin-bottom: 25px;">
            Your email is verified! Now let's set up your account so you can start managing your HVAC projects.
          </div>
          
          <div style="text-align: center;">
            <a href="${appUrl}/onboarding" style="display: inline-block; background: #059669; color: white; text-decoration: none; padding: 14px 32px; border-radius: 6px; font-weight: 600; font-size: 16px;">Start Onboarding</a>
          </div>
          
          <div style="font-size: 16px; color: #555; line-height: 1.8; margin-top: 25px;">
            Best regards,<br>
            <strong>The Duct Architect Team</strong>
          </div>
        </div>
        
        <div style="background: #f8f9fa; padding: 20px; text-align: center; border-top: 1px solid #e0e0e0; font-size: 12px; color: #999;">
          <p>&copy; ${new Date().getFullYear()} Duct Architect. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `;
}

/**
 * CRON JOB 1: Email Verification Reminders
 * Schedule: Configured in REMINDER_CONFIG.CRON_SCHEDULES.EMAIL_VERIFICATION
 */
function startEmailVerificationReminderCron() {
    const config = REMINDER_CONFIG.EMAIL_VERIFICATION;
    const cronSchedule = REMINDER_CONFIG.CRON_SCHEDULES.EMAIL_VERIFICATION;

    cron.schedule(cronSchedule, async () => {
        console.log('[CRON] Running email verification reminder job...');
        try {
            const prisma = await initializePrisma();
            if (!prisma) {
                console.log('[CRON] Prisma not available, skipping job');
                return;
            }

            const now = new Date();

            // Get users with unverified emails
            const unverifiedUsers = await prisma.user.findMany({
                where: {
                    emailVerified: false,
                    createdAt: {
                        lte: now
                    }
                }
            });

            for (const user of unverifiedUsers) {
                const timeSinceSignup = now.getTime() - user.createdAt.getTime();
                const minutesSinceSignup = timeSinceSignup / (1000 * 60);
                const daysSinceSignup = timeSinceSignup / (1000 * 60 * 60 * 24);
                const remindersSent = user.emailVerificationRemindersSent || 0;

                let shouldSendReminder = false;
                let reminderType = '';

                // Calculate timing thresholds from config
                const firstMin = config.FIRST_REMINDER_MINUTES;
                const firstMax = firstMin + config.FIRST_REMINDER_WINDOW;
                const secondMin = config.SECOND_REMINDER_DAYS;
                const secondMax = secondMin + config.SECOND_REMINDER_WINDOW;
                const thirdMin = config.THIRD_REMINDER_DAYS;
                const thirdMax = thirdMin + config.THIRD_REMINDER_WINDOW;

                // First reminder: Check if user is in first reminder window
                if (minutesSinceSignup >= firstMin && minutesSinceSignup < firstMax && remindersSent === 0) {
                    shouldSendReminder = true;
                    reminderType = 'first';
                }
                // Second reminder: Check if user is in second reminder window
                else if (daysSinceSignup >= secondMin && daysSinceSignup < secondMax && remindersSent === 1) {
                    shouldSendReminder = true;
                    reminderType = 'second';
                }
                // Third reminder: Check if user is in third reminder window
                else if (daysSinceSignup >= thirdMin && daysSinceSignup < thirdMax && remindersSent === 2) {
                    shouldSendReminder = true;
                    reminderType = 'third';
                }
                // Weekly reminders after third reminder
                else if (daysSinceSignup >= config.THIRD_REMINDER_DAYS && remindersSent >= 3) {
                    const lastReminderTime = user.lastEmailVerificationReminderSentAt?.getTime() || 0;
                    const daysSinceLastReminder = (now.getTime() - lastReminderTime) / (1000 * 60 * 60 * 24);
                    if (daysSinceLastReminder >= config.WEEKLY_INTERVAL_DAYS) {
                        shouldSendReminder = true;
                        reminderType = 'weekly';
                    }
                }

                if (shouldSendReminder) {
                    const html = generateEmailVerificationReminderHTML(
                        user.firstName || 'User',
                        reminderType
                    );

                    const sent = await sendEmail(
                        user.email,
                        getEmailVerificationReminderSubject(reminderType),
                        html
                    );

                    if (sent) {
                        await prisma.user.update({
                            where: { id: user.id },
                            data: {
                                emailVerificationRemindersSent: remindersSent + 1,
                                lastEmailVerificationReminderSentAt: now
                            }
                        });
                        console.log(`[CRON] Email verification reminder (${reminderType}) sent to ${user.email}`);
                    }
                }
            }
            console.log('[CRON] Email verification reminder job completed successfully');
        } catch (error) {
            console.error('[CRON] Error in email verification reminder job:', error);
        }
    });

    console.log(`[CRON] Email verification reminder job started (schedule: ${cronSchedule})`);
    return 'email-verification-reminders';
}

/**
 * CRON JOB 2: Onboarding Reminders
 * Schedule: Configured in REMINDER_CONFIG.CRON_SCHEDULES.ONBOARDING
 */
function startOnboardingReminderCron() {
    const config = REMINDER_CONFIG.ONBOARDING;
    const cronSchedule = REMINDER_CONFIG.CRON_SCHEDULES.ONBOARDING;

    cron.schedule(cronSchedule, async () => {
        console.log('[CRON] Running onboarding reminder job...');
        try {
            const prisma = await initializePrisma();
            if (!prisma) {
                console.log('[CRON] Prisma not available, skipping job');
                return;
            }

            const now = new Date();

            // Get companies with verified users but incomplete onboarding
            const companiesNeedingOnboarding = await prisma.company.findMany({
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
            });

            for (const company of companiesNeedingOnboarding) {
                const primaryUser = company.users[0];
                if (!primaryUser) continue;

                const timeSinceVerification = now.getTime() - (primaryUser.emailVerifiedAt?.getTime() || 0);
                const daysSinceVerification = timeSinceVerification / (1000 * 60 * 60 * 24);
                const remindersSent = company.onboardingRemindersSent || 0;

                let shouldSendReminder = false;
                let reminderType = '';

                // Calculate timing thresholds from config
                const firstMin = config.FIRST_REMINDER_DAYS;
                const firstMax = firstMin + config.FIRST_REMINDER_WINDOW;
                const secondMin = config.SECOND_REMINDER_DAYS;
                const secondMax = secondMin + config.SECOND_REMINDER_WINDOW;
                const thirdMin = config.THIRD_REMINDER_DAYS;
                const thirdMax = thirdMin + config.THIRD_REMINDER_WINDOW;

                // First reminder: Check if company is in first reminder window
                if (daysSinceVerification >= firstMin && daysSinceVerification < firstMax && remindersSent === 0) {
                    shouldSendReminder = true;
                    reminderType = 'first';
                }
                // Second reminder: Check if company is in second reminder window
                else if (daysSinceVerification >= secondMin && daysSinceVerification < secondMax && remindersSent === 1) {
                    shouldSendReminder = true;
                    reminderType = 'second';
                }
                // Third reminder: Check if company is in third reminder window
                else if (daysSinceVerification >= thirdMin && daysSinceVerification < thirdMax && remindersSent === 2) {
                    shouldSendReminder = true;
                    reminderType = 'third';
                }
                // Weekly reminders after third reminder
                else if (daysSinceVerification >= config.THIRD_REMINDER_DAYS && remindersSent >= 3) {
                    const lastReminderTime = company.lastOnboardingReminderSentAt?.getTime() || 0;
                    const daysSinceLastReminder = (now.getTime() - lastReminderTime) / (1000 * 60 * 60 * 24);
                    if (daysSinceLastReminder >= config.WEEKLY_INTERVAL_DAYS) {
                        shouldSendReminder = true;
                        reminderType = 'weekly';
                    }
                }

                if (shouldSendReminder) {
                    const html = generateOnboardingReminderHTML(
                        primaryUser.firstName || 'User',
                        reminderType
                    );

                    const sent = await sendEmail(
                        primaryUser.email,
                        getOnboardingReminderSubject(reminderType),
                        html
                    );

                    if (sent) {
                        await prisma.company.update({
                            where: { id: company.id },
                            data: {
                                onboardingRemindersSent: remindersSent + 1,
                                lastOnboardingReminderSentAt: now
                            }
                        });
                        console.log(`[CRON] Onboarding reminder (${reminderType}) sent to company ${company.name} (${primaryUser.email})`);
                    }
                }
            }
            console.log('[CRON] Onboarding reminder job completed successfully');
        } catch (error) {
            console.error('[CRON] Error in onboarding reminder job:', error);
        }
    });

    console.log(`[CRON] Onboarding reminder job started (schedule: ${cronSchedule})`);
    return 'onboarding-reminders';
}

/**
 * Start all reminder email cron jobs
 */
function startAllReminderCrons() {
    console.log('[CRON] Initializing reminder email cron jobs...');
    startEmailVerificationReminderCron();
    startOnboardingReminderCron();
    console.log('[CRON] All reminder email cron jobs initialized');
}

/**
 * Stop all cron jobs (useful for graceful shutdown)
 */
function stopAllReminderCrons() {
    cron.getTasks().forEach((task) => {
        task.stop();
    });
    console.log('[CRON] All reminder email cron jobs stopped');
}

module.exports = {
    startEmailVerificationReminderCron,
    startOnboardingReminderCron,
    startAllReminderCrons,
    stopAllReminderCrons
};
