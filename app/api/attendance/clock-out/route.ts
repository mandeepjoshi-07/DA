import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { notifyAdminAttendance } from "@/lib/utils/attendance-notify"

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const now   = new Date()
    const today = now.toISOString().split("T")[0]

    // Find today's record
    const existing: any[] = await prisma.$queryRaw`
      SELECT id, checkIn, checkOut FROM attendance
      WHERE userId = ${user.id} AND date = ${today}
      LIMIT 1
    `

    if (existing.length === 0 || !existing[0].checkIn) {
      return NextResponse.json(
        { success: false, error: "No clock-in found for today. Please clock in first." },
        { status: 400 }
      )
    }

    if (existing[0].checkOut) {
      return NextResponse.json(
        { success: false, error: "Already clocked out for today." },
        { status: 400 }
      )
    }

    // Calculate work hours
    const checkInTime  = new Date(existing[0].checkIn)
    const diffMs       = now.getTime() - checkInTime.getTime()
    const breakMs      = (existing[0].totalBreakMinutes || 0) * 60000
    const netMs        = diffMs - breakMs
    const workHours    = Math.round((netMs / (1000 * 60 * 60)) * 100) / 100
    const totalMinutes = Math.floor(netMs / 60000)
    
    // We preserve the existing status (e.g. 'not_set' or whatever the admin assigned)
    const status = existing[0].status || "not_set"

    await prisma.$executeRaw`
      UPDATE attendance
      SET checkOut = ${now}, workHours = ${workHours}, status = ${status}, updatedAt = ${now}
      WHERE id = ${existing[0].id}
    `

    const record: any[] = await prisma.$queryRaw`
      SELECT id, userId, date, checkIn, checkOut, status, workHours
      FROM attendance WHERE id = ${existing[0].id}
    `

    const employeeName = `${user.firstName} ${user.lastName}`.trim()
    await notifyAdminAttendance(user.companyId, employeeName, "clock_out", user.id, user.role)

    return NextResponse.json({
      success: true,
      data: record[0],
      message: `Clocked out at ${now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}. Work hours: ${workHours}h`,
    })
  } catch (error) {
    console.error("Clock-out error:", error)
    return NextResponse.json({ success: false, error: "Failed to clock out" }, { status: 500 })
  }
}
