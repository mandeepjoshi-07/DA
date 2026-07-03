import type { NextRequest } from "next/server"
import { requireSuperAdmin } from "@/lib/auth"
import { prisma } from "@/lib/db"

const SCHEDULE_KEY = "db_backup_schedule"
const DEFAULT_SCHEDULE = { dailyBackupTime: "03:00", retentionPeriod: 30, enabled: true }

export async function POST(request: NextRequest) {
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
