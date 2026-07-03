import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { notifyAdminAttendance } from "@/lib/utils/attendance-notify"

function generateId() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request) as any
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json().catch(() => ({}))
    const { latitude, longitude, deviceInfo } = body

    const ipAddress =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") || "unknown"

    const now   = new Date()
    const today = now.toISOString().split("T")[0]

    // Check if already clocked in today
    const existing: any[] = await prisma.$queryRaw`
      SELECT id, checkIn, checkOut FROM attendance
      WHERE userId = ${user.id} AND date = ${today}
      LIMIT 1
    `

    if (existing.length > 0) {
      if (existing[0].checkIn && !existing[0].checkOut) {
        return NextResponse.json({ success: false, error: "Already clocked in. Please clock out first." }, { status: 400 })
      }
      if (existing[0].checkIn && existing[0].checkOut) {
        return NextResponse.json({ success: false, error: "Already completed attendance for today." }, { status: 400 })
      }
    }

    // Determine if outside office (check user's office location)
    let isOutsideOffice = 0
    let approvalStatus  = "auto"

    if (latitude && longitude && user.officeLatitude && user.officeLongitude) {
      const dist = getDistanceMeters(
        parseFloat(latitude), parseFloat(longitude),
        parseFloat(user.officeLatitude), parseFloat(user.officeLongitude)
      )
      const radius = user.officeRadius || 100
      if (dist > radius) {
        isOutsideOffice = 1
        approvalStatus  = "pending" // needs admin approval
      }
    }

    // Admin will assign manual attendance status
    const status = "not_set"

    const id  = generateId()
    const lat = latitude  ? parseFloat(latitude)  : null
    const lng = longitude ? parseFloat(longitude) : null

    await prisma.$executeRawUnsafe(
      `INSERT INTO attendance (id, userId, companyId, date, checkIn, status, ipAddress, deviceInfo, latitude, longitude, isOutsideOffice, approvalStatus, createdAt, updatedAt)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      id, user.id, user.companyId, today, now, status,
      ipAddress, deviceInfo || null, lat, lng,
      isOutsideOffice, approvalStatus, now, now
    )

    const record: any[] = await prisma.$queryRaw`
      SELECT id, userId, date, checkIn, checkOut, status, workHours, ipAddress, latitude, longitude, isOutsideOffice, approvalStatus
      FROM attendance WHERE id = ${id}
    `

    const employeeName = `${user.firstName} ${user.lastName}`.trim()
    await notifyAdminAttendance(user.companyId, employeeName, "clock_in", user.id, user.role)

    return NextResponse.json({
      success: true,
      data: record[0],
      isOutsideOffice: isOutsideOffice === 1,
      message: isOutsideOffice
        ? `Clocked in at ${now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })} (Outside office — pending approval)`
        : `Clocked in at ${now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`,
    })
  } catch (error: any) {
    console.error("Clock-in error:", error?.message)
    return NextResponse.json({ success: false, error: "Failed to clock in" }, { status: 500 })
  }
}

// Haversine formula — distance in meters
function getDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371000
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a = Math.sin(dLat/2) ** 2 + Math.cos(lat1 * Math.PI/180) * Math.cos(lat2 * Math.PI/180) * Math.sin(dLon/2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a))
}
