import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { NotificationHelper } from "@/lib/utils/notification-helper"

const db = prisma as any

function verifyCronKey(request: NextRequest): boolean {
  const key = request.headers.get("x-cron-key")
  return !!process.env.CRON_SECRET && key === process.env.CRON_SECRET
}

/**
 * Cron: detect employees who checked in but never checked out.
 * Should run once per day (e.g. 11:59 PM or next morning at 1 AM).
 * Schedule: "0 23 * * *"  (11 PM daily)
 */
export async function GET(request: NextRequest) {
  if (!verifyCronKey(request))
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 })

  try {
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    const dateStr = yesterday.toISOString().split("T")[0]

    // Find all attendance records for yesterday that have checkIn but no checkOut
    const missed: any[] = await db.$queryRawUnsafe(`
      SELECT a.id, a.userId, a.companyId, a.date, a.checkIn,
             u.firstName, u.lastName, u.email
      FROM attendance a
      LEFT JOIN users u ON u.id = a.userId
      WHERE DATE(a.date) = ?
        AND a.checkIn IS NOT NULL
        AND a.checkOut IS NULL
    `, dateStr)

    if (!missed.length) {
      return NextResponse.json({ success: true, message: "No missed logouts", count: 0 })
    }

    let notified = 0

    for (const rec of missed) {
      // Mark as missed_logout status
      await db.$executeRawUnsafe(
        `UPDATE attendance SET status = 'missed_logout', updatedAt = ? WHERE id = ?`,
        new Date(), rec.id
      )

      const checkInTime = new Date(rec.checkIn).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })

      // Notify the employee
      try {
        await NotificationHelper.notifyUser(
          rec.companyId,
          rec.userId,
          "Missed Logout",
          `You forgot to check out on ${dateStr}. You checked in at ${checkInTime}. Please contact HR to update your attendance.`,
          "warning",
          "/workers/attendance"
        )
      } catch (e) {
        console.error(`Notify employee ${rec.userId} failed:`, e)
      }

      // Notify admins/HR
      try {
        await NotificationHelper.notifyCompanyUsers(
          rec.companyId,
          "Missed Logout Alert",
          `${rec.firstName} ${rec.lastName} did not check out on ${dateStr} (checked in at ${checkInTime}).`,
          "warning",
          [rec.userId],
          "/hrms/attendance"
        )
      } catch (e) {
        console.error(`Notify admins for missed logout failed:`, e)
      }

      notified++
    }

    return NextResponse.json({ success: true, message: `Processed ${notified} missed logout(s)`, count: notified })
  } catch (error: any) {
    console.error("Missed logout cron error:", error)
    return NextResponse.json({ success: false, error: error?.message || "Failed" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  return GET(request)
}
