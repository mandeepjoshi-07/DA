import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { NotificationService } from "@/lib/services/notification.service"
import { z } from "zod"

const partSchema = z.object({
  name: z.string(),
  qty: z.number().min(1),
  unitPrice: z.number().min(0),
})

const schema = z.object({
  status: z.enum(["in_progress", "done"]),
  notes: z.string().optional(),
  workDone: z.string().optional(),
  partsReplaced: z.array(partSchema).optional(),
  actualDuration: z.number().optional(),
  breakMinutes: z.number().min(0).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  accuracy: z.number().optional(),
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
    const { status, notes, workDone, partsReplaced, actualDuration, breakMinutes, latitude, longitude, accuracy } = schema.parse(body)

    const assignment = await prisma.machineAssignment.findFirst({
      where: { id, companyId: worker.companyId!, technicianId: worker.id },
      include: {
        machineContract: {
          select: { id: true, machineNo: true, machineName: true, clientName: true },
        },
      },
    })

    if (!assignment) {
      return NextResponse.json({ success: false, error: "Assignment not found" }, { status: 404 })
    }

    if (assignment.status === "done") {
      return NextResponse.json({ success: false, error: "Assignment is already completed" }, { status: 400 })
    }

    const hasLocationPayload = latitude !== undefined && longitude !== undefined
    const checkInLocation = hasLocationPayload
      ? {
          lat: latitude,
          lng: longitude,
          accuracy: accuracy ?? null,
          message: "GPS location recorded",
        }
      : undefined

    const updateData: any = {
      status,
      ...(notes !== undefined ? { notes } : {}),
      ...(actualDuration !== undefined ? { actualDuration } : {}),
      ...(breakMinutes !== undefined ? { breakMinutes } : {}),
      ...(status === "done" ? { completedAt: new Date(), breakStartedAt: null } : {}),
    }

    if (status === "in_progress") {
      updateData.visitDate = assignment.visitDate ?? new Date()
      updateData.checkInTime = assignment.checkInTime ?? new Date()
      if (checkInLocation) updateData.checkInLocation = checkInLocation
    }

    const updated = await prisma.machineAssignment.update({
      where: { id },
      data: updateData,
    })

    // When done, auto-create a MachineServiceEntry with parts
    if (status === "done") {
      await prisma.machineServiceEntry.create({
        data: {
          companyId: worker.companyId!,
          machineContractId: assignment.machineContractId,
          assignmentId: assignment.id,
          technicianId: worker.id,
          serviceDate: new Date(),
          serviceType: "scheduled",
          workDone: workDone || notes || null,
          partsReplaced: partsReplaced && partsReplaced.length > 0 ? (partsReplaced as any) : undefined,
          status: "completed",
          notes: [
            notes,
            actualDuration ? `Actual duration: ${actualDuration} minutes` : "",
            breakMinutes ? `Break time: ${breakMinutes} minutes` : "",
            checkInLocation ? `GPS: ${checkInLocation.lat}, ${checkInLocation.lng}` : "",
          ].filter(Boolean).join("\n") || null,
          createdById: worker.id,
        },
      })
    }

    // Notify admin users
    const workerName = `${worker.firstName} ${worker.lastName}`.trim()
    const machineName = assignment.machineContract?.machineName || "Machine"
    const notifTitle = status === "done" ? "Service Call Completed" : "Service Call Started"
    const notifBody = status === "done"
      ? `${workerName} completed service on ${machineName} (${assignment.machineContract?.clientName || ""})`
      : `${workerName} started service on ${machineName} (${assignment.machineContract?.clientName || ""})`

    const admins = await prisma.user.findMany({
      where: { companyId: worker.companyId!, role: { in: ["admin", "super_admin"] }, isActive: true },
      select: { id: true },
    })
    await Promise.all(admins.map(admin =>
      NotificationService.sendToUser(admin.id, {
        title: notifTitle,
        body: notifBody,
        data: { type: "service_call", assignmentId: id, actionUrl: "/maintenance" },
      }).catch(() => {})
    ))

    return NextResponse.json({ success: true, data: updated })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.issues[0].message }, { status: 400 })
    }
    console.error("Worker assignment update-status error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
