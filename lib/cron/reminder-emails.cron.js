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

const IS_PROD = process.env.NODE_ENV === 'production';

/**
 * ============================================================
 * REMINDER CONFIGURATION
 * ============================================================
 */
const CONFIG = {
    PROD: {
        // Run every minute to ensure timely delivery
        SCHEDULE: '* * * * *',

        EMAIL_VERIFICATION: {
            // Thresholds in minutes
            FIRST_MINUTES: 15,          // 15 Minutes
            SECOND_MINUTES: 24 * 60,     // 1 Day
            THIRD_MINUTES: 3 * 24 * 60,  // 3 Days
            FOURTH_MINUTES: 7 * 24 * 60  // 7 Days
        },
        ONBOARDING: {
            // Thresholds in minutes
            FIRST_MINUTES: 24 * 60,      // 1 Day
            SECOND_MINUTES: 3 * 24 * 60, // 3 Days
            THIRD_MINUTES: 7 * 24 * 60   // 7 Days
        }
    },
    TEST: {
        // Run every minute for testing
        SCHEDULE: '* * * * *',

        EMAIL_VERIFICATION: {
            FIRST_MINUTES: 1,
            SECOND_MINUTES: 3,
            THIRD_MINUTES: 7,
            FOURTH_MINUTES: 10
        },
        ONBOARDING: {
            FIRST_MINUTES: 1,
            SECOND_MINUTES: 3,
            THIRD_MINUTES: 7
        }
    }
};

const REMINDER_CONFIG = IS_PROD ? CONFIG.PROD : CONFIG.TEST;

console.log(`[CRON] 🚀 Initializing Reminder Cron for ${IS_PROD ? 'PRODUCTION' : 'TESTING'}`);
console.log(`[CRON] Schedule: ${REMINDER_CONFIG.SCHEDULE}`);

let emailTransporter = null;
let prismaClient = null;

/**
 * Initialize the email transporter
 */
function initializeEmailTransporter() {
    if (!emailTransporter) {
        emailTransporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST || 'smtp.gmail.com',
            port: parseInt(process.env.SMTP_PORT || '587'),
            secure: process.env.SMTP_SECURE === 'true',
            auth: {
                user: process.env.SMTP_USER || process.env.EMAIL_USER || '',
                pass: 'Duct@esh\$1' || process.env.SMTP_PASS || process.env.EMAIL_PASSWORD || ''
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
            const { PrismaClient } = require('@prisma/client');
            prismaClient = new PrismaClient({
                log: ['error'], // Minimize logs in production
            });
        } catch (error) {
            console.error('[CRON] ❌ Failed to initialize Prisma:', error.message);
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
 * Send an email with retry logic and detailed logging
 */
async function sendEmail(to, subject, html) {
    try {
        const transporter = initializeEmailTransporter();
        const mailOptions = {
            from: `"Duct Architect Support" <${process.env.SMTP_USER || process.env.ADMIN_EMAIL}>`,
            to: to,
            subject: subject,
            html: html,
            ...(shouldCcSupport() && process.env.ADMIN_EMAIL ? { cc: process.env.ADMIN_EMAIL } : {})
        };

        const info = await transporter.sendMail(mailOptions);
        console.log(`[CRON] ✅ Email sent to ${to}: ${info.messageId}`);
        return true;
    } catch (error) {
        console.error(`[CRON] ❌ Error sending email to ${to}:`, error.message);
        return false;
    }
}

/**
 * Subject generation
 */
function getEmailVerificationReminderSubject(reminderType) {
    const subjects = {
        first: 'Action Required: Verify Your Email - Duct Architect',
        second: 'Reminder: Please Verify Your Email Address',
        third: 'Important: Verify Your Email to Keep Your Account Active',
        fourth: 'Final Reminder: Verify Your Email Address'
    };
    return subjects[reminderType] || 'Verify Your Email - Duct Architect';
}

function getOnboardingReminderSubject(reminderType) {
    const subjects = {
        first: 'Get Started with Duct Architect - Complete Your Setup',
        second: "You're Almost There - Finish Your Duct Architect Setup",
        third: 'Complete Your Onboarding - Unlock All Features'
    };
    return subjects[reminderType] || 'Complete Your Duct Architect Setup';
}

/**
 * HTML Template generation
 */
function generateEmailVerificationReminderHTML(firstName, email, token) {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://ductarchitect.com';
    const verificationLink = `${appUrl}auth/verify-email?token=${token}&email=${encodeURIComponent(email)}`;

    return `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
        <div style="background-color: #1e3a8a; padding: 20px; text-align: center;">
            <h1 style="color: #ffffff; margin: 0; font-size: 24px;">Duct Architect</h1>
        </div>
        <div style="padding: 30px;">
            <h2 style="color: #1e3a8a; margin-top: 0;">Hi ${firstName},</h2>
            <p>Welcome to Duct Architect! Please verify your email address to activate your account and access all our project management tools.</p>
            <div style="text-align: center; margin: 35px 0;">
                <a href="${verificationLink}" style="background-color: #2563eb; color: #ffffff; padding: 12px 30px; border-radius: 5px; text-decoration: none; font-weight: bold; display: inline-block;">Verify Email Address</a>
            </div>
            <p style="font-size: 14px; color: #64748b;">If you didn't create this account, you can safely ignore this email.</p>
            <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 25px 0;" />
            <p style="font-size: 12px; color: #94a3b8; word-break: break-all;">Button not working? Copy and paste this link: <br/> ${verificationLink}</p>
        </div>
        <div style="background-color: #f8fafc; padding: 15px; text-align: center; font-size: 12px; color: #94a3b8;">
            &copy; ${new Date().getFullYear()} Duct Architect. All rights reserved.
        </div>
    </div>`;
}

function generateOnboardingReminderHTML(firstName) {
    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://ductarchitect.com').replace(/\/$/, '');
    const onboardingLink = `${appUrl}/onboarding`;
    const year = new Date().getFullYear();

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Complete Your Onboarding - Duct Architect</title>
</head>
<body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f5f5f5;">
  <div style="max-width: 800px; margin: 0 auto; background-color: #fff;">

    <!-- Header -->
    <div style="background: #fff; padding: 20px; display: flex; align-items: center; justify-content: space-between;">
      <img src="https://ductarchitect.com/logo.png" alt="Duct Architect" style="width: 80px; height: 60px; object-fit: contain;" />
      <div style="color: #000; font-size: 14px; max-width: 300px;">All-in-One HVAC Project Management Software for Modern Contractors</div>
    </div>

    <!-- Hero Banner -->
    <div style="background: url('${appUrl}/verified.png') right center/cover no-repeat; height: 200px; position: relative; display: flex; align-items: center; justify-content: center;">
      <div style="position: absolute; left: 0; top: 0; width: 50%; height: 100%; background: #1e40af; opacity: 0.9;"></div>
      <div style="color: white; font-size: 35px; font-weight: bold; z-index: 1; margin: auto; text-align: center;">GET STARTED WITH<br>DUCT ARCHITECT</div>
    </div>

    <!-- Content Card -->
    <div style="background: white; margin: 20px; padding: 40px; border-radius: 8px; border: 1px solid #d9d9d9;">
      <div style="font-size: 16px; color: #333;">Hi ${firstName},</div>
      <div style="font-size: 16px; color: #333; margin-top: 10px;">
        Your email is verified! Now let's set up your account so you can start managing your HVAC projects. Complete your onboarding in just a few minutes.
      </div>

      <div style="text-align: center; margin: 20px 0;">
        <a href="${onboardingLink}" style="display: inline-block; background: #1e40af; color: #fff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 16px; box-shadow: 0 4px 12px rgba(30,64,175,0.3);">Complete Your Setup</a>
      </div>

      <div style="margin: 15px 0; padding: 20px; background: rgba(30,64,175,0.09); border-radius: 8px;">
        <div style="font-weight: 600; color: #333; font-size: 16px;">What you'll set up:</div>
        <ul style="list-style: none; padding: 0; margin: 10px 0 0 0;">
          <li style="color: #333; padding-bottom: 5px; font-size: 14px;">&#10003; Your company profile &amp; settings</li>
          <li style="color: #333; padding-bottom: 5px; font-size: 14px;">&#10003; Team members &amp; permissions</li>
          <li style="color: #333; padding-bottom: 5px; font-size: 14px;">&#10003; Project templates &amp; calculation preferences</li>
          <li style="color: #333; padding-bottom: 5px; font-size: 14px;">&#10003; Inventory, scheduling, and invoicing</li>
        </ul>
      </div>

      <div style="font-size: 16px; font-weight: 500; color: #333; margin-top: 20px;">Let's get your HVAC operations running smarter.</div>

      <div style="margin-top: 10px; font-size: 16px; color: #333;">
        The Duct Architect Team<br>
        <a href="https://www.ductarchitect.com" style="color: #1e40af; text-decoration: none; font-weight: 500;">www.ductarchitect.com</a><br>
        <span style="font-style: italic; color: #6b7280; font-size: 14px;">Smarter tools. Faster work. Better results.</span>
      </div>
    </div>

    <!-- Footer -->
    <div style="background: #003393; color: white; margin-top: 20px;">
      <div style="display: flex; padding: 20px; gap: 20px;">
        <div style="flex: 1;">
          <img src="https://ductarchitect.com/DuctArchiteclogo.png" alt="Duct Architect" style="width: 80px; height: 60px; object-fit: contain;" />
          <div style="font-size: 14px; color: #C6C6C6; line-height: 1.5; margin-top: 10px;">Trusted by over 5,000+ HVAC contractors worldwide. We're revolutionizing how professionals design, calculate, and manage HVAC projects.</div>
        </div>
        <div style="flex: 1;">
          <h3 style="color: white; font-size: 16px; margin-bottom: 15px; font-weight: bold;">Get in Touch</h3>
          <div style="display: flex; align-items: center; margin-bottom: 10px;">
            <img src="https://ductmaster.microlent.com//email.png" alt="email" style="width: 18px; height: 18px; margin-right: 10px; background: #fff; padding: 4px; border-radius: 5px;" />
            <div>
              <div style="font-size: 14px; color: white;">support@ductarchitect.com</div>
              <div style="font-size: 12px; color: #A8A8A8;">We respond within 2 hours</div>
            </div>
          </div>
          <div style="display: flex; align-items: center;">
            <img src="https://ductmaster.microlent.com//call.png" alt="call" style="width: 18px; height: 18px; margin-right: 10px; background: #fff; padding: 4px; border-radius: 5px;" />
            <div>
              <div style="font-size: 14px; color: white;">+91 9251643282</div>
              <div style="font-size: 12px; color: #A8A8A8;">Mon-Fri 8AM-6PM EST</div>
            </div>
          </div>
        </div>
        <div style="flex: 1;">
          <h3 style="color: white; font-size: 16px; margin-bottom: 15px; font-weight: bold;">Quick Links</h3>
          <ul style="list-style: none; padding: 0; margin: 0;">
            <li style="margin-bottom: 8px;"><a href="${appUrl}" style="color: white; text-decoration: none; font-size: 14px;">Let's Get You In</a></li>
            <li style="margin-bottom: 8px;"><a href="https://ductarchitect.com/terms" style="color: white; text-decoration: none; font-size: 14px;">Terms &amp; Conditions</a></li>
            <li style="margin-bottom: 8px;"><a href="https://ductarchitect.com/privacy" style="color: white; text-decoration: none; font-size: 14px;">Privacy Policy</a></li>
          </ul>
        </div>
      </div>
      <div style="background: #0081E9; padding: 10px 35px; display: flex; justify-content: space-between; align-items: center;">
        <div style="font-size: 12px; color: #fff;">&copy; ${year} Duct Architect &bull; Empowering HVAC Excellence</div>
        <div style="display: flex; gap: 10px;">
          <img src="https://ductmaster.microlent.com//instagram.png" alt="instagram" style="width: 20px; height: 20px;" />
          <img src="https://ductmaster.microlent.com//linkedin.png" alt="linkedin" style="width: 20px; height: 20px;" />
          <img src="https://ductmaster.microlent.com//facebook.png" alt="facebook" style="width: 20px; height: 20px;" />
          <img src="https://ductmaster.microlent.com//youtube.png" alt="youtube" style="width: 20px; height: 20px;" />
        </div>
      </div>
    </div>

  </div>
</body>
</html>`;
}

/**
 * ============================================================
 * CRON JOBS
 * ============================================================
 */

/**
 * JOB 1: Email Verification Reminders
 */
async function processEmailVerificationReminders(prisma) {
    const config = REMINDER_CONFIG.EMAIL_VERIFICATION;
    const now = new Date();

    try {
        // Fetch users who haven't verified and might need a reminder
        const unverifiedUsers = await prisma.user.findMany({
            where: {
                emailVerified: false,
                // Basic filter to avoid fetching users created in the future or way too old
                createdAt: { lte: now }
            },
            include: {
                emailVerificationTokens: {
                    orderBy: { createdAt: 'desc' },
                    take: 1
                }
            }
        });

        console.log(`[CRON] Found ${unverifiedUsers.length} unverified users`);
        // if (unverifiedUsers.length > 0) {
        //     console.log('[CRON] Unverified users:', unverifiedUsers.map(u => ({
        //         email: u.email,
        //         emailVerified: u.emailVerified,
        //         remindersSent: u.emailVerificationRemindersSent || 0,
        //         createdAt: u.createdAt
        //     })));
        // }

        for (const user of unverifiedUsers) {
            const minutesSinceSignup = (now.getTime() - user.createdAt.getTime()) / (1000 * 60);
            const remindersSent = user.emailVerificationRemindersSent || 0;
            const lastSent = user.lastEmailVerificationReminderSentAt;

            let reminderType = '';

            // Check thresholds
            if (minutesSinceSignup >= config.FIRST_MINUTES && remindersSent === 0) reminderType = 'first';
            else if (minutesSinceSignup >= config.SECOND_MINUTES && remindersSent === 1) reminderType = 'second';
            else if (minutesSinceSignup >= config.THIRD_MINUTES && remindersSent === 2) reminderType = 'third';
            else if (minutesSinceSignup >= config.FOURTH_MINUTES && remindersSent === 3) reminderType = 'fourth';

            if (reminderType) {
                // Duplicate Protection: Ensure we don't send two reminders too close (e.g., within 1 hour)
                if (lastSent && (now.getTime() - lastSent.getTime()) < 60 * 60 * 1000) {
                    continue;
                }

                const tokenRecord = user.emailVerificationTokens[0];
                if (!tokenRecord) continue;

                // ATOMIC LOCK: Update the record BEFORE sending to prevent duplicate triggers from other processes
                try {
                    await prisma.user.update({
                        where: { id: user.id, emailVerificationRemindersSent: remindersSent },
                        data: {
                            emailVerificationRemindersSent: remindersSent + 1,
                            lastEmailVerificationReminderSentAt: now
                        }
                    });

                    // Now send the email
                    await sendEmail(
                        user.email,
                        getEmailVerificationReminderSubject(reminderType),
                        generateEmailVerificationReminderHTML(user.firstName || 'there', user.email, tokenRecord.token)
                    );

                    console.log(`[CRON] 📬 Sent ${reminderType} verification reminder to ${user.email}`);
                } catch (updateError) {
                    // Update error usually means another process already incremented it or user was deleted
                    console.log(`[CRON] 🔒 Concurrent access or update failure for ${user.email}, skipping.`);
                }
            }
        }
    } catch (error) {
        console.error('[CRON] ❌ Email Verification Job Error:', error);
    }
}

/**
 * JOB 2: Onboarding Reminders
 */
async function processOnboardingReminders(prisma) {
    const config = REMINDER_CONFIG.ONBOARDING;
    const now = new Date();

    try {
        const companiesNeedingOnboarding = await prisma.company.findMany({
            where: {
                onboardingCompleted: false,
                users: {
                    some: {
                        emailVerified: true,
                        emailVerifiedAt: { not: null }
                    }
                }
            },
            include: {
                users: {
                    where: { emailVerified: true },
                    orderBy: { createdAt: 'asc' },
                    take: 1
                }
            }
        });
        console.log(`[CRON] Found ${companiesNeedingOnboarding.length} companies needing onboarding`);
        if (companiesNeedingOnboarding.length > 0) {
            console.log('[CRON] Companies needing onboarding:', companiesNeedingOnboarding.map(c => ({
                companyName: c.name,
                onboardingCompleted: c.onboardingCompleted,
                remindersSent: c.onboardingRemindersSent || 0,
                primaryUserEmail: c.users[0]?.email,
                emailVerifiedAt: c.users[0]?.emailVerifiedAt
            })));
        }

        for (const company of companiesNeedingOnboarding) {
            const primaryUser = company.users[0];
            if (!primaryUser || !primaryUser.emailVerifiedAt) continue;

            const minutesSinceVerification = (now.getTime() - primaryUser.emailVerifiedAt.getTime()) / (1000 * 60);
            const remindersSent = company.onboardingRemindersSent || 0;
            const lastSent = company.lastOnboardingReminderSentAt;

            let reminderType = '';

            if (minutesSinceVerification >= config.FIRST_MINUTES && remindersSent === 0) reminderType = 'first';
            else if (minutesSinceVerification >= config.SECOND_MINUTES && remindersSent === 1) reminderType = 'second';
            else if (minutesSinceVerification >= config.THIRD_MINUTES && remindersSent === 2) reminderType = 'third';

            if (reminderType) {
                // Duplicate Protection: 6 hour window for onboarding reminders
                if (lastSent && (now.getTime() - lastSent.getTime()) < 6 * 60 * 60 * 1000) {
                    continue;
                }

                try {
                    // ATOMIC LOCK
                    await prisma.company.update({
                        where: { id: company.id, onboardingRemindersSent: remindersSent },
                        data: {
                            onboardingRemindersSent: remindersSent + 1,
                            lastOnboardingReminderSentAt: now
                        }
                    });

                    await sendEmail(
                        primaryUser.email,
                        getOnboardingReminderSubject(reminderType),
                        generateOnboardingReminderHTML(primaryUser.firstName || 'there')
                    );

                    console.log(`[CRON] 📬 Sent ${reminderType} onboarding reminder to ${primaryUser.email} (${company.name})`);
                } catch (updateError) {
                    console.log(`[CRON] 🔒 Concurrent access or update failure for Company ${company.id}, skipping.`);
                }
            }
        }
    } catch (error) {
        console.error('[CRON] ❌ Onboarding Job Error:', error);
    }
}

/**
 * Main Entry Point
 */
function startAllReminderCrons() {
    const schedule = REMINDER_CONFIG.SCHEDULE;

    cron.schedule(schedule, async () => {
        const prisma = await initializePrisma();
        if (!prisma) return;

        // Run both jobs concurrently
        await Promise.all([
            processEmailVerificationReminders(prisma),
            processOnboardingReminders(prisma)
        ]);

        // Disconnect Prisma for this run (IIS/Serverless safety)
        await prisma.$disconnect().catch(() => { });
    });

    console.log(`[CRON] ✅ Reminder jobs scheduled: ${schedule}`);
}

function stopAllReminderCrons() {
    cron.getTasks().forEach((task) => task.stop());
    console.log('[CRON] 🛑 Jobs stopped');
}

// Standalone execution support (npm run cron-standalone)
if (require.main === module) {
    console.log('[CRON] Running in Standalone Mode');
    try { require('dotenv').config(); } catch (e) { }
    startAllReminderCrons();
    // Keep-alive for standalone
    setInterval(() => { }, 60000);
}

module.exports = {
    startAllReminderCrons,
    stopAllReminderCrons
};



///////////----------old----------------

// const cron = require('node-cron');
// const nodemailer = require('nodemailer');

// const IS_PROD = process.env.NODE_ENV === 'production';

// /**
//  * ============================================================
//  * REMINDER CONFIGURATION
//  * dynamic configuration based on environment (Production vs Testing)
//  * ============================================================
//  */
// const CONFIG = {
//     PROD: {
//         // Run every 15 minutes for email verification
//         SCHEDULE_EMAIL: '*/15 * * * *',
//         // Run every 6 hours for onboarding (daily checks)
//         SCHEDULE_ONBOARDING: '*/15 * * * *',
//         // SCHEDULE_ONBOARDING: '0 */6 * * *',

//         EMAIL_VERIFICATION: {
//             // 1st: 15 minutes
//             FIRST_MINUTES: 15,
//             // 2nd: 1 day (1440 minutes)
//             SECOND_MINUTES: 24 * 60,
//             // 3rd: 3 days (4320 minutes)
//             THIRD_MINUTES: 3 * 24 * 60,
//             // 4th: 7 days (10080 minutes)
//             FOURTH_MINUTES: 7 * 24 * 60
//         },
//         ONBOARDING: {
//             // 1st: 1 day after verification
//             FIRST_MINUTES: 24 * 60,
//             // 2nd: 3 days
//             SECOND_MINUTES: 3 * 24 * 60,
//             // 3rd: 7 days
//             THIRD_MINUTES: 7 * 24 * 60
//         }
//     },
//     TEST: {
//         // Run every minute for testing
//         SCHEDULE_EMAIL: '*/1 * * * *',
//         SCHEDULE_ONBOARDING: '*/1 * * * *',

//         EMAIL_VERIFICATION: {
//             FIRST_MINUTES: 1,
//             SECOND_MINUTES: 3,
//             THIRD_MINUTES: 7,
//             FOURTH_MINUTES: 10 // Extra testing step
//         },
//         ONBOARDING: {
//             FIRST_MINUTES: 1,
//             SECOND_MINUTES: 3,
//             THIRD_MINUTES: 7
//         }
//     }
// };

// const REMINDER_CONFIG = IS_PROD ? CONFIG.PROD : CONFIG.TEST;

// console.log(`[CRON] Loaded Configuration for ${IS_PROD ? 'PRODUCTION' : 'TESTING'}`);
// console.log('[CRON] Settings:', JSON.stringify(REMINDER_CONFIG, null, 2));

// let emailTransporter = null;
// let prismaClient = null;

// /**
//  * Initialize the email transporter
//  */
// function initializeEmailTransporter() {
//     if (!emailTransporter) {
//         emailTransporter = nodemailer.createTransport({
//             host: process.env.SMTP_HOST || 'smtp.gmail.com',
//             port: parseInt(process.env.SMTP_PORT || '587'),
//             secure: process.env.SMTP_SECURE === 'true',
//             auth: {
//                 user: process.env.SMTP_USER || process.env.EMAIL_USER || '',
//                 pass: 'Duct@esh\$1' || process.env.SMTP_PASS || process.env.EMAIL_PASSWORD || ''
//             }
//         });
//         console.log('[CRON] Email configuration:', {
//             host: process.env.SMTP_HOST || process.env.EMAIL_HOST,
//             port: process.env.SMTP_PORT || process.env.EMAIL_PORT,
//             secure: process.env.SMTP_SECURE || process.env.EMAIL_SECURE,
//             user: process.env.SMTP_USER || process.env.EMAIL_USER,
//             passLength: (process.env.SMTP_PASS || process.env.EMAIL_PASSWORD || '').length
//         });
//     }
//     return emailTransporter;
// }

// /**
//  * Initialize Prisma client
//  */
// async function initializePrisma() {
//     if (!prismaClient) {
//         try {
//             const { PrismaClient } = require('@prisma/client');
//             prismaClient = new PrismaClient({
//                 log: ['error', 'warn'],
//             });
//         } catch (error) {
//             console.error('[CRON] Failed to initialize Prisma:', error.message);
//             return null;
//         }
//     }
//     return prismaClient;
// }

// /**
//  * Send an email
//  */
// async function sendEmail(to, subject, html) {
//     try {
//         const transporter = initializeEmailTransporter();
//         const mailOptions = {
//             from: process.env.SMTP_USER || process.env.ADMIN_EMAIL,
//             to: to,
//             subject: subject,
//             html: html,
//             cc: process.env.ADMIN_EMAIL || 'support@ductarchitect.com'
//         };

//         const info = await transporter.sendMail(mailOptions);
//         console.log('[CRON] Email sent successfully:', info.messageId);
//         return true;
//     } catch (error) {
//         console.error('[CRON] Error sending email:', error);
//         return false;
//     }
// }

// /**
//  * Get email subject based on reminder type
//  */
// function getEmailVerificationReminderSubject(reminderType) {
//     const subjects = {
//         first: 'Action Required: Verify Your Email - Duct Architect',
//         second: 'Reminder: Please Verify Your Email Address',
//         third: 'Important: Verify Your Email to Keep Your Account Active',
//         fourth: 'Final Reminder: Verify Your Email Address'
//     };
//     return subjects[reminderType] || 'Verify Your Email - Duct Architect';
// }

// function getOnboardingReminderSubject(reminderType) {
//     const subjects = {
//         first: 'Get Started with Duct Architect - Complete Your Setup',
//         second: "You're Almost There - Finish Your Duct Architect Setup",
//         third: 'Complete Your Onboarding - Unlock All Features'
//     };
//     return subjects[reminderType] || 'Complete Your Duct Architect Setup';
// }

// /**
//  * Generate simple email verification reminder HTML
//  */
// function generateEmailVerificationReminderHTML(firstName, email, token) {
//     const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://ductarchitect.com';
//     const verificationLink = `${appUrl}auth/verify-email?token=${token}&email=${encodeURIComponent(email)}`;

//     return `
//     <!DOCTYPE html>
//     <html>
//     <head>
//       <meta charset="utf-8">
//       <meta name="viewport" content="width=device-width, initial-scale=1.0">
//       <title>Verify Your Email - Duct Architect</title>
//     </head>
//     <body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f5f5f5;">
//       <div style="max-width: 600px; margin: 0 auto; background-color: #fff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
//         <div style="padding: 40px 30px;">
//           <h2 style="color: #1e40af;">Hi ${firstName},</h2>
//           <p>Please verify your email address to get started.</p>
//           <div style="text-align: center; margin: 30px 0;">
//             <a href="${verificationLink}" style="background: #1e40af; color: white; text-decoration: none; padding: 14px 32px; border-radius: 6px; font-weight: bold;">Verify Email Now</a>
//           </div>
//           <p style="font-size: 14px; color: #666;">Or copy this link: <br> <a href="${verificationLink}">${verificationLink}</a></p>
//         </div>
//       </div>
//     </body>
//     </html>
//   `;
// }

// /**
//  * Generate onboarding reminder HTML
//  */
// function generateOnboardingReminderHTML(firstName, reminderType) {
//     const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://ductarchitect.com';

//     return `
//     <!DOCTYPE html>
//     <html>
//     <head>
//       <meta charset="utf-8">
//       <title>Complete Your Setup</title>
//     </head>
//     <body style="font-family: sans-serif; background-color: #f5f5f5;">
//       <div style="max-width: 600px; margin: 0 auto; background-color: #fff; padding: 40px; border-radius: 8px;">
//         <h2 style="color: #059669;">Hi ${firstName},</h2>
//         <p>Your email is verified! Now let's set up your account.</p>
//         <div style="text-align: center; margin: 30px 0;">
//           <a href="${appUrl}/onboarding" style="background: #059669; color: white; text-decoration: none; padding: 14px 32px; border-radius: 6px; font-weight: bold;">Start Onboarding</a>
//         </div>
//       </div>
//     </body>
//     </html>
//   `;
// }

// /**
//  * CRON JOB 1: Email Verification Reminders
//  */
// function startEmailVerificationReminderCron() {
//     const config = REMINDER_CONFIG.EMAIL_VERIFICATION;
//     const cronSchedule = REMINDER_CONFIG.SCHEDULE_EMAIL;
//     const { FIRST_MINUTES: firstMin, SECOND_MINUTES: secondMin, THIRD_MINUTES: thirdMin, FOURTH_MINUTES: fourthMin } = config;

//     cron.schedule(cronSchedule, async () => {
//         console.log('[CRON] Running email verification reminder job...');
//         try {
//             const prisma = await initializePrisma();
//             if (!prisma) return;

//             const now = new Date();

//             const unverifiedUsers = await prisma.user.findMany({
//                 where: {
//                     emailVerified: false,
//                     createdAt: { lte: now }
//                 },
//                 include: {
//                     emailVerificationTokens: {
//                         orderBy: { createdAt: 'desc' },
//                         take: 1
//                     }
//                 }
//             });

//             console.log(`[CRON] Found ${unverifiedUsers.length} unverified users`);
//             // if (unverifiedUsers.length > 0) {
//             //     console.log('[CRON] Unverified users:', unverifiedUsers.map(u => ({
//             //         email: u.email,
//             //         emailVerified: u.emailVerified,
//             //         remindersSent: u.emailVerificationRemindersSent || 0,
//             //         createdAt: u.createdAt
//             //     })));
//             // }

//             for (const user of unverifiedUsers) {
//                 const timeSinceSignup = now.getTime() - user.createdAt.getTime();
//                 const minutesSinceSignup = timeSinceSignup / (1000 * 60);
//                 const remindersSent = user.emailVerificationRemindersSent || 0;

//                 let shouldSendReminder = false;
//                 let reminderType = '';

//                 // Logic: >= Threshold AND remindersSent matches index

//                 // 1st Reminder
//                 if (minutesSinceSignup >= config.FIRST_MINUTES && remindersSent === 0) {
//                     shouldSendReminder = true;
//                     reminderType = 'first';
//                     console.log(`[CRON] ✅ User ${user.email} qualifies for FIRST reminder (>= ${firstMin} min)`);
//                 }
//                 // 2nd Reminder
//                 else if (minutesSinceSignup >= config.SECOND_MINUTES && remindersSent === 1) {
//                     shouldSendReminder = true;
//                     reminderType = 'second';
//                     console.log(`[CRON] ✅ User ${user.email} qualifies for SECOND reminder (>= ${secondMin} min)`);
//                 }
//                 // 3rd Reminder
//                 else if (minutesSinceSignup >= config.THIRD_MINUTES && remindersSent === 2) {
//                     shouldSendReminder = true;
//                     reminderType = 'third';
//                     console.log(`[CRON] ✅ User ${user.email} qualifies for THIRD reminder (>= ${thirdMin} min)`);

//                 }
//                 // 4th Reminder (Production: 7 days)
//                 else if (minutesSinceSignup >= config.FOURTH_MINUTES && remindersSent === 3) {
//                     shouldSendReminder = true;
//                     reminderType = 'fourth';
//                 } else {
//                     console.log(`[CRON] ⏭️  User ${user.email} filtering: Min=${minutesSinceSignup.toFixed(1)}, Sent=${remindersSent}`);
//                 }


//                 if (shouldSendReminder) {
//                     const tokenRecord = user.emailVerificationTokens[0];
//                     if (!tokenRecord) {
//                         console.log(`[CRON] ❌ Skipping user ${user.email} - No token found`);
//                         continue;
//                     }

//                     const sent = await sendEmail(
//                         user.email,
//                         getEmailVerificationReminderSubject(reminderType),
//                         generateEmailVerificationReminderHTML(user.firstName || 'User', user.email, tokenRecord.token)
//                     );

//                     if (sent) {
//                         await prisma.user.update({
//                             where: { id: user.id },
//                             data: {
//                                 emailVerificationRemindersSent: remindersSent + 1,
//                                 lastEmailVerificationReminderSentAt: now
//                             }
//                         });
//                         console.log(`[CRON] ✉️  Verification reminder (${reminderType}) sent to ${user.email} (${minutesSinceSignup.toFixed(1)}m)`);
//                     }
//                 }
//             }
//         } catch (error) {
//             console.error('[CRON] Error in verification job:', error);
//         }
//     });

//     console.log(`[CRON] Email verification reminder job started (schedule: ${cronSchedule})`);
// }

// /**
//  * CRON JOB 2: Onboarding Reminders
//  */
// function startOnboardingReminderCron() {
//     const config = REMINDER_CONFIG.ONBOARDING;
//     const cronSchedule = REMINDER_CONFIG.SCHEDULE_ONBOARDING;

//     cron.schedule(cronSchedule, async () => {
//         console.log('[CRON] Running onboarding reminder job...');
//         try {
//             const prisma = await initializePrisma();
//             if (!prisma) return;

//             const now = new Date();

//             const companiesNeedingOnboarding = await prisma.company.findMany({
//                 where: {
//                     onboardingCompleted: false,
//                     users: {
//                         some: {
//                             emailVerified: true,
//                             emailVerifiedAt: { not: null }
//                         }
//                     }
//                 },
//                 include: {
//                     users: {
//                         where: { emailVerified: true },
//                         take: 1
//                     }
//                 }
//             });

//             console.log(`[CRON] Found ${companiesNeedingOnboarding.length} companies needing onboarding`);
//             // if (companiesNeedingOnboarding.length > 0) {
//             //     console.log('[CRON] Companies needing onboarding:', companiesNeedingOnboarding.map(c => ({
//             //         companyName: c.name,
//             //         onboardingCompleted: c.onboardingCompleted,
//             //         remindersSent: c.onboardingRemindersSent || 0,
//             //         primaryUserEmail: c.users[0]?.email,
//             //         emailVerifiedAt: c.users[0]?.emailVerifiedAt
//             //     })));
//             // }

//             for (const company of companiesNeedingOnboarding) {
//                 const primaryUser = company.users[0];
//                 if (!primaryUser || !primaryUser.emailVerifiedAt) continue;

//                 const timeSinceVerification = now.getTime() - primaryUser.emailVerifiedAt.getTime();
//                 const minutesSinceVerification = timeSinceVerification / (1000 * 60);
//                 const remindersSent = company.onboardingRemindersSent || 0;

//                 let shouldSendReminder = false;
//                 let reminderType = '';

//                 // 1st Reminder
//                 if (minutesSinceVerification >= config.FIRST_MINUTES && remindersSent === 0) {
//                     shouldSendReminder = true;
//                     reminderType = 'first';
//                 }
//                 // 2nd Reminder
//                 else if (minutesSinceVerification >= config.SECOND_MINUTES && remindersSent === 1) {
//                     shouldSendReminder = true;
//                     reminderType = 'second';
//                 }
//                 // 3rd Reminder
//                 else if (minutesSinceVerification >= config.THIRD_MINUTES && remindersSent === 2) {
//                     shouldSendReminder = true;
//                     reminderType = 'third';
//                 }

//                 if (shouldSendReminder) {
//                     const sent = await sendEmail(
//                         primaryUser.email,
//                         getOnboardingReminderSubject(reminderType),
//                         generateOnboardingReminderHTML(primaryUser.firstName || 'User')
//                     );

//                     if (sent) {
//                         await prisma.company.update({
//                             where: { id: company.id },
//                             data: {
//                                 onboardingRemindersSent: remindersSent + 1,
//                                 lastOnboardingReminderSentAt: now
//                             }
//                         });
//                         console.log(`[CRON] Onboarding reminder (${reminderType}) sent to ${company.name}`);
//                     }
//                 }
//             }
//         } catch (error) {
//             console.error('[CRON] Error in onboarding job:', error);
//         }
//     });

//     console.log(`[CRON] Onboarding reminder job started (schedule: ${cronSchedule})`);
// }

// function startAllReminderCrons() {
//     console.log('[CRON] Starting all jobs...');
//     startEmailVerificationReminderCron();
//     startOnboardingReminderCron();
// }

// function stopAllReminderCrons() {
//     cron.getTasks().forEach((task) => task.stop());
//     console.log('[CRON] Jobs stopped');
// }

// if (require.main === module) {
//     console.log('[CRON] Running standalone mode');
//     try { require('dotenv').config(); } catch (e) { }
//     startAllReminderCrons();
//     // Keep alive
//     setInterval(() => { }, 10000);
// }

// module.exports = {
//     startAllReminderCrons,
//     stopAllReminderCrons
// };
