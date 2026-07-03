import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"

const db = prisma as any

function generateId() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

export async function POST(request: NextRequest) {
  const key = request.headers.get("x-cron-key")
  if (key !== (process.env.CRON_SECRET || "microlens123")) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 })
  }

  try {
    const now = new Date()
    const today = now.toISOString().split("T")[0] // UTC today
    const yesterdayDate = new Date(now.getTime() - 24 * 60 * 60 * 1000)
    const yesterday = yesterdayDate.toISOString().split("T")[0]

    // 1. Close open records from previous days
    const openRecords: any[] = await db.$queryRawUnsafe(`
      SELECT id, checkIn, date, totalBreakMinutes, status
      FROM attendance
      WHERE checkIn IS NOT NULL AND checkOut IS NULL AND date < ?
    `, today)

    for (const rec of openRecords) {
      const dateObj = typeof rec.date === "string" ? new Date(rec.date) : rec.date;
      const yyyy = dateObj.getUTCFullYear()
      const mm = String(dateObj.getUTCMonth() + 1).padStart(2, "0")
      const dd = String(dateObj.getUTCDate()).padStart(2, "0")
      
      const clockOutTime = new Date(`${yyyy}-${mm}-${dd}T18:30:00.000Z`)
      const checkInTime = new Date(rec.checkIn)

      const diffMs = Math.max(clockOutTime.getTime() - checkInTime.getTime(), 0)
      const breakMs = (rec.totalBreakMinutes || 0) * 60000
      const netMs = Math.max(diffMs - breakMs, 0)
      const workHours = Math.round((netMs / 3600000) * 100) / 100
      
      await db.$executeRawUnsafe(
        `UPDATE attendance SET checkOut = ?, workHours = ?, updatedAt = ? WHERE id = ?`,
        clockOutTime, workHours, now, rec.id
      )
    }

    // 2. Generate "absent" records for employees who missed yesterday
    const missingUsers: any[] = await db.$queryRawUnsafe(`
      SELECT id, companyId FROM users 
      WHERE isActive = 1 AND role NOT IN ('super_admin') 
      AND id NOT IN (SELECT userId FROM attendance WHERE date = ?)
    `, yesterday)

    for (const missingUser of missingUsers) {
      const id = generateId()
      const status = "absent"
      await db.$executeRawUnsafe(
        `INSERT INTO attendance (id, userId, companyId, date, status, totalBreakMinutes, workHours, isOutsideOffice, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, 0, NULL, 0, ?, ?)`,
        id, missingUser.id, missingUser.companyId, yesterday, status, now, now
      )
    }

    console.log(`[auto-clockout] ${now.toISOString()} — closed ${openRecords.length} records, generated ${missingUsers.length} absent records for ${yesterday}`)
    return NextResponse.json({ success: true, count: openRecords.length, absentCount: missingUsers.length })
  } catch (error) {
    console.error("[auto-clockout] Error:", error)
    return NextResponse.json({ success: false, error: "Failed" }, { status: 500 })
  }
}
