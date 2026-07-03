import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { z } from "zod"

const schema = z.object({
  quarter: z.enum(["q1", "q2", "q3", "q4"]),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const worker = await getAuthenticatedWorker(request)
    if (!worker) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { id } = await params
    const body = await request.json()
    const { quarter } = schema.parse(body)

    const amc = await prisma.amc.findFirst({
      where: { id, companyId: worker.companyId! },
      include: {
        client: { select: { name: true } },
        project: { select: { id: true, name: true, locationAddress: true, locationCity: true, locationState: true, locationZip: true, latitude: true, longitude: true, locationRadius: true } },
      },
    })

    if (!amc) return NextResponse.json({ success: false, error: "AMC not found" }, { status: 404 })

    const assignedField = `${quarter}AssignedTo` as keyof typeof amc
    const assignedTo: string = (amc as any)[assignedField] ?? ""
    const assignedIds = assignedTo.split(",").map((s: string) => s.trim()).filter(Boolean)
    if (!assignedIds.includes(worker.id)) {
      return NextResponse.json({ success: false, error: "You are not assigned to this quarter" }, { status: 403 })
    }

    const qStatus = (amc as any)[`${quarter}Status`]
    if (qStatus === "done") {
      return NextResponse.json({ success: false, error: "This quarter is already completed" }, { status: 400 })
    }

    // Find existing maintenance record for this AMC quarter (not cancelled)
    const existing = await prisma.maintenanceRecord.findFirst({
      where: {
        amcId: amc.id,
        amcQuarter: quarter,
        companyId: worker.companyId!,
        status: { notIn: ["cancelled"] },
      },
    })

    if (existing) {
      return NextResponse.json({ success: true, data: { maintenanceRecordId: existing.id, created: false } })
    }

    // Create new maintenance record linked to this AMC quarter
    const clientName = amc.client?.name ?? amc.contractNo
    const servicingDate: string | null = (amc as any)[`${quarter}ServicingDate`] ?? null
    const qLabel = quarter.toUpperCase()

    // Always use AMC's own siteAddress as the equipment location (source of truth)
    const serviceLocation = (amc as any).siteAddress
      || (amc.project
        ? [amc.project.locationAddress, amc.project.locationCity, amc.project.locationState, amc.project.locationZip].filter(Boolean).join(", ")
        : null)

    const record = await prisma.maintenanceRecord.create({
      data: {
        title: `${clientName} — AMC ${qLabel} Service`,
        equipmentName: `AMC Service — ${clientName}`,
        equipmentLocation: serviceLocation,
        type: "preventive",
        status: "scheduled",
        priority: "medium",
        scheduledDate: servicingDate ? new Date(servicingDate) : null,
        companyId: worker.companyId!,
        assignedTo: worker.id,
        createdBy: worker.id,
        amcId: amc.id,
        amcQuarter: quarter,
        ...(amc.project ? { projectId: amc.project.id } : {}),
      },
    })

    return NextResponse.json({ success: true, data: { maintenanceRecordId: record.id, created: true } })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.issues[0].message }, { status: 400 })
    }
    console.error("AMC start-quarter error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
