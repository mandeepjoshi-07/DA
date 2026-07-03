import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const month = parseInt(searchParams.get("month") || String(new Date().getMonth() + 1))
    const year = parseInt(searchParams.get("year") || String(new Date().getFullYear()))

    // payrollPeriodId format: "2026-02"
    const periodId = `${year}-${String(month).padStart(2, "0")}`

    const where: any = {
      companyId: user.companyId,
      payrollPeriodId: periodId,
    }

    // Employees can only see their own payslip
    if (!["admin", "hr_admin", "payroll_admin"].includes(user.role)) {
      where.employeeId = user.id
    }

    const payslips = await prisma.payslip.findMany({
      where,
      include: {
        employee: {
          select: {
            id: true,
            employeeId: true,
            firstName: true,
            lastName: true,
            designation: true,
            department: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({ success: true, data: payslips })
  } catch (error) {
    console.error("Payroll GET error:", error)
    return NextResponse.json({ success: false, error: "Failed to fetch payroll" }, { status: 500 })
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
    const { month, year } = body

    if (!month || !year) {
      return NextResponse.json({ success: false, error: "month and year are required" }, { status: 400 })
    }

    const periodId = `${year}-${String(month).padStart(2, "00")}`

    // Check if any payslip for this period is already paid (lock)
    const paidExists = await prisma.payslip.findFirst({
      where: { companyId: user.companyId, payrollPeriodId: periodId, status: "paid" },
    })
    if (paidExists) {
      return NextResponse.json({
        success: false,
        error: `Payroll for this period is locked — one or more payslips are already marked as paid.`,
      }, { status: 400 })
    }

    // Working days in the month
    const daysInMonth = new Date(year, month, 0).getDate()
    const monthStart = `${year}-${String(month).padStart(2, "0")}-01`
    const monthEnd   = `${year}-${String(month).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}`

    // Get all active employees with salary structures
    const employees = await prisma.user.findMany({
      where: {
        companyId: user.companyId,
        isActive: true,
        role: { not: "super_admin" },
        salaryStructures: { some: { isActive: true } },
      },
      include: {
        salaryStructures: {
          where: { isActive: true },
          orderBy: { effectiveFrom: "desc" },
          take: 1,
        },
      },
    })

    if (employees.length === 0) {
      return NextResponse.json({
        success: false,
        error: "No employees with active salary structures found",
      }, { status: 400 })
    }

    const db = prisma as any
    const payslipsCreated: any[] = []
    const payslipsSkipped: string[] = []

    for (const emp of employees) {
      const salary = emp.salaryStructures[0]
      if (!salary) continue

      // Check if payslip already exists for this period
      const existing = await prisma.payslip.findFirst({
        where: { employeeId: emp.id, payrollPeriodId: periodId },
      })
      if (existing) {
        payslipsSkipped.push(`${emp.firstName} ${emp.lastName}`)
        continue
      }

      // Feature 3: Attendance-linked present days from attendance table
      const attRows: any[] = await db.$queryRawUnsafe(`
        SELECT COUNT(*) as cnt FROM attendance
        WHERE userId = ? AND date BETWEEN ? AND ?
          AND status IN ('present','late','half_day')
      `, emp.id, monthStart, monthEnd)
      const presentDays = Number(attRows[0]?.cnt || 0) || 26 // fallback to 26 if no records

      // Feature 4: Leave deduction — count unpaid (LWP) approved leaves
      const leaveRows: any[] = await db.$queryRawUnsafe(`
        SELECT COALESCE(SUM(la.totalDays), 0) as lwpDays
        FROM leave_applications la
        JOIN leave_types lt ON lt.id = la.leaveTypeId
        WHERE (la.userId = ? OR la.employeeId = ?)
          AND la.status = 'approved'
          AND la.startDate >= ? AND la.endDate <= ?
          AND (lt.code = 'LWP' OR lt.name LIKE '%Unpaid%' OR lt.name LIKE '%Without Pay%')
      `, emp.id, emp.id, monthStart + 'T00:00:00.000Z', monthEnd + 'T23:59:59.999Z')
      const lwpDays = Number(leaveRows[0]?.lwpDays || 0)

      // Per-day salary for deduction
      const grossSalary    = salary.basic + salary.hra + salary.conveyance + salary.medical + salary.bonus
      const perDaySalary   = grossSalary / daysInMonth
      const lwpDeduction   = Math.round(perDaySalary * lwpDays * 100) / 100
      const totalDeductions = salary.pfDeduction + salary.esiDeduction + salary.tdsDeduction + lwpDeduction
      const netSalary      = Math.max(0, grossSalary - totalDeductions)

      const payslip = await prisma.payslip.create({
        data: {
          employeeId: emp.id,
          payrollPeriodId: periodId,
          basicSalary: salary.basic,
          allowances: JSON.stringify({
            hra: salary.hra, conveyance: salary.conveyance,
            medical: salary.medical, bonus: salary.bonus,
          }),
          deductions: JSON.stringify({
            pf: salary.pfDeduction, esi: salary.esiDeduction,
            tds: salary.tdsDeduction, lwp: lwpDeduction,
          }),
          grossSalary,
          netSalary,
          workingDays: daysInMonth,
          presentDays,
          leaveDays: lwpDays,
          overtimeHours: 0,
          companyId: user.companyId,
          status: "processed",
          generatedAt: new Date(),
        },
      })
      payslipsCreated.push(payslip)
    }

    const skippedMsg = payslipsSkipped.length > 0
      ? ` (${payslipsSkipped.length} already existed)`
      : ""

    return NextResponse.json({
      success: true,
      data: { processed: payslipsCreated.length, skipped: payslipsSkipped.length },
      message: `Payroll processed for ${payslipsCreated.length} employee(s)${skippedMsg}`,
    })
  } catch (error) {
    console.error("Payroll POST error:", error)
    return NextResponse.json({ success: false, error: "Failed to process payroll" }, { status: 500 })
  }
}
