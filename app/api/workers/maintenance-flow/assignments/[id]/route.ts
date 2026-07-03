import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const worker = await getAuthenticatedWorker(request)
    if (!worker) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { id } = await params

    const assignment = await prisma.machineAssignment.findFirst({
      where: { id, companyId: worker.companyId!, technicianId: worker.id },
      include: {
        machineContract: {
          select: {
            id: true, machineNo: true, machineName: true, machineType: true,
            clientName: true, clientPhone: true, location: true, projectName: true, warrantyEndDate: true,
          },
        },
        serviceEntries: {
          orderBy: { serviceDate: "desc" },
          take: 5,
          select: {
            id: true, serviceDate: true, serviceType: true, workDone: true,
            partsReplaced: true, serviceCharge: true, cost: true, status: true, notes: true, createdAt: true,
          },
        },
      },
    })

    if (!assignment) return NextResponse.json({ success: false, error: "Assignment not found" }, { status: 404 })

    const now = new Date(); now.setHours(0, 0, 0, 0)
    const tracked = assignment as any

    return NextResponse.json({
      success: true,
      data: {
        ...assignment,
        beforeImages: (assignment as any).beforeImages ?? [],
        afterImages: (assignment as any).afterImages ?? [],
        isOverdue: assignment.status !== "done" && assignment.dueDate ? new Date(assignment.dueDate) < now : false,
        scheduledDate: assignment.scheduledDate?.toISOString() || null,
        dueDate: assignment.dueDate?.toISOString() || null,
        visitDate: assignment.visitDate?.toISOString() || null,
        completedAt: assignment.completedAt?.toISOString() || null,
        actualDuration: tracked.actualDuration ?? null,
        checkInTime: tracked.checkInTime?.toISOString() || null,
        checkInLocation: tracked.checkInLocation ?? null,
        breakMinutes: tracked.breakMinutes ?? 0,
        breakStartedAt: tracked.breakStartedAt?.toISOString() || null,
        createdAt: assignment.createdAt.toISOString(),
        serviceEntries: assignment.serviceEntries.map(e => ({
          ...e,
          serviceDate: e.serviceDate.toISOString(),
          createdAt: e.createdAt.toISOString(),
        })),
      },
    })
  } catch (error) {
    console.error("Worker service assignment detail error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
