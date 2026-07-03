import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { getMaintenanceDerivedStatus } from "@/lib/utils/maintenance-status"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const worker = await getAuthenticatedWorker(request)
    if (!worker) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { id } = await params

    const record = await prisma.maintenanceRecord.findFirst({
      where: { id, companyId: worker.companyId!, assignedTo: worker.id },
      include: {
        project: {
          select: {
            id: true,
            name: true,
            clientName: true,
            locationAddress: true,
            locationCity: true,
            locationState: true,
            locationZip: true,
            latitude: true,
            longitude: true,
            locationRadius: true,
          },
        },
        maintenanceTemplate: { select: { id: true, name: true, serviceType: true, servicePrice: true } },
        assignedUser: { select: { id: true, firstName: true, lastName: true } },
      },
    })

    if (!record) return NextResponse.json({ success: false, error: "Record not found" }, { status: 404 })

    const derived = getMaintenanceDerivedStatus(record)
    const serviceLocation = record.project
      ? {
          source: "project",
          address: [
            record.project.locationAddress,
            record.project.locationCity,
            record.project.locationState,
            record.project.locationZip,
          ].filter(Boolean).join(", "),
          latitude: record.project.latitude ? Number(record.project.latitude) : null,
          longitude: record.project.longitude ? Number(record.project.longitude) : null,
          radius: record.project.locationRadius || 100,
        }
      : record.equipmentLocation
      ? {
          source: "equipment",
          address: record.equipmentLocation,
          latitude: null,
          longitude: null,
          radius: 0,
        }
      : null

    return NextResponse.json({ success: true, data: { ...record, ...derived, serviceLocation } })
  } catch (error) {
    console.error("Worker maintenance detail error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
