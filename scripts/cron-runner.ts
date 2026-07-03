import cron from "node-cron"
import "dotenv/config"

const CRON_URL = process.env.CRON_URL || "http://localhost:3000/api/cron/invoices/mark-overdue"
const CRON_KEY = process.env.CRON_SECRET || "microlens123"

if (!CRON_KEY) {
  console.warn(`[overdue-cron] ⚠ WARNING: CRON_SECRET not set! The cron job will fail with 403 Forbidden.`)
  console.warn(`[overdue-cron] Please set CRON_SECRET in your .env file or environment variables.`)
}
// For testing: use "*/10 * * * * *" (every 10 seconds)
// For production: use "0 6 * * *" (06:00 daily morning)
const CRON_EXPR = process.env.OVERDUE_CRON_EXPR || "*/10 * * * * *" // Default to every 10 seconds for testing

async function invokeCron() {
  try {
    const res = await fetch(CRON_URL, { 
      headers: { "x-cron-key": CRON_KEY },
      signal: AbortSignal.timeout(30000) // 30 second timeout
    })
    const body = await res.json().catch(() => ({}))
    const ok = res.ok && body.success !== false
    if (ok) {
      console.log(`[overdue-cron] ${new Date().toISOString()} ✓ Success - status=${res.status}`, body)
    } else if (res.status === 403) {
      console.error(`[overdue-cron] ${new Date().toISOString()} ✗ Forbidden (403) - CRON_SECRET mismatch or not set`)
      console.error(`[overdue-cron] Make sure CRON_SECRET environment variable matches the one in your .env file`)
    } else {
      console.warn(`[overdue-cron] ${new Date().toISOString()} ⚠ Warning - status=${res.status}`, body)
    }
  } catch (e: any) {
    if (e?.cause?.code === 'ECONNREFUSED') {
      console.error(`[overdue-cron] ${new Date().toISOString()} ✗ Connection refused - Make sure Next.js server is running on ${CRON_URL}`)
    } else if (e?.name === 'AbortError') {
      console.error(`[overdue-cron] ${new Date().toISOString()} ✗ Timeout - Request took longer than 30 seconds`)
    } else {
      console.error(`[overdue-cron] ${new Date().toISOString()} ✗ Failed:`, e?.message || e)
    }
  }
}
 
cron.schedule(CRON_EXPR, invokeCron, { timezone: process.env.TZ })

// Test connection on startup (optional, set RUN_ON_START=1 to enable)
if (process.env.RUN_ON_START === "1") {
  // console.log(`[overdue-cron] Testing connection on startup...`)
  invokeCron()
}

