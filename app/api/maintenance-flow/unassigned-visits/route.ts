import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const search = (searchParams.get("search") || "").toLowerCase().trim()

    const contracts = await prisma.machineContract.findMany({
      where: { companyId: user.companyId, status: { in: ["active", "paid-active"] } },
      select: {
        id: true,
        machineNo: true,
        machineName: true,
        clientName: true,
        installationDate: true,
        warrantyEndDate: true,
        paidConfig: true,
      },
      orderBy: { clientName: "asc" },
    })

    const services: any[] = []

    for (const c of contracts) {
      const pc = c.paidConfig as any
      if (!Array.isArray(pc?.scheduledVisits)) continue

      const allVisits: any[] = pc.scheduledVisits
      const totalVisits = allVisits.length
      if (totalVisits === 0) continue

      const unassigned = allVisits
        .filter((v: any) => v.status !== "done" && !v.assignedTo)
        .map((v: any) => ({ visitNo: v.visitNo, date: v.date || null }))

      if (unassigned.length === 0) continue

      // Service period: first unassigned visit to last visit in contract
      const firstVisitNo = allVisits[0]?.visitNo ?? 1
      const lastVisitNo  = allVisits[allVisits.length - 1]?.visitNo ?? totalVisits

      services.push({
        contractId:       c.id,
        machineNo:        c.machineNo,
        machineName:      c.machineName,
        clientName:       c.clientName,
        installationDate: c.installationDate ? c.installationDate.toISOString() : null,
        endDate:          c.warrantyEndDate   ? c.warrantyEndDate.toISOString()  : null,
        firstVisitNo,
        lastVisitNo,
        totalVisits,
        unassigned,
      })
    }

    const filtered = search
      ? services.filter(s =>
          s.clientName?.toLowerCase().includes(search) ||
          s.machineNo?.toLowerCase().includes(search) ||
          s.machineName?.toLowerCase().includes(search)
        )
      : services

    return NextResponse.json({ success: true, data: filtered, total: filtered.length })
  } catch (error: any) {
    console.error("Unassigned visits GET error:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
