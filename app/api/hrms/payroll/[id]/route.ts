import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId)
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const payslip = await prisma.payslip.findFirst({
      where: {
        id,
        companyId: user.companyId,
        // Non-admin can only see their own
        ...(!["admin", "hr_admin", "payroll_admin"].includes(user.role) ? { employeeId: user.id } : {}),
      },
      include: {
        employee: {
          select: {
            id: true, firstName: true, lastName: true,
            employeeId: true, designation: true, department: true, email: true,
          },
        },
      },
    })

    if (!payslip)
      return NextResponse.json({ success: false, error: "Payslip not found" }, { status: 404 })

    // Also fetch company info for the payslip header
    const company = await prisma.company.findFirst({
      where: { id: user.companyId },
      select: { name: true, address: true, city: true, state: true, logoUrl: true },
    })

    return NextResponse.json({ success: true, data: { payslip, company } })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error?.message }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId)
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    if (!["admin", "hr_admin", "payroll_admin"].includes(user.role))
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 })

    const { action } = await request.json()
    if (action !== "mark_paid")
      return NextResponse.json({ success: false, error: "Invalid action" }, { status: 400 })

    const payslip = await prisma.payslip.findFirst({
      where: { id, companyId: user.companyId },
    })
    if (!payslip)
      return NextResponse.json({ success: false, error: "Payslip not found" }, { status: 404 })
    if (payslip.status === "paid")
      return NextResponse.json({ success: false, error: "Already marked as paid" }, { status: 400 })

    await prisma.payslip.update({
      where: { id },
      data: { status: "paid" },
    })

    return NextResponse.json({ success: true, message: "Payslip marked as paid" })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error?.message }, { status: 500 })
  }
}
