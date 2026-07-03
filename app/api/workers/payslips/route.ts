import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedWorker(request)
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const payslips = await prisma.payslip.findMany({
      where: { employeeId: user.id, companyId: user.companyId ?? undefined },
      orderBy: { payrollPeriodId: "desc" },
      take: 24, // last 2 years
    })

    const company = await prisma.company.findFirst({
      where: { id: user.companyId ?? undefined },
      select: { name: true, address: true, city: true, state: true, logoUrl: true },
    })

    return NextResponse.json({ success: true, data: { payslips, company } })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error?.message }, { status: 500 })
  }
}
