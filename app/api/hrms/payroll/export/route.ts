import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId)
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    if (!["admin", "hr_admin", "payroll_admin"].includes(user.role))
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 })

    const { searchParams } = new URL(request.url)
    const month = parseInt(searchParams.get("month") || String(new Date().getMonth() + 1))
    const year  = parseInt(searchParams.get("year")  || String(new Date().getFullYear()))
    const periodId = `${year}-${String(month).padStart(2, "0")}`

    const payslips = await prisma.payslip.findMany({
      where: { companyId: user.companyId, payrollPeriodId: periodId },
      include: {
        employee: {
          select: {
            employeeId: true, firstName: true, lastName: true,
            designation: true, department: true, email: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    })

    if (payslips.length === 0)
      return NextResponse.json({ success: false, error: "No payslips found for this period" }, { status: 404 })

    // Build CSV
    const headers = [
      "Employee ID", "Name", "Email", "Designation", "Department",
      "Basic", "HRA", "Conveyance", "Medical", "Bonus",
      "Gross Salary", "PF", "ESI", "TDS", "LWP Deduction",
      "Total Deductions", "Net Salary",
      "Working Days", "Present Days", "Leave Days", "Status",
    ]

    const rows = payslips.map(p => {
      const allowances = p.allowances ? JSON.parse(p.allowances as string) : {}
      const deductions = p.deductions ? JSON.parse(p.deductions as string) : {}
      const totalDed = Number(p.grossSalary) - Number(p.netSalary)
      return [
        p.employee?.employeeId || "",
        `${p.employee?.firstName || ""} ${p.employee?.lastName || ""}`.trim(),
        p.employee?.email || "",
        p.employee?.designation || "",
        p.employee?.department || "",
        Number(p.basicSalary),
        allowances.hra || 0,
        allowances.conveyance || 0,
        allowances.medical || 0,
        allowances.bonus || 0,
        Number(p.grossSalary),
        deductions.pf || 0,
        deductions.esi || 0,
        deductions.tds || 0,
        deductions.lwp || 0,
        totalDed.toFixed(2),
        Number(p.netSalary),
        p.workingDays,
        p.presentDays,
        p.leaveDays,
        p.status,
      ]
    })

    const csv = [headers, ...rows]
      .map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n")

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="payroll-${periodId}.csv"`,
      },
    })
  } catch (error: any) {
    console.error("Payroll export error:", error)
    return NextResponse.json({ success: false, error: "Failed to export" }, { status: 500 })
  }
}
