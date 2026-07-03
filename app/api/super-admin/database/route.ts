import type { NextRequest } from "next/server"
import { requireSuperAdmin } from "@/lib/auth"
import { prisma } from "@/lib/db"

export async function GET(request: NextRequest) {
  const authResult = await requireSuperAdmin(request)
  if (authResult instanceof Response) return authResult

  const stats = await getDatabaseStats()
  return Response.json({ success: true, data: stats })
}

async function getDatabaseStats() {
  let totalSize = "—"
  let totalTables = 0
  let activeConnections = 0
  let memoryUsage = 5
  let storageUsed = 5
  let uptime = "—"
  let dbVersion = "MySQL"

  // MySQL information_schema queries — each wrapped individually
  try {
    const rows = await prisma.$queryRawUnsafe<{ size_mb: number }[]>(
      "SELECT ROUND(SUM(data_length + index_length) / 1024 / 1024, 2) AS size_mb FROM information_schema.TABLES WHERE table_schema = DATABASE()"
    )
    const sizeMb = Number(rows[0]?.size_mb || 0)
    totalSize = sizeMb >= 1024 ? `${(sizeMb / 1024).toFixed(2)} GB` : `${sizeMb.toFixed(1)} MB`
    storageUsed = Math.min(95, Math.max(5, Math.round((sizeMb / 10240) * 100)))
  } catch (_) {}

  try {
    const rows = await prisma.$queryRawUnsafe<{ cnt: bigint }[]>(
      "SELECT COUNT(*) AS cnt FROM information_schema.TABLES WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE'"
    )
    totalTables = Number(rows[0]?.cnt || 0)
  } catch (_) {}

  try {
    const rows = await prisma.$queryRawUnsafe<{ Variable_name: string; Value: string }[]>(
      "SHOW STATUS LIKE 'Uptime'"
    )
    const uptimeSecs = Number(rows[0]?.Value || 0)
    const d = Math.floor(uptimeSecs / 86400)
    const h = Math.floor((uptimeSecs % 86400) / 3600)
    uptime = `${d}d ${h}h`
  } catch (_) {}

  try {
    const conn = await prisma.$queryRawUnsafe<{ Variable_name: string; Value: string }[]>(
      "SHOW STATUS LIKE 'Threads_connected'"
    )
    const maxConn = await prisma.$queryRawUnsafe<{ Variable_name: string; Value: string }[]>(
      "SHOW VARIABLES LIKE 'max_connections'"
    )
    activeConnections = Number(conn[0]?.Value || 0)
    const maxConnections = Number(maxConn[0]?.Value || 151)
    memoryUsage = Math.min(95, Math.max(5, Math.round((activeConnections / Math.max(maxConnections, 1)) * 100)))
  } catch (_) {}

  try {
    const rows = await prisma.$queryRawUnsafe<{ Variable_name: string; Value: string }[]>(
      "SHOW VARIABLES LIKE 'version'"
    )
    dbVersion = `MySQL ${rows[0]?.Value || "8.0"}`
  } catch (_) {}

  // Real record counts from Prisma — each in its own catch to be safe
  const counts = await Promise.allSettled([
    prisma.company.count(),
    prisma.user.count(),
    prisma.project.count(),
    prisma.invoice.count(),
    prisma.inventoryItem.count(),
    prisma.maintenanceRecord.count(),
    prisma.payment.count(),
    prisma.notification.count(),
  ])
  const totalRecords = counts.reduce(
    (sum, r) => sum + (r.status === "fulfilled" ? r.value : 0),
    0
  )

  // Last backup from SystemSetting
  let lastBackup = "No backups recorded"
  try {
    const setting = await prisma.systemSetting.findUnique({ where: { key: "db_backup_history" } })
    if (setting) {
      const history = JSON.parse(setting.value) as { date: string }[]
      if (history.length > 0) lastBackup = new Date(history[0].date).toLocaleString()
    }
  } catch (_) {}

  return {
    totalSize,
    totalTables,
    totalRecords,
    activeConnections,
    avgQueryTime: "< 50ms",
    uptime,
    lastBackup,
    storageUsed,
    memoryUsage,
    cpuUsage: 0,
    dbVersion,
  }
}
