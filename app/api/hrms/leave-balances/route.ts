import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

const db = prisma as any

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId)
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const userId = searchParams.get("userId") || user.id
    const year   = parseInt(searchParams.get("year") || String(new Date().getFullYear()))

    const rows: any[] = await db.$queryRawUnsafe(`
      SELECT lb.*, lt.name as leaveTypeName, lt.code as leaveTypeCode, lt.maxDays, lt.carryForward
      FROM leave_balances lb
      JOIN leave_types lt ON lt.id = lb.leaveTypeId
      WHERE lb.userId = ? AND lb.year = ?
    `, userId, year)

    return NextResponse.json({ success: true, data: rows })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error?.message }, { status: 500 })
  }
}

// Admin: manually adjust balance
export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId)
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    if (!["admin", "hr_admin"].includes(user.role))
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 })

    const { userId, leaveTypeId, year, totalDays } = await request.json()
    if (!userId || !leaveTypeId || !year || totalDays === undefined)
      return NextResponse.json({ success: false, error: "userId, leaveTypeId, year, totalDays required" }, { status: 400 })

    const existing: any[] = await db.$queryRawUnsafe(
      `SELECT id, usedDays FROM leave_balances WHERE userId=? AND leaveTypeId=? AND year=? LIMIT 1`,
      userId, leaveTypeId, year
    )

    if (existing.length) {
      const remaining = Math.max(0, totalDays - existing[0].usedDays)
      await db.$executeRawUnsafe(
        `UPDATE leave_balances SET totalDays=?, remainingDays=? WHERE id=?`,
        totalDays, remaining, existing[0].id
      )
    } else {
      const id = `lb_${Date.now()}_${Math.random().toString(36).slice(2)}`
      await db.$executeRawUnsafe(
        `INSERT INTO leave_balances (id, userId, leaveTypeId, year, totalDays, usedDays, remainingDays, companyId) VALUES (?,?,?,?,?,0,?,?)`,
        id, userId, leaveTypeId, year, totalDays, totalDays, user.companyId
      )
    }

    return NextResponse.json({ success: true, message: "Leave balance updated" })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error?.message }, { status: 500 })
  }
}
