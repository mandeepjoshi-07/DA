import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { NotificationService } from "@/lib/services/notification.service"
import { z } from "zod"

const schema = z.object({
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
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
    const { latitude, longitude } = schema.parse(body)

    const assignment = await prisma.machineAssignment.findFirst({
      where: { id, companyId: worker.companyId!, technicianId: worker.id },
      include: {
        machineContract: {
          select: { id: true, machineNo: true, machineName: true, clientName: true },
        },
      },
    })

    if (!assignment) return NextResponse.json({ success: false, error: "Assignment not found" }, { status: 404 })
    if (assignment.status === "done") return NextResponse.json({ success: false, error: "Assignment already completed" }, { status: 400 })
    if (assignment.status !== "completed" && assignment.status !== "in_progress") {
      return NextResponse.json({ success: false, error: "Please check in first before checking out" }, { status: 400 })
    }

    const checkedOutAt = new Date()

    // Log location
    if (latitude !== undefined && longitude !== undefined) {
      await prisma.locationLog.create({
        data: {
          userId: worker.id,
          companyId: worker.companyId!,
          latitude,
          longitude,
          timestamp: checkedOutAt,
        },
      }).catch(() => {})
    }

    // Path A: mark-complete done first → finalize to "done", create MachineServiceEntry
    if (assignment.status === "completed") {
      if (!assignment.machineContractId) {
        return NextResponse.json({ success: false, error: "Assignment has no machine contract" }, { status: 400 })
      }

      await prisma.machineAssignment.update({
        where: { id },
        data: {
          status: "done",
          checkInTime: null,
          breakStartedAt: null,
        },
      })

      // Parse saved photos from mark-complete step (stored as Prisma Json array)
      const rawBefore = (assignment as any).beforeImages
      const rawAfter = (assignment as any).afterImages
      let beforePhotos: string[] = []
      let afterPhotos: string[] = []
      if (Array.isArray(rawBefore)) beforePhotos = rawBefore
      else if (typeof rawBefore === "string") { try { beforePhotos = JSON.parse(rawBefore) } catch { beforePhotos = [] } }
      if (Array.isArray(rawAfter)) afterPhotos = rawAfter
      else if (typeof rawAfter === "string") { try { afterPhotos = JSON.parse(rawAfter) } catch { afterPhotos = [] } }

      // Parse cost + partsReplaced from notes (__extra__ suffix added by mark-complete)
      let extraCost: number | undefined
      let partsReplaced: any[] | undefined
      let cleanNotes: string | null = assignment.notes ?? null
      const extraMarker = assignment.notes?.indexOf("\n__extra__") ?? -1
      const extraMarkerNoNewline = assignment.notes?.indexOf("__extra__") ?? -1
      const markerIdx = extraMarker >= 0 ? extraMarker : (extraMarkerNoNewline === 0 ? 0 : -1)
      if (markerIdx >= 0) {
        cleanNotes = markerIdx > 0 ? assignment.notes!.substring(0, markerIdx) : null
        try {
          const extra = JSON.parse(assignment.notes!.substring(markerIdx).replace(/^\n?__extra__/, ""))
          extraCost = extra.cost ?? undefined
          partsReplaced = extra.partsReplaced?.length > 0 ? extra.partsReplaced : undefined
        } catch { /* ignore */ }
      }

      await prisma.machineServiceEntry.create({
        data: {
          companyId: worker.companyId!,
          machineContractId: assignment.machineContractId!,
          assignmentId: assignment.id,
          technicianId: worker.id,
          serviceDate: assignment.completedAt ?? checkedOutAt,
          serviceType: "scheduled",
          workDone: cleanNotes,
          partsReplaced: partsReplaced ?? undefined,
          ...(extraCost !== undefined ? { cost: extraCost } : {}),
          status: "completed",
          notes: cleanNotes,
          createdById: worker.id,
        },
      })

      // Notify admins
      const workerName = `${worker.firstName} ${worker.lastName}`.trim()
      const machineName = assignment.machineContract?.machineName || "Machine"
      const admins = await prisma.user.findMany({
        where: { companyId: worker.companyId!, role: { in: ["admin", "super_admin"] }, isActive: true },
        select: { id: true },
      })
      await Promise.all(admins.map(admin =>
        NotificationService.sendToUser(admin.id, {
          title: "Service Call Completed",
          body: `${workerName} completed service on ${machineName} (${assignment.machineContract?.clientName || ""})`,
          data: { type: "service_call", assignmentId: id, actionUrl: "/maintenance" },
        }).catch(() => {})
      ))

      // Activity log Path A (non-blocking)
      const sourceA = assignment.machineContract?.source ?? "Service"
      const machineNameA = assignment.machineContract?.machineName ?? "Machine"
      prisma.activityLog.create({
        data: {
          action: "worker_check_out",
          description: `${sourceA} checkout: ${machineNameA} — Completed`,
          metadata: JSON.stringify({
            assignmentId: id,
            type: sourceA,
            machineName: machineNameA,
            finalStatus: "done",
            checkedOutAt: checkedOutAt.toISOString(),
            timeTaken: assignment.actualDuration ?? null,
          }),
          projectId: null,
          userId: worker.id,
          companyId: worker.companyId!,
        },
      } as any).catch(() => {})

      return NextResponse.json({
        success: true,
        data: {
          checkedOutAt: checkedOutAt.toISOString(),
          timeTaken: assignment.actualDuration ?? null,
          finalStatus: "done",
        },
      })
    }

    // Path B: early checkout without mark-complete → checked_out (can re-check-in)
    await prisma.machineAssignment.update({
      where: { id },
      data: {
        status: "checked_out",
        checkInTime: null,
        breakStartedAt: null,
      },
    })

    // Activity log Path B (non-blocking)
    const sourceB = assignment.machineContract?.source ?? "Service"
    const machineNameB = assignment.machineContract?.machineName ?? "Machine"
    prisma.activityLog.create({
      data: {
        action: "worker_check_out",
        description: `${sourceB} checkout: ${machineNameB} — Checked Out`,
        metadata: JSON.stringify({
          assignmentId: id,
          type: sourceB,
          machineName: machineNameB,
          finalStatus: "checked_out",
          checkedOutAt: checkedOutAt.toISOString(),
        }),
        projectId: null,
        userId: worker.id,
        companyId: worker.companyId!,
      },
    } as any).catch(() => {})

    return NextResponse.json({
      success: true,
      data: {
        checkedOutAt: checkedOutAt.toISOString(),
        timeTaken: null,
        finalStatus: "checked_out",
      },
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.issues[0].message }, { status: 400 })
    }
    console.error("Service call checkout error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
