import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"

const db = prisma as any

// Haversine formula — returns distance in meters between two GPS coordinates
function haversineDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000 // Earth radius in meters
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLng = (lng2 - lng1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req)
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { searchParams } = new URL(req.url)
    const from   = searchParams.get("from") || ""
    const to     = searchParams.get("to")   || ""
    const month  = parseInt(searchParams.get("month") || String(new Date().getMonth() + 1))
    const year   = parseInt(searchParams.get("year")  || String(new Date().getFullYear()))
    const userId = searchParams.get("userId") || searchParams.get("employeeId")

    const isAdmin = ["admin", "super_admin", "hr_admin", "manager"].includes(user.role)
    const filterUserId = !isAdmin ? user.id : (userId || null)

    // Use from/to if provided, else fall back to month/year
    const fromStr = from || `${year}-${String(month).padStart(2, "0")}-01`
    const toDate  = to   ? new Date(to) : new Date(year, month, 0)
    const toStr   = to   || `${year}-${String(month).padStart(2, "0")}-${String(toDate.getDate()).padStart(2, "0")}`

    let records: any[]
    if (filterUserId) {
      records = await db.$queryRawUnsafe(`
        SELECT a.*, u.firstName, u.lastName, u.employeeId, u.designation
        FROM attendance a
        LEFT JOIN users u ON u.id = a.userId
        WHERE a.companyId = ? AND a.userId = ? AND DATE(a.date) >= ? AND DATE(a.date) <= ?
        ORDER BY a.date DESC
      `, user.companyId, filterUserId, fromStr, toStr)
    } else {
      records = await db.$queryRawUnsafe(`
        SELECT a.*, u.firstName, u.lastName, u.employeeId, u.designation
        FROM attendance a
        LEFT JOIN users u ON u.id = a.userId
        WHERE a.companyId = ? AND DATE(a.date) >= ? AND DATE(a.date) <= ?
        ORDER BY a.date DESC
      `, user.companyId, fromStr, toStr)
    }

    const data = records.map((r: any) => ({
      id: r.id,
      userId: r.userId,
      date: r.date,
      checkIn: r.checkIn,
      checkOut: r.checkOut,
      totalMinutes: r.totalMinutes || null,
      workHours: r.workHours || null,
      status: r.status,
      ipAddress: r.ipAddress || null,
      deviceInfo: r.deviceInfo || null,
      latitude: r.latitude || null,
      longitude: r.longitude || null,
      notes: r.notes || r.remarks || null,
      createdAt: r.createdAt,
      user: {
        id: r.userId,
        firstName: r.firstName || "",
        lastName: r.lastName || "",
        employeeId: r.employeeId || null,
        designation: r.designation || null,
      },
    }))

    return NextResponse.json({ success: true, data })
  } catch (error: any) {
    console.error("Attendance GET error:", error?.message)
    return NextResponse.json({ success: false, error: error?.message || "Failed" }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req)
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const body = await req.json()
    const { action, latitude, longitude, deviceInfo, notes } = body

    if (!["checkin", "checkout"].includes(action))
      return NextResponse.json({ success: false, error: "Invalid action" }, { status: 400 })

    const ipAddress =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") || "unknown"

    const todayStr = new Date().toISOString().split("T")[0]

    const existing: any[] = await db.$queryRawUnsafe(
      `SELECT * FROM attendance WHERE userId = ? AND DATE(date) = ? LIMIT 1`,
      user.id, todayStr
    )
    const record = existing[0] || null

    if (action === "checkin") {
      if (record?.checkIn)
        return NextResponse.json({ success: false, error: "Already checked in today" }, { status: 400 })

      const now = new Date()
      const id  = `att_${Date.now()}`
      const lat = latitude  ? parseFloat(latitude)  : null
      const lng = longitude ? parseFloat(longitude) : null

      // GPS radius validation — compare with employee's office location
      let status = "present"
      let isOutsideOffice = 0
      let approvalStatus: string | null = null

      if (lat !== null && lng !== null) {
        const empRows: any[] = await db.$queryRawUnsafe(
          `SELECT officeLatitude, officeLongitude, officeRadius, shiftStart FROM users WHERE id = ? LIMIT 1`,
          user.id
        )
        const emp = empRows[0]
        if (emp?.officeLatitude && emp?.officeLongitude) {
          const oLat = parseFloat(emp.officeLatitude)
          const oLng = parseFloat(emp.officeLongitude)
          const radius = emp.officeRadius || 100
          const distanceM = haversineDistance(lat, lng, oLat, oLng)
          if (distanceM > radius) {
            status = "pending_approval"
            isOutsideOffice = 1
            approvalStatus = "pending"
          }
        }
        // Check if late based on shift
        if (status === "present") {
          const empRows2: any[] = await db.$queryRawUnsafe(
            `SELECT shiftStart FROM users WHERE id = ? LIMIT 1`, user.id
          )
          const shiftStart = empRows2[0]?.shiftStart || "09:30"
          const [sh, sm] = shiftStart.split(":").map(Number)
          const nowH = now.getHours(), nowM = now.getMinutes()
          if (nowH > sh || (nowH === sh && nowM > sm)) status = "late"
        }
      }

      if (record) {
        await db.$executeRawUnsafe(
          `UPDATE attendance SET checkIn=?, ipAddress=?, deviceInfo=?, latitude=?, longitude=?, notes=?, status=?, isOutsideOffice=?, approvalStatus=?, updatedAt=? WHERE id=?`,
          now, ipAddress, deviceInfo || null, lat, lng, notes || null, status, isOutsideOffice, approvalStatus, now, record.id
        )
      } else {
        await db.$executeRawUnsafe(
          `INSERT INTO attendance (id, userId, companyId, date, checkIn, ipAddress, deviceInfo, latitude, longitude, notes, status, isOutsideOffice, approvalStatus, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          id, user.id, user.companyId, todayStr, now, ipAddress, deviceInfo || null, lat, lng, notes || null, status, isOutsideOffice, approvalStatus, now, now
        )
      }

      if (isOutsideOffice) {
        try {
          const { NotificationHelper } = await import("@/lib/utils/notification-helper")
          await NotificationHelper.notifyCompanyUsers(
            user.companyId!,
            "Outside-Office Attendance",
            `${user.firstName} ${user.lastName} checked in from outside office and requires approval`,
            "warning",
            [user.id],
            `/hrms/attendance`
          )
        } catch {}
      }

      return NextResponse.json({
        success: true,
        message: isOutsideOffice
          ? "Checked in — outside office, pending admin approval"
          : "Checked in successfully",
        isOutsideOffice: !!isOutsideOffice,
      })
    }

    // checkout
    if (!record?.checkIn)
      return NextResponse.json({ success: false, error: "No check-in found for today" }, { status: 400 })
    if (record.checkOut)
      return NextResponse.json({ success: false, error: "Already checked out today" }, { status: 400 })

    const checkOutTime = new Date()
    const totalMinutes = Math.floor((checkOutTime.getTime() - new Date(record.checkIn).getTime()) / 60000)
    const workHours    = (totalMinutes / 60).toFixed(2)

    await db.$executeRawUnsafe(
      `UPDATE attendance SET checkOut=?, totalMinutes=?, workHours=?, updatedAt=? WHERE id=?`,
      checkOutTime, totalMinutes, workHours, checkOutTime, record.id
    )

    return NextResponse.json({ success: true, message: "Checked out successfully" })
  } catch (error: any) {
    console.error("Attendance POST error:", error?.message)
    return NextResponse.json({ success: false, error: error?.message || "Failed" }, { status: 500 })
  }
}
