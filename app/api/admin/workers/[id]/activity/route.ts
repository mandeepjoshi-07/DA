import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"

const workerName = (u?: { firstName: string; lastName: string } | null) =>
  u ? `${u.firstName} ${u.lastName}`.trim() || "Unknown" : "Unknown"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id: workerId } = await params

    const [activityLogs, maintenanceRecords, machineAssignments, amcRows] = await Promise.all([
      prisma.activityLog.findMany({
        where: { userId: workerId, companyId: user.companyId },
        include: { user: { select: { id: true, firstName: true, lastName: true, email: true } } },
        orderBy: { createdAt: "desc" },
        take: 500,
      }),
      prisma.maintenanceRecord.findMany({
        where: { assignedTo: workerId, companyId: user.companyId },
        include: { assignedUser: { select: { id: true, firstName: true, lastName: true, email: true } } },
        orderBy: [{ checkInTime: "desc" }, { scheduledDate: "desc" }],
        take: 200,
      }),
      prisma.machineAssignment.findMany({
        where: { technicianId: workerId, companyId: user.companyId },
        include: {
          technician: { select: { id: true, firstName: true, lastName: true, email: true } },
          machineContract: { select: { id: true, machineName: true, machineNo: true, clientName: true } },
        },
        orderBy: { scheduledDate: "desc" },
        take: 200,
      }),
      prisma.amc.findMany({
        where: {
          companyId: user.companyId,
          OR: [
            { q1AssignedTo: workerId },
            { q2AssignedTo: workerId },
            { q3AssignedTo: workerId },
            { q4AssignedTo: workerId },
          ],
        },
        select: {
          id: true,
          contractNo: true,
          q1AssignedTo: true, q1Status: true, q1ServicingDate: true, q1CompletedAt: true, q1CompletionNotes: true,
          q2AssignedTo: true, q2Status: true, q2ServicingDate: true, q2CompletedAt: true, q2CompletionNotes: true,
          q3AssignedTo: true, q3Status: true, q3ServicingDate: true, q3CompletedAt: true, q3CompletionNotes: true,
          q4AssignedTo: true, q4Status: true, q4ServicingDate: true, q4CompletedAt: true, q4CompletionNotes: true,
        },
        take: 100,
      }),
    ])

    const amcAssignments = amcRows.flatMap((amc) =>
      (["q1", "q2", "q3", "q4"] as const)
        .filter((q) => (amc as any)[`${q}AssignedTo`] === workerId)
        .map((q) => ({
          id: `${amc.id}-${q}`,
          contractNo: amc.contractNo,
          quarter: q.toUpperCase(),
          workerId,
          status: (amc as any)[`${q}Status`] || "pending",
          scheduledDate: (amc as any)[`${q}ServicingDate`],
          completedAt: (amc as any)[`${q}CompletedAt`],
          notes: (amc as any)[`${q}CompletionNotes`] || "",
        }))
    )

    return NextResponse.json({
      success: true,
      data: {
        activityLogs: activityLogs.map((log) => ({
          id: log.id,
          action: log.action,
          description: log.description || "",
          timestamp: log.createdAt,
          userId: log.userId,
          userName: workerName(log.user),
          userEmail: log.user?.email || "",
        })),
        maintenanceRecords: maintenanceRecords.map((r) => ({
          id: r.id,
          title: r.title,
          equipmentName: r.equipmentName,
          equipmentLocation: r.equipmentLocation,
          type: r.type,
          status: r.status,
          priority: r.priority,
          scheduledDate: r.scheduledDate,
          completedDate: r.completedDate,
          checkInTime: r.checkInTime,
          assignedTo: r.assignedTo,
          assignedWorkerName: workerName(r.assignedUser),
          completionNotes: r.completionNotes,
        })),
        serviceCallAssignments: machineAssignments.map((a) => ({
          id: a.id,
          machineContractId: a.machineContractId,
          machineName: a.machineContract?.machineName || "Machine",
          machineNo: a.machineContract?.machineNo || "",
          clientName: a.machineContract?.clientName || "",
          technicianId: a.technicianId,
          technicianName: workerName(a.technician),
          technicianEmail: a.technician?.email || "",
          scheduledDate: a.scheduledDate,
          visitDate: a.visitDate,
          checkInTime: a.checkInTime,
          completedAt: a.completedAt,
          status: a.status,
          purpose: a.purpose,
          notes: a.notes,
          actualDuration: a.actualDuration,
          breakMinutes: a.breakMinutes,
          priority: a.priority,
        })),
        amcAssignments,
      },
    })
  } catch (error) {
    console.error("Associate activity fetch error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
