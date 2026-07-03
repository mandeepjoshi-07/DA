import cron from "node-cron"
import "dotenv/config"

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
const CRON_KEY = process.env.CRON_SECRET || "microlens123"
const URL      = `${BASE_URL}/api/cron/attendance/auto-clockout`

// 18:30 UTC = 00:00 IST (midnight India)
const CRON_EXPR = process.env.AUTO_CLOCKOUT_CRON_EXPR || "30 18 * * *"

async function runAutoClockout() {
  try {
    const res  = await fetch(URL, {
      method: "POST",
      headers: { "x-cron-key": CRON_KEY },
      signal: AbortSignal.timeout(30000),
    })
    const body = await res.json().catch(() => ({}))
    console.log(`[auto-clockout] ${new Date().toISOString()} — status=${res.status}`, body)
  } catch (e: any) {
    console.error(`[auto-clockout] ${new Date().toISOString()} — Error:`, e?.message || e)
  }
}

cron.schedule(CRON_EXPR, runAutoClockout, { timezone: "UTC" })
console.log(`[auto-clockout] Scheduled at "${CRON_EXPR}" UTC (midnight IST)`)

if (process.env.RUN_ON_START === "1") runAutoClockout()
