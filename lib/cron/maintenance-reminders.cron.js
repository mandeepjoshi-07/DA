/**
 * Cron Job: Maintenance Reminder Emails
 *
 * Runs daily at 8 AM. Finds MaintenanceRecords whose scheduledDate is within
 * the next 7 days, emails the project client, and sends an in-app notification
 * to admin/manager users. Sets notificationSentAt to prevent duplicate sends.
 */

const cron = require('node-cron');
const nodemailer = require('nodemailer');
const { getCompanyDateFormat, formatDateServer } = require('@/lib/utils/server-date-format');

const IS_PROD = process.env.NODE_ENV === 'production';
const REMINDER_DAYS = 7; // Send reminder this many days before scheduled date

console.log(`[MAINTENANCE-CRON] Initializing Maintenance Reminder Cron (${IS_PROD ? 'PRODUCTION' : 'DEVELOPMENT'})`);

let emailTransporter = null;
let prismaClient = null;

function initializeEmailTransporter() {
    if (!emailTransporter) {
        emailTransporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST || 'smtp.hostinger.com',
            port: parseInt(process.env.SMTP_PORT || '465'),
            secure: process.env.SMTP_SECURE === 'true' || process.env.SMTP_PORT === '465',
            auth: {
                user: process.env.SMTP_USER || process.env.EMAIL_USER || '',
                pass: process.env.SMTP_PASS || process.env.EMAIL_PASSWORD || '',
            },
        });
    }
    return emailTransporter;
}

async function initializePrisma() {
    if (!prismaClient) {
        try {
            const { PrismaClient } = require('@prisma/client');
            prismaClient = new PrismaClient({ log: ['error'] });
        } catch (error) {
            console.error('[MAINTENANCE-CRON] Failed to initialize Prisma:', error.message);
            return null;
        }
    }
    return prismaClient;
}

function shouldCcSupport() {
    const url = (process.env.NEXT_PUBLIC_BASE_URL || '').toLowerCase();
    return url.includes('ductarchitect.com');
}

async function sendReminderEmail(to, clientName, equipmentName, projectName, scheduledDate, maintenanceTitle, companyId) {
    try {
        const transporter = initializeEmailTransporter();
        const companyDateFormat = companyId ? await getCompanyDateFormat(companyId) : 'DD/MM/YYYY';
        const dateStr = formatDateServer(scheduledDate, companyDateFormat);

        const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>Maintenance Reminder</title></head>
<body style="font-family:Arial,sans-serif;background:#f4f4f4;margin:0;padding:20px">
  <div style="max-width:600px;margin:0 auto;background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.1)">
    <div style="background:#1a73e8;color:#fff;padding:24px 32px">
      <h1 style="margin:0;font-size:22px">Maintenance Reminder</h1>
      <p style="margin:6px 0 0;opacity:0.85;font-size:14px">Upcoming scheduled maintenance</p>
    </div>
    <div style="padding:32px">
      <p style="color:#333;font-size:15px">Dear <strong>${clientName}</strong>,</p>
      <p style="color:#555;font-size:14px;line-height:1.6">
        This is a reminder that maintenance has been scheduled for your equipment.
        Please ensure access is available on the scheduled date.
      </p>
      <div style="background:#f8f9fa;border-left:4px solid #1a73e8;border-radius:4px;padding:16px 20px;margin:24px 0">
        <table style="width:100%;border-collapse:collapse;font-size:14px">
          <tr>
            <td style="padding:6px 0;color:#666;width:40%">Maintenance</td>
            <td style="padding:6px 0;color:#333;font-weight:600">${maintenanceTitle}</td>
          </tr>
          <tr>
            <td style="padding:6px 0;color:#666">Equipment</td>
            <td style="padding:6px 0;color:#333">${equipmentName}</td>
          </tr>
          <tr>
            <td style="padding:6px 0;color:#666">Project</td>
            <td style="padding:6px 0;color:#333">${projectName}</td>
          </tr>
          <tr>
            <td style="padding:6px 0;color:#666">Scheduled Date</td>
            <td style="padding:6px 0;color:#e53935;font-weight:600">${dateStr}</td>
          </tr>
        </table>
      </div>
      <p style="color:#555;font-size:13px">
        If you have any questions or need to reschedule, please contact us at your earliest convenience.
      </p>
    </div>
    <div style="background:#f4f4f4;padding:16px 32px;text-align:center;font-size:12px;color:#999">
      Duct Architect &mdash; HVAC Management Platform
    </div>
  </div>
</body>
</html>`;

        const mailOptions = {
            from: `"Duct Architect" <${process.env.SMTP_USER || process.env.ADMIN_EMAIL}>`,
            to,
            subject: `Maintenance Reminder: ${equipmentName} — ${dateStr}`,
            html,
            ...(shouldCcSupport() && process.env.ADMIN_EMAIL ? { cc: process.env.ADMIN_EMAIL } : {}),
        };

        await transporter.sendMail(mailOptions);
        console.log(`[MAINTENANCE-CRON] Reminder email sent to ${to} for "${equipmentName}"`);
        return true;
    } catch (error) {
        console.error(`[MAINTENANCE-CRON] Failed to send email to ${to}:`, error.message);
        return false;
    }
}

async function sendAdminNotification(prisma, companyId, maintenanceId, equipmentName, clientName, scheduledDate) {
    try {
        const companyDateFormat = await getCompanyDateFormat(companyId);
        const dateStr = formatDateServer(scheduledDate, companyDateFormat);

        const adminUsers = await prisma.user.findMany({
            where: {
                companyId,
                role: { in: ['admin', 'manager'] },
                isActive: true,
            },
            select: { id: true },
        });

        let count = 0;
        for (const adminUser of adminUsers) {
            try {
                await prisma.notification.create({
                    data: {
                        userId: adminUser.id,
                        companyId,
                        title: 'Maintenance Due Soon',
                        message: `${equipmentName} for client "${clientName}" is scheduled on ${dateStr}`,
                        type: 'maintenance',
                        actionUrl: `/maintenance`,
                        metadata: JSON.stringify({ maintenanceId, scheduledDate }),
                        isRead: false,
                    },
                });
                count++;
            } catch (notifError) {
                console.error(`[MAINTENANCE-CRON] Failed to create notification for user ${adminUser.id}:`, notifError.message);
            }
        }
        return count;
    } catch (error) {
        console.error('[MAINTENANCE-CRON] Failed to send admin notifications:', error.message);
        return 0;
    }
}

async function processMaintenanceReminders() {
    const prisma = await initializePrisma();
    if (!prisma) return;

    try {
        const now = new Date();
        const reminderCutoff = new Date(now);
        reminderCutoff.setDate(reminderCutoff.getDate() + REMINDER_DAYS);

        // Find all scheduled maintenance records due within next 7 days
        // that haven't had a notification sent yet
        const dueRecords = await prisma.maintenanceRecord.findMany({
            where: {
                status: { in: ['scheduled', 'pending'] },
                scheduledDate: {
                    gte: now,
                    lte: reminderCutoff,
                },
                notificationSentAt: null,
                projectId: { not: null },
            },
            include: {
                project: {
                    select: {
                        id: true,
                        name: true,
                        clientName: true,
                        clientEmail: true,
                    },
                },
            },
        });

        if (dueRecords.length === 0) {
            console.log('[MAINTENANCE-CRON] No upcoming maintenance reminders to send');
            return;
        }

        console.log(`[MAINTENANCE-CRON] Found ${dueRecords.length} maintenance records due within ${REMINDER_DAYS} days`);

        for (const record of dueRecords) {
            if (!record.project) continue;

            const clientName = record.project.clientName || 'Client';
            const clientEmail = record.project.clientEmail;
            let emailSent = false;

            // Send email to client if email is available
            if (clientEmail) {
                emailSent = await sendReminderEmail(
                    clientEmail,
                    clientName,
                    record.equipmentName,
                    record.project.name,
                    record.scheduledDate,
                    record.title,
                    record.companyId
                );
            } else {
                console.log(`[MAINTENANCE-CRON] No client email for project "${record.project.name}" — skipping email`);
            }

            // Send in-app notification to admin/manager
            const notifCount = await sendAdminNotification(
                prisma,
                record.companyId,
                record.id,
                record.equipmentName,
                clientName,
                record.scheduledDate
            );

            // Mark notification as sent regardless of email delivery
            // (we still sent in-app notification)
            await prisma.maintenanceRecord.update({
                where: { id: record.id },
                data: { notificationSentAt: new Date() },
            });

            console.log(`[MAINTENANCE-CRON] Processed "${record.equipmentName}": email=${emailSent}, notifications=${notifCount}`);
        }

        console.log(`[MAINTENANCE-CRON] Completed processing ${dueRecords.length} reminders`);
    } catch (error) {
        console.error('[MAINTENANCE-CRON] Error processing reminders:', error.message);
    }
}

// Run daily at 8 AM
const SCHEDULE = IS_PROD ? '0 8 * * *' : '0 8 * * *';

cron.schedule(SCHEDULE, async () => {
    console.log('[MAINTENANCE-CRON] Running maintenance reminder job...');
    await processMaintenanceReminders();
});

console.log(`[MAINTENANCE-CRON] Scheduled to run at 8 AM daily`);

module.exports = { processMaintenanceReminders };
