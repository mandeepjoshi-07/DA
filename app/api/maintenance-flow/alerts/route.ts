import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { computeMachineStatus } from "@/lib/maintenance-flow/machine-status"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const contracts = await prisma.machineContract.findMany({
      where: { companyId: user.companyId, status: { not: "inactive" } },
      include: { _count: { select: { serviceEntries: true } } },
    })

    const alerts = contracts
      .map((c) => {
        const result = computeMachineStatus({
          installationDate: c.installationDate,
          warrantyEndDate: c.warrantyEndDate,
          freeMonths: c.freeMonths,
          freeServiceCount: c.freeServiceCount,
          alertDays: c.alertDays,
          paidConfig: c.paidConfig as any,
          status: c.status,
          serviceEntriesCount: c._count.serviceEntries,
        })
        return { ...c, statusResult: result }
      })
      .filter((c) => c.statusResult.isInAlertWindow || c.statusResult.label === "paid-required" || c.statusResult.label === "expired")
      .sort((a, b) => a.statusResult.daysUntilFreeExpiry - b.statusResult.daysUntilFreeExpiry)

    return NextResponse.json({ success: true, data: alerts, total: alerts.length })
  } catch (error: any) {
    console.error("MF alerts GET error:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
