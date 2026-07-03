/*
  Backup Cron Service
  ───────────────────────────────────────────────────────────────────────────────
  Schedule  : Daily at 00:15 AM  (cron: 15 0 * * *)
  Retry     : Up to MAX_RETRIES attempts (default 3) with RETRY_DELAY_MS gap
  Output    : Timestamped ZIP in /backup at project root
  Cleanup   : Backups older than BACKUP_RETENTION_DAYS (default 30) are removed
  Logs      : Daily rotating log files in /backup/logs/  (YYYY-MM-DD.log)
              Log files older than LOG_RETENTION_DAYS (default 30) are pruned
              Each entry: [TIMESTAMP] [LEVEL] [RUN-ID] message

  Required env vars  : DATABASE_URL  OR  DB_HOST + DB_USER + DB_NAME
  Optional env vars  :
    BACKUP_DIR            – override backup root  (default: ./backup)
    BACKUP_RETENTION_DAYS – days to keep ZIP files (default: 30)
    LOG_RETENTION_DAYS    – days to keep log files (default: 30)
    BACKUP_MAX_RETRIES       – max retry attempts          (default: 3)
    BACKUP_RETRY_BASE_SEC    – base unit in seconds for    (default: 60 = 1 min)
                               Fibonacci delay sequence.
                               Delays: F(n) × base where F = 1,1,2,3,5,8 …
                               e.g. base=60s → waits: 60s, 60s, 120s, 180s …
*/

'use strict'

const path    = require('path')
const fs      = require('fs')
const { spawn } = require('child_process')
const cron    = require('node-cron')
const archiver = require('archiver')

// ── Load .env files ──────────────────────────────────────────────────────────
try {
  const dotenv = require('dotenv')
  const root = path.resolve(__dirname, '..')
  for (const file of [`.env.local`, `.env`]) {
    const p = path.join(root, file)
    if (fs.existsSync(p)) dotenv.config({ path: p, override: false })
  }
} catch (_) { /* dotenv optional */ }

// ── Config ───────────────────────────────────────────────────────────────────
const projectRoot         = path.resolve(__dirname, '..')
const backupRoot          = path.resolve(projectRoot, process.env.BACKUP_DIR || 'backup')
const logsDir             = path.join(backupRoot, 'logs')
const RETENTION_DAYS      = Math.max(1, parseInt(process.env.BACKUP_RETENTION_DAYS || '30', 10))
const LOG_RETENTION_DAYS  = Math.max(1, parseInt(process.env.LOG_RETENTION_DAYS   || '30', 10))
const MAX_RETRIES         = Math.max(1, parseInt(process.env.BACKUP_MAX_RETRIES      || '3',  10))
const RETRY_BASE_SEC      = Math.max(10, parseInt(process.env.BACKUP_RETRY_BASE_SEC  || '60', 10))

// ── Logging ──────────────────────────────────────────────────────────────────
function ensureDirs() {
  fs.mkdirSync(backupRoot, { recursive: true })
  fs.mkdirSync(logsDir,    { recursive: true })
}

function todayLogFile() {
  const d   = new Date()
  const pad = (n) => `${n}`.padStart(2, '0')
  const name = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.log`
  return path.join(logsDir, name)
}

/**
 * @param {'INFO'|'WARN'|'ERROR'|'SUCCESS'} level
 * @param {string} runId   – short ID for this backup run (keeps retries grouped)
 * @param {string} message
 */
function log(level, runId, message) {
  const ts   = new Date().toISOString()
  const line = `[${ts}] [${level.padEnd(7)}] [${runId}] ${message}`
  // Console output with colour hints via prefix
  const prefix = { INFO: '  ', WARN: '⚠ ', ERROR: '✖ ', SUCCESS: '✔ ' }
  console.log(`${prefix[level] || '  '}${line}`)
  try {
    ensureDirs()
    fs.appendFileSync(todayLogFile(), line + '\n', { encoding: 'utf8' })
  } catch (e) {
    console.error(`[LOGGER] Could not write to log file: ${e.message}`)
  }
}

// ── Log rotation ─────────────────────────────────────────────────────────────
function pruneOldLogs() {
  try {
    const now    = Date.now()
    const cutoff = LOG_RETENTION_DAYS * 86400_000
    for (const f of fs.readdirSync(logsDir)) {
      if (!/^\d{4}-\d{2}-\d{2}\.log$/.test(f)) continue
      const full = path.join(logsDir, f)
      if (now - fs.statSync(full).mtimeMs > cutoff) {
        fs.unlinkSync(full)
      }
    }
  } catch (_) { /* non-fatal */ }
}

// ── Backup ZIP cleanup ───────────────────────────────────────────────────────
function cleanupOldBackups(runId) {
  try {
    const now    = Date.now()
    const cutoff = RETENTION_DAYS * 86400_000
    let removed  = 0
    for (const f of fs.readdirSync(backupRoot)) {
      if (!/\.zip$/.test(f)) continue
      const full = path.join(backupRoot, f)
      try {
        if (now - fs.statSync(full).mtimeMs > cutoff) {
          fs.unlinkSync(full)
          removed++
        }
      } catch (e) {
        log('WARN', runId, `Could not remove old backup ${f}: ${e.message}`)
      }
    }
    if (removed > 0) log('INFO', runId, `Pruned ${removed} backup(s) older than ${RETENTION_DAYS} day(s).`)
  } catch (e) {
    log('WARN', runId, `Backup cleanup error: ${e.message}`)
  }
}

// ── Helpers ──────────────────────────────────────────────────────────────────
function makeRunId() {
  const d = new Date()
  const p = (n) => `${n}`.padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`
}

function makeTimestamp() {
  const d = new Date()
  const p = (n) => `${n}`.padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}-${p(d.getHours())}-${p(d.getMinutes())}`
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms))
}

/**
 * Returns the n-th Fibonacci number (1-indexed).
 * F(1)=1, F(2)=1, F(3)=2, F(4)=3, F(5)=5, F(6)=8 …
 */
function fib(n) {
  let a = 1, b = 1
  for (let i = 2; i < n; i++) { const t = a + b; a = b; b = t }
  return b
}

/**
 * Fibonacci wait before retry attempt `attempt` (1-based).
 * Wait before attempt 2 = F(1) × base, before attempt 3 = F(2) × base, …
 * e.g. base=60s → 60s, 60s, 120s, 180s, 300s …
 */
function fibRetryDelayMs(attempt) {
  return fib(attempt - 1) * RETRY_BASE_SEC * 1000
}

function fileSizeMb(filePath) {
  try { return (fs.statSync(filePath).size / 1024 / 1024).toFixed(2) + ' MB' } catch { return 'unknown' }
}

function getDbConfig() {
  const url = process.env.DATABASE_URL
  if (url) {
    try {
      const u = new URL(url)
      if (/^mysql/.test(u.protocol)) {
        return {
          host:     u.hostname,
          port:     u.port || '3306',
          user:     decodeURIComponent(u.username || ''),
          password: decodeURIComponent(u.password || ''),
          name:     (u.pathname || '').replace(/^\//, ''),
          source:   'DATABASE_URL',
        }
      }
    } catch (_) { /* fall through */ }
  }
  const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME } = process.env
  return {
    host:     DB_HOST,
    port:     DB_PORT || '3306',
    user:     DB_USER,
    password: DB_PASSWORD,
    name:     DB_NAME,
    source:   'DB_* env',
  }
}

function zipFile(srcSql, destZip) {
  return new Promise((resolve, reject) => {
    const out     = fs.createWriteStream(destZip)
    const archive = archiver('zip', { zlib: { level: 9 } })
    out.on('close', resolve)
    out.on('error', reject)
    archive.on('error', reject)
    archive.pipe(out)
    archive.file(srcSql, { name: path.basename(srcSql) })
    archive.finalize()
  })
}

// ── Core: one backup attempt ─────────────────────────────────────────────────
/**
 * Attempts a single mysqldump + zip.
 * @returns {Promise<{ok: boolean, error?: string}>}
 */
async function attemptBackup(runId, ts) {
  ensureDirs()

  const cfg = getDbConfig()
  if (!cfg.host || !cfg.user || !cfg.name) {
    const msg = 'Missing DB config — provide DATABASE_URL or DB_HOST + DB_USER + DB_NAME.'
    log('ERROR', runId, msg)
    return { ok: false, error: msg }
  }

  const tmpSql = path.join(backupRoot, `backup-${ts}.sql`)
  const zipOut = path.join(backupRoot, `backup-${ts}.zip`)

  log('INFO', runId, `Connecting to '${cfg.name}' via ${cfg.source} @ ${cfg.host}:${cfg.port}`)

  // Build mysqldump args — password passed via env to avoid shell exposure
  const env = { ...process.env, MYSQL_PWD: cfg.password || '' }
  const args = ['-h', cfg.host, '-P', String(cfg.port), '-u', cfg.user, cfg.name]

  const dump        = spawn('mysqldump', args, { stdio: ['ignore', 'pipe', 'pipe'], env })
  const writeStream = fs.createWriteStream(tmpSql)
  dump.stdout.pipe(writeStream)

  let stderr = ''
  dump.stderr.on('data', (chunk) => (stderr += chunk.toString()))

  const exitCode = await new Promise((resolve) => dump.on('close', resolve))

  if (exitCode !== 0) {
    const msg = `mysqldump failed (exit ${exitCode}): ${stderr.trim()}`
    log('ERROR', runId, msg)
    try { fs.existsSync(tmpSql) && fs.unlinkSync(tmpSql) } catch {}
    return { ok: false, error: msg }
  }

  // Wait for write stream to flush
  await new Promise((r) => writeStream.once('close', r))

  // Zip
  try {
    await zipFile(tmpSql, zipOut)
    fs.unlinkSync(tmpSql)
    const size = fileSizeMb(zipOut)
    log('SUCCESS', runId, `Backup file created: ${path.basename(zipOut)}  (${size})`)
    return { ok: true }
  } catch (e) {
    const msg = `Compression failed: ${e.message}`
    log('ERROR', runId, msg)
    // Keep the raw .sql so operator can inspect / compress manually
    log('WARN', runId, `Raw dump kept at: ${path.basename(tmpSql)}`)
    return { ok: false, error: msg }
  }
}

// ── Core: run with retry ─────────────────────────────────────────────────────
async function runBackupWithRetry() {
  const runId = makeRunId()
  const ts    = makeTimestamp()

  // Pre-compute Fibonacci delays so they appear clearly in the opening log
  // delay[i] = wait before attempt (i+2), i.e. before 2nd, 3rd, 4th attempt …
  const delaySchedule = Array.from({ length: MAX_RETRIES - 1 }, (_, i) =>
    `${Math.round(fibRetryDelayMs(i + 2) / 1000)}s`
  ).join(' → ')

  log('INFO', runId, `━━━ Nightly backup started — ${MAX_RETRIES} max attempt(s), Fibonacci delays: [${delaySchedule || 'none'}] ━━━`)

  let lastError = ''
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    if (attempt > 1) {
      const delayMs  = fibRetryDelayMs(attempt)
      const delaySec = Math.round(delayMs / 1000)
      const fibN     = attempt - 1
      log('INFO', runId,
        `Retry ${attempt}/${MAX_RETRIES} — Fibonacci wait F(${fibN})×${RETRY_BASE_SEC}s = ${delaySec}s …`)
      await sleep(delayMs)
    }

    log('INFO', runId, `Attempt ${attempt}/${MAX_RETRIES} starting …`)
    const startMs = Date.now()

    const result = await attemptBackup(runId, `${ts}-try${attempt}`)

    const elapsed = ((Date.now() - startMs) / 1000).toFixed(1)

    if (result.ok) {
      log('SUCCESS', runId, `Backup completed in ${elapsed}s (attempt ${attempt}/${MAX_RETRIES}).`)
      cleanupOldBackups(runId)
      pruneOldLogs()
      log('INFO', runId, `━━━ Nightly backup finished successfully ━━━`)
      return
    }

    lastError = result.error || 'Unknown error'
    log('WARN', runId, `Attempt ${attempt}/${MAX_RETRIES} failed after ${elapsed}s: ${lastError}`)
  }

  // All retries exhausted
  log('ERROR', runId, `━━━ Backup FAILED after ${MAX_RETRIES} attempt(s). Last error: ${lastError} ━━━`)
  log('ERROR', runId, 'Manual intervention required. Check the backup/logs directory for details.')
}

// ── Today's date string (YYYY-MM-DD) ─────────────────────────────────────────
function todayStr() {
  const d = new Date()
  const p = (n) => `${n}`.padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

// ── Check if today's backup ZIP already exists ───────────────────────────────
function todayBackupExists() {
  try {
    const date  = todayStr()
    const files = fs.readdirSync(backupRoot).filter(f => f.endsWith('.zip') && f.includes(date))
    return files.length > 0
  } catch (_) {
    return false
  }
}

// ── Continuous retry loop ────────────────────────────────────────────────────
// Starts at midnight. Keeps retrying with Fibonacci delays until backup succeeds.
// Max delay between retries is capped at LOOP_MAX_DELAY_MIN minutes.
// Stops automatically when today's backup exists (success) or day changes.
const LOOP_BASE_MIN     = parseInt(process.env.BACKUP_LOOP_BASE_MIN    || '5',   10) // 5 min base
const LOOP_MAX_DELAY_MIN = parseInt(process.env.BACKUP_LOOP_MAX_DELAY_MIN || '120', 10) // 2 hr cap

let   loopRunningForDate = null // prevents two loops running at once

async function continuousRetryLoop() {
  const startDate = todayStr()

  // Prevent a second loop from starting if one is already running for today
  if (loopRunningForDate === startDate) {
    const runId = makeRunId()
    log('INFO', runId, `Retry loop already running for ${startDate} — ignoring duplicate trigger.`)
    return
  }
  loopRunningForDate = startDate

  let attempt = 0

  while (true) {
    // Safety: stop if day has changed (new midnight will start its own loop)
    if (todayStr() !== startDate) {
      const runId = makeRunId()
      log('INFO', runId, `Day changed to ${todayStr()} — stopping retry loop for ${startDate}.`)
      loopRunningForDate = null
      return
    }

    // Already done for today?
    if (todayBackupExists()) {
      const runId = makeRunId()
      log('INFO', runId, `✔ Backup for ${startDate} confirmed on disk — retry loop complete.`)
      loopRunningForDate = null
      return
    }

    attempt++
    const runId = makeRunId()
    log('INFO', runId, `━━━ Retry loop attempt #${attempt} for ${startDate} ━━━`)

    const result = await attemptBackup(runId, makeTimestamp() + `-loop${attempt}`)

    if (result.ok) {
      cleanupOldBackups(runId)
      pruneOldLogs()
      log('INFO', runId, `━━━ Backup completed on attempt #${attempt} — loop done ━━━`)
      loopRunningForDate = null
      return
    }

    // Failed — compute Fibonacci delay, capped at LOOP_MAX_DELAY_MIN
    const rawDelaySec = fib(attempt) * LOOP_BASE_MIN * 60
    const delaySec    = Math.min(rawDelaySec, LOOP_MAX_DELAY_MIN * 60)
    const delayMin    = Math.round(delaySec / 60)

    log('WARN', runId,
      `Attempt #${attempt} failed. Next retry in ${delayMin} min (Fibonacci: F(${attempt})×${LOOP_BASE_MIN}min, capped at ${LOOP_MAX_DELAY_MIN}min) …`)

    await sleep(delaySec * 1000)
  }
}

// ── Scheduler ────────────────────────────────────────────────────────────────
// Fires at midnight IST and starts the continuous retry loop.
// The loop keeps retrying with Fibonacci delays until the day's backup succeeds.
function startCron() {
  const task = cron.schedule('0 0 * * *', () => {
    continuousRetryLoop().catch((e) => {
      const runId = makeRunId()
      log('ERROR', runId, `Unhandled error in retry loop: ${e?.message || e}`)
      loopRunningForDate = null
    })
  }, { timezone: 'Asia/Kolkata' })

  const startId = makeRunId()
  log('INFO', startId, `━━━ Daily backup cron started — fires at 00:00 AM IST with continuous Fibonacci retry ━━━`)
  log('INFO', startId, `Retry base: ${LOOP_BASE_MIN} min | Max delay per retry: ${LOOP_MAX_DELAY_MIN} min | Keeps retrying all night until success`)
  log('INFO', startId, `Retention: ${RETENTION_DAYS} days (backups), ${LOG_RETENTION_DAYS} days (logs)`)
  log('INFO', startId, `Backup dir: ${backupRoot}`)
  log('INFO', startId, `Log dir   : ${logsDir}`)

  return task
}

// ── Entry point ──────────────────────────────────────────────────────────────
if (typeof window === 'undefined') {
  if (require.main === module) {
    startCron()
  }
} else {
  console.warn('[backup-cron] Should not run in browser context.')
}

module.exports = { startCron, runBackupWithRetry, continuousRetryLoop, todayBackupExists }
