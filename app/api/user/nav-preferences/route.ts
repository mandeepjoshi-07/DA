import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

const db = prisma as any

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const rows: any[] = await db.$queryRawUnsafe(
      `SELECT hiddenNavItems FROM users WHERE id = ? LIMIT 1`, user.id
    )
    const raw = rows[0]?.hiddenNavItems
    // Default: hide HRMS for users who have never saved a preference
    const hidden: string[] = Array.isArray(raw) ? raw : (raw ? JSON.parse(raw) : ["hrms"])

    return NextResponse.json({ success: true, data: hidden })
  } catch (error) {
    console.error("nav-preferences GET error:", error)
    return NextResponse.json({ success: false, error: "Failed" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { hiddenNavItems } = await request.json()
    const value = JSON.stringify(Array.isArray(hiddenNavItems) ? hiddenNavItems : [])

    await db.$executeRawUnsafe(
      `UPDATE users SET hiddenNavItems = ? WHERE id = ?`, value, user.id
    )

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("nav-preferences POST error:", error)
    return NextResponse.json({ success: false, error: "Failed" }, { status: 500 })
  }
}
