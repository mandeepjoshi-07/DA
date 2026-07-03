import type { NextRequest } from "next/server"
import { requireSuperAdmin } from "@/lib/auth"
import { prisma } from "@/lib/db"

const LOGS_KEY = "db_maintenance_logs"

export async function GET(request: NextRequest) {
  const authResult = await requireSuperAdmin(request)
  if (authResult instanceof Response) return authResult

  try {
    const logs = await getMaintenanceLogs()
    return Response.json({ success: true, data: logs })
  } catch (error) {
    console.error("Maintenance logs error:", error)
    return Response.json({ success: false, error: "Failed to retrieve maintenance logs" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const authResult = await requireSuperAdmin(request)
  if (authResult instanceof Response) return authResult

  try {
    const body = await request.json()
    const { operation } = body

    let result: { message: string; duration: string; [k: string]: any }
    switch (operation) {
      case "optimize":
        result = await optimizeDatabase()
        break
      case "clean-temp":
        result = await cleanTemporaryData()
        break
      case "rebuild-indexes":
        result = await rebuildIndexes()
        break
      default:
        return Response.json({ success: false, error: "Invalid maintenance operation" }, { status: 400 })
    }

    await appendMaintenanceLog({ operation, status: "Success", duration: result.duration })

    return Response.json({ success: true, data: result, message: `${operation} completed successfully` })
  } catch (error) {
    console.error("Maintenance operation error:", error)
    return Response.json({ success: false, error: "Maintenance operation failed" }, { status: 500 })
  }
}

async function getMaintenanceLogs() {
  const setting = await prisma.systemSetting.findUnique({ where: { key: LOGS_KEY } }).catch(() => null)
  if (!setting) return []
  const logs: any[] = JSON.parse(setting.value)
  return logs.slice(0, 20).map((l, i) => ({
    id: i + 1,
    operation: l.operation,
    date: new Date(l.date).toLocaleString(),
    status: l.status as "Success" | "Failed",
    duration: l.duration,
  }))
}

async function appendMaintenanceLog(entry: { operation: string; status: string; duration: string }) {
  const setting = await prisma.systemSetting.findUnique({ where: { key: LOGS_KEY } }).catch(() => null)
  const logs: any[] = setting ? JSON.parse(setting.value) : []
  logs.unshift({ ...entry, date: new Date().toISOString() })
  const trimmed = logs.slice(0, 50)
  await prisma.systemSetting.upsert({
    where: { key: LOGS_KEY },
    create: { key: LOGS_KEY, value: JSON.stringify(trimmed), description: "Database maintenance logs", category: "database" },
    update: { value: JSON.stringify(trimmed) },
  })
}

async function optimizeDatabase() {
  const start = Date.now()
  // ANALYZE TABLE updates table statistics for the query optimizer
  const tables = await prisma.$queryRawUnsafe<{ TABLE_NAME: string }[]>(
    "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE' LIMIT 20"
  )
  for (const t of tables) {
    await prisma.$executeRawUnsafe(`ANALYZE TABLE \`${t.TABLE_NAME}\``).catch(() => {})
  }
  const duration = `${((Date.now() - start) / 1000).toFixed(1)}s`
  return { message: "Database optimization completed", duration, operations: ["ANALYZE TABLE"] }
}

async function cleanTemporaryData() {
  const start = Date.now()
  // Delete expired password reset tokens and old activity logs (> 90 days)
  const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000)
  const [tokens, logs] = await Promise.all([
    prisma.passwordResetToken.deleteMany({ where: { createdAt: { lt: cutoff } } }),
    prisma.userActivityLog.deleteMany({ where: { createdAt: { lt: cutoff } } }),
  ])
  const cleaned = tokens.count + logs.count
  const duration = `${((Date.now() - start) / 1000).toFixed(1)}s`
  return {
    message: `Cleaned ${cleaned} expired records`,
    cleanedSize: `${cleaned} records`,
    duration,
  }
}

async function rebuildIndexes() {
  const start = Date.now()
  // OPTIMIZE TABLE rebuilds the table and its indexes
  const tables = await prisma.$queryRawUnsafe<{ TABLE_NAME: string }[]>(
    "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE' LIMIT 10"
  )
  for (const t of tables) {
    await prisma.$executeRawUnsafe(`OPTIMIZE TABLE \`${t.TABLE_NAME}\``).catch(() => {})
  }
  const duration = `${((Date.now() - start) / 1000).toFixed(1)}s`
  return { message: "Index optimization completed", duration, tablesOptimized: tables.length }
}
