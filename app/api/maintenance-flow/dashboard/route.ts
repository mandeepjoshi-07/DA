import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { computeMachineStatus } from "@/lib/maintenance-flow/machine-status"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const companyId = user.companyId
    const now = new Date()
    const in60 = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000)

    const contracts = await prisma.machineContract.findMany({
      where: { companyId },
      include: { _count: { select: { serviceEntries: true } } },
      orderBy: { createdAt: "desc" },
    })

    const statusCounts = { freeActive: 0, freeUpcoming: 0, paidRequired: 0, paidActive: 0, expired: 0, inactive: 0 }
    const alertMachines: any[] = []
    let totalValue = 0
    const upcomingVisits: any[] = []

    for (const c of contracts) {
      const pc = c.paidConfig as any

      // Total value from paid contracts
      if (pc?.cost) totalValue += Number(pc.cost)

      // Upcoming visits in next 60 days
      if (Array.isArray(pc?.scheduledVisits)) {
        for (const v of pc.scheduledVisits) {
          if (v.date && v.status !== "done") {
            const vDate = new Date(v.date)
            if (vDate >= now && vDate <= in60) {
              upcomingVisits.push({
                contractId: c.id,
                machineNo: c.machineNo,
                machineName: c.machineName,
                clientName: c.clientName,
                visitNo: v.visitNo,
                date: v.date,
                assignedName: v.assignedName || null,
              })
            }
          }
        }
      }

      const result = computeMachineStatus({
        installationDate: c.installationDate,
        warrantyEndDate: c.warrantyEndDate,
        freeMonths: c.freeMonths,
        freeServiceCount: c.freeServiceCount,
        alertDays: c.alertDays,
        paidConfig: pc,
        status: c.status,
        serviceEntriesCount: c._count.serviceEntries,
      })

      const key = result.label.replace(/-([a-z])/g, (_: string, l: string) => l.toUpperCase()) as keyof typeof statusCounts
      if (key in statusCounts) statusCounts[key]++

      if (result.isInAlertWindow || result.label === "paid-required" || result.label === "expired") {
        alertMachines.push({ ...c, statusResult: result })
      }
    }

    upcomingVisits.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())

    return NextResponse.json({
      success: true,
      data: {
        totalContracts: contracts.length,
        totalValue,
        upcoming60dCount: upcomingVisits.length,
        upcomingVisits: upcomingVisits.slice(0, 20),
        statusCounts,
        alertMachines: alertMachines.slice(0, 15),
        contracts: contracts.slice(0, 50),
      },
    })
  } catch (error: any) {
    console.error("MF dashboard GET error:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
