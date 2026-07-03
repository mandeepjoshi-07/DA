import cron from "node-cron"
import "dotenv/config"

const CRON_URL = process.env.MAINTENANCE_CRON_URL || "http://localhost:3000/api/cron/maintenance/notifications"
const CRON_KEY = process.env.CRON_SECRET || "microlens123"
const UPCOMING_DAYS = process.env.MAINTENANCE_UPCOMING_DAYS || "7" // Default 7 days

if (!CRON_KEY) {
  console.warn(`[maintenance-cron] ⚠ WARNING: CRON_SECRET not set! The cron job will fail with 403 Forbidden.`)
  console.warn(`[maintenance-cron] Please set CRON_SECRET in your .env file or environment variables.`)
}

// For testing: use "*/10 * * * * *" (every 10 seconds)
// For production: use "0 6 * * *" (06:00 daily morning)
const CRON_EXPR = process.env.MAINTENANCE_CRON_EXPR || "0 6 * * *" // Default to 6 AM daily

async function invokeCron() {
  try {
    const url = `${CRON_URL}?days=${UPCOMING_DAYS}`
    const res = await fetch(url, { 
      headers: { "x-cron-key": CRON_KEY },
      signal: AbortSignal.timeout(60000) // 60 second timeout (maintenance check might take longer)
    })
    const body = await res.json().catch(() => ({}))
    const ok = res.ok && body.success !== false
    if (ok) {
      console.log(`[maintenance-cron] ${new Date().toISOString()} ✓ Success - status=${res.status}`)
      if (body.stats) {
        console.log(`[maintenance-cron]   Upcoming: ${body.stats.upcoming.count} records, ${body.stats.upcoming.notificationsSent} notifications sent`)
        console.log(`[maintenance-cron]   Overdue: ${body.stats.overdue.count} records, ${body.stats.overdue.notificationsSent} notifications sent`)
      }
    } else if (res.status === 403) {
      console.error(`[maintenance-cron] ${new Date().toISOString()} ✗ Forbidden (403) - CRON_SECRET mismatch or not set`)
      console.error(`[maintenance-cron] Make sure CRON_SECRET environment variable matches the one in your .env file`)
    } else {
      console.warn(`[maintenance-cron] ${new Date().toISOString()} ⚠ Warning - status=${res.status}`, body)
    }
  } catch (e: any) {
    if (e?.cause?.code === 'ECONNREFUSED') {
      console.error(`[maintenance-cron] ${new Date().toISOString()} ✗ Connection refused - Make sure Next.js server is running on ${CRON_URL}`)
    } else if (e?.name === 'AbortError') {
      console.error(`[maintenance-cron] ${new Date().toISOString()} ✗ Timeout - Request took longer than 60 seconds`)
    } else {
      console.error(`[maintenance-cron] ${new Date().toISOString()} ✗ Failed:`, e?.message || e)
    }
  }
}
 
cron.schedule(CRON_EXPR, invokeCron, { timezone: process.env.TZ })

console.log(`[maintenance-cron] Scheduled maintenance notifications cron job`)
console.log(`[maintenance-cron]   Expression: ${CRON_EXPR}`)
console.log(`[maintenance-cron]   URL: ${CRON_URL}`)
console.log(`[maintenance-cron]   Upcoming days threshold: ${UPCOMING_DAYS}`)

// Test connection on startup (optional, set RUN_ON_START=1 to enable)
if (process.env.RUN_ON_START === "1") {
  console.log(`[maintenance-cron] Testing connection on startup...`)
  invokeCron()
}


