import type { NextRequest } from "next/server"
import { requireSuperAdmin } from "@/lib/auth"
import { prisma } from "@/lib/db"

const SCHEDULE_KEY = "db_backup_schedule"
const DEFAULT_SCHEDULE = { dailyBackupTime: "03:00", retentionPeriod: 30, enabled: true }

export async function GET(request: NextRequest) {
  const authResult = await requireSuperAdmin(request)
  if (authResult instanceof Response) return authResult

  try {
    const setting = await prisma.systemSetting.findUnique({ where: { key: SCHEDULE_KEY } }).catch(() => null)
    const schedule = setting ? JSON.parse(setting.value) : DEFAULT_SCHEDULE
    return Response.json({ success: true, data: schedule })
  } catch (error) {
    console.error("Get backup schedule error:", error)
    return Response.json({ success: false, error: "Failed to retrieve backup schedule" }, { status: 500 })
  }
}

async function handleUpdate(request: NextRequest) {
  const authResult = await requireSuperAdmin(request)
  if (authResult instanceof Response) return authResult

  try {
    const body = await request.json()
    const schedule = {
      dailyBackupTime: String(body.dailyBackupTime || DEFAULT_SCHEDULE.dailyBackupTime),
      retentionPeriod: Number(body.retentionPeriod || DEFAULT_SCHEDULE.retentionPeriod),
      enabled: body.enabled !== false,
    }
    await prisma.systemSetting.upsert({
      where: { key: SCHEDULE_KEY },
      create: { key: SCHEDULE_KEY, value: JSON.stringify(schedule), description: "Database backup schedule", category: "database" },
      update: { value: JSON.stringify(schedule) },
    })
    return Response.json({ success: true, data: schedule, message: "Backup schedule updated successfully" })
  } catch (error) {
    console.error("Update backup schedule error:", error)
    return Response.json({ success: false, error: "Failed to update backup schedule" }, { status: 500 })
  }
}

export { handleUpdate as PUT, handleUpdate as POST }
