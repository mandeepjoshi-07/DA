import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

const db = prisma as any

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const isAdmin = ["admin", "hr_admin", "payroll_admin", "super_admin"].includes(user.role)
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get("userId")

    // Non-admins can only see their own salary
    const targetUserId = isAdmin ? userId : user.id

    let rows: any[]
    if (targetUserId) {
      rows = await db.$queryRawUnsafe(`
        SELECT ss.*, u.id as uid, u.employeeId, u.firstName, u.lastName, u.designation
        FROM salary_structures ss
        LEFT JOIN users u ON u.id = ss.userId
        WHERE ss.companyId = ? AND ss.userId = ?
        ORDER BY ss.effectiveFrom DESC
      `, user.companyId, targetUserId)
    } else {
      rows = await db.$queryRawUnsafe(`
        SELECT ss.*, u.id as uid, u.employeeId, u.firstName, u.lastName, u.designation
        FROM salary_structures ss
        LEFT JOIN users u ON u.id = ss.userId
        WHERE ss.companyId = ?
        ORDER BY ss.effectiveFrom DESC
      `, user.companyId)
    }

    const structures = rows.map((r: any) => ({
      id:           r.id,
      userId:       r.userId,
      companyId:    r.companyId,
      basic:        Number(r.basic),
      hra:          Number(r.hra),
      conveyance:   Number(r.conveyance),
      medical:      Number(r.medical),
      bonus:        Number(r.bonus),
      pfDeduction:  Number(r.pfDeduction),
      esiDeduction: Number(r.esiDeduction),
      tdsDeduction: Number(r.tdsDeduction),
      effectiveFrom: r.effectiveFrom,
      isActive:     r.isActive === 1 || r.isActive === true,
      createdAt:    r.createdAt,
      updatedAt:    r.updatedAt,
      user: r.uid ? {
        id:          r.uid,
        employeeId:  r.employeeId || null,
        firstName:   r.firstName  || "",
        lastName:    r.lastName   || "",
        designation: r.designation || null,
      } : null,
    }))

    return NextResponse.json({ success: true, data: structures })
  } catch (error) {
    console.error("SalaryStructures GET error:", error)
    return NextResponse.json({ success: false, error: "Failed to fetch salary structures" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }
    if (!["admin", "hr_admin", "payroll_admin"].includes(user.role)) {
      return NextResponse.json({ success: false, error: "Insufficient permissions" }, { status: 403 })
    }

    const body = await request.json()
    const {
      userId, basic = 0, hra = 0, conveyance = 0, medical = 0, bonus = 0,
      pfDeduction = 0, esiDeduction = 0, tdsDeduction = 0, effectiveFrom,
    } = body

    if (!userId || !effectiveFrom) {
      return NextResponse.json({ success: false, error: "userId and effectiveFrom are required" }, { status: 400 })
    }

    // Deactivate previous active structure for this employee
    await prisma.salaryStructure.updateMany({
      where: { userId, companyId: user.companyId, isActive: true },
      data: { isActive: false },
    })

    const structure = await prisma.salaryStructure.create({
      data: {
        userId,
        companyId: user.companyId,
        basic, hra, conveyance, medical, bonus,
        pfDeduction, esiDeduction, tdsDeduction,
        effectiveFrom: new Date(effectiveFrom),
        isActive: true,
      },
    })

    return NextResponse.json({ success: true, data: structure, message: "Salary structure saved successfully" }, { status: 201 })
  } catch (error) {
    console.error("SalaryStructures POST error:", error)
    return NextResponse.json({ success: false, error: "Failed to save salary structure" }, { status: 500 })
  }
}
