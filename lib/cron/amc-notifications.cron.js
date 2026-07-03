/**
 * Cron Job: AMC Notifications
 * Runs daily at 6 AM IST.
 * - Expired AMCs → notify admins
 * - Quarter overdue / due today / upcoming 7 days → notify admins + assigned worker
 */

const cron = require('node-cron');

console.log('[AMC-CRON] Initializing AMC Notification Cron');

async function runAmcNotifications() {
  try {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || 'http://localhost:3000';
    const cronKey = process.env.CRON_SECRET;

    if (!cronKey) {
      console.error('[AMC-CRON] CRON_SECRET not set — skipping');
      return;
    }

    const res = await fetch(`${baseUrl}/api/cron/amc/notifications`, {
      method: 'POST',
      headers: {
        'x-cron-key': cronKey,
        'Content-Type': 'application/json',
      },
    });

    const data = await res.json();
    if (data.success) {
      console.log(`[AMC-CRON] Done — ${data.message}`);
    } else {
      console.error('[AMC-CRON] Failed:', data.error);
    }
  } catch (err) {
    console.error('[AMC-CRON] Error:', err.message);
  }
}

// Run daily at 6 AM
cron.schedule('0 6 * * *', async () => {
  console.log('[AMC-CRON] Running AMC notification job...');
  await runAmcNotifications();
});

console.log('[AMC-CRON] Scheduled to run at 6 AM daily');

module.exports = { runAmcNotifications };
