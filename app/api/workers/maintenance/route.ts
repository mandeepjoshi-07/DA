import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { getMaintenanceDerivedStatus, sortMaintenanceByUrgency } from "@/lib/utils/maintenance-status"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedWorker(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 })
    }
    if (!user.companyId) {
      return NextResponse.json({ success: false, error: "User not associated with a company" }, { status: 400 })
    }

    const { searchParams } = new URL(request.url)
    const status = searchParams.get("status") || "all"

    const where: any = {
      companyId: user.companyId,
      assignedTo: { contains: user.id },
    }
    if (status !== "all") where.status = status

    const records = await prisma.maintenanceRecord.findMany({
      where,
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
        inventoryItem: { select: { id: true, name: true, category: true } },
        maintenanceTemplate: { select: { id: true, name: true, serviceType: true } },
      },
      orderBy: [{ status: "asc" }, { scheduledDate: "asc" }],
    })

    const now = new Date()
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())

    const data = sortMaintenanceByUrgency(records).map(r => {
      const derived = getMaintenanceDerivedStatus(r, now)
      return {
        id: r.id,
        title: r.title,
        equipmentName: r.equipmentName,
        equipmentLocation: r.equipmentLocation,
        status: r.status,
        derivedStatus: derived.derivedStatus,
        priority: r.priority,
        type: r.type,
        scheduledDate: r.scheduledDate?.toISOString() || null,
        completedDate: r.completedDate?.toISOString() || null,
        estimatedDuration: r.estimatedDuration,
        notes: r.notes,
        project: r.project,
        inventoryItem: r.inventoryItem,
        maintenanceTemplate: r.maintenanceTemplate,
        isOverdue: derived.isOverdue,
        daysOverdue: derived.daysOverdue,
        isActive: r.status === "in_progress" && (r as any).checkInTime !== null,
        isCompleted: r.status === "completed",
        isCheckedOut: r.status === "checked_out",
        isDone: r.status === "done",
        checkInTime: (r as any).checkInTime ? new Date((r as any).checkInTime).toISOString() : null,
        serviceLocation: r.project ? {
          source: "project",
          address: [
            r.project.locationAddress,
            r.project.locationCity,
            r.project.locationState,
            r.project.locationZip,
          ].filter(Boolean).join(", "),
          latitude: r.project.latitude ? Number(r.project.latitude) : null,
          longitude: r.project.longitude ? Number(r.project.longitude) : null,
          radius: r.project.locationRadius || 100,
        } : null,
      }
    })

    const stats = {
      total: records.length,
      pending: records.filter(r => r.status === "scheduled" || r.status === "pending").length,
      inProgress: records.filter(r => r.status === "in_progress").length,
      completed: records.filter(r => r.status === "completed").length,
      overdue: records.filter(r => getMaintenanceDerivedStatus(r, startOfToday).isOverdue).length,
    }

    return NextResponse.json({ success: true, data, stats })
  } catch (error) {
    console.error("Worker maintenance fetch error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
