import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { notifyAdminAttendance } from "@/lib/utils/attendance-notify"

const db = prisma as any

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId)
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { action } = await request.json() // "start" | "end"
    if (!["start", "end"].includes(action))
      return NextResponse.json({ success: false, error: "action must be start or end" }, { status: 400 })

    const todayStr = new Date().toISOString().split("T")[0]
    const existing: any[] = await db.$queryRawUnsafe(
      `SELECT * FROM attendance WHERE userId = ? AND DATE(date) = ? LIMIT 1`,
      user.id, todayStr
    )
    const record = existing[0]

    if (!record?.checkIn)
      return NextResponse.json({ success: false, error: "Please clock in first" }, { status: 400 })
    if (record.checkOut)
      return NextResponse.json({ success: false, error: "Already clocked out" }, { status: 400 })

    const now = new Date()

    if (action === "start") {
      if (record.breakStart && !record.breakEnd)
        return NextResponse.json({ success: false, error: "Already on break" }, { status: 400 })

      await db.$executeRawUnsafe(
        `UPDATE attendance SET breakStart=?, breakEnd=NULL, updatedAt=? WHERE id=?`,
        now, now, record.id
      )
      const empName = `${user.firstName} ${user.lastName}`.trim()
      await notifyAdminAttendance(user.companyId!, empName, "break_start", user.id, user.role)
      return NextResponse.json({ success: true, message: "Break started" })
    }

    // end break
    if (!record.breakStart)
      return NextResponse.json({ success: false, error: "No break started" }, { status: 400 })
    if (record.breakEnd)
      return NextResponse.json({ success: false, error: "Break already ended" }, { status: 400 })

    const breakMins = Math.floor((now.getTime() - new Date(record.breakStart).getTime()) / 60000)
    const totalBreak = (record.totalBreakMinutes || 0) + breakMins

    await db.$executeRawUnsafe(
      `UPDATE attendance SET breakEnd=?, totalBreakMinutes=?, updatedAt=? WHERE id=?`,
      now, totalBreak, now, record.id
    )
    const empName = `${user.firstName} ${user.lastName}`.trim()
    await notifyAdminAttendance(user.companyId!, empName, "break_end", user.id, user.role)
    return NextResponse.json({ success: true, message: `Break ended — ${breakMins}m`, breakMins })
  } catch (error: any) {
    console.error("Break error:", error?.message)
    return NextResponse.json({ success: false, error: error?.message || "Failed" }, { status: 500 })
  }
}
