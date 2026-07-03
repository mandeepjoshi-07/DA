import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { z } from "zod"

const schema = z.object({
  checkInTime: z.string(),
  completionNotes: z.string().max(2000).optional(),
  beforePhotos: z.array(z.string()).optional(),
  afterPhotos: z.array(z.string()).optional(),
  partsReplaced: z.array(z.object({
    name: z.string(),
    qty: z.number().min(1),
    unitPrice: z.number().min(0),
  })).optional(),
  cost: z.number().min(0).optional(),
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
    const { checkInTime, completionNotes, beforePhotos, afterPhotos, partsReplaced, cost, latitude, longitude } = schema.parse(body)

    const assignment = await prisma.machineAssignment.findFirst({
      where: { id, companyId: worker.companyId!, technicianId: worker.id },
      include: { machineContract: { select: { machineName: true, source: true } } },
    })
    if (!assignment) return NextResponse.json({ success: false, error: "Assignment not found" }, { status: 404 })

    if (assignment.status !== "in_progress") {
      return NextResponse.json({ success: false, error: "Assignment must be in_progress to mark complete" }, { status: 400 })
    }

    const completedAt = new Date()
    const checkInDate = new Date(checkInTime)
    const timeTakenMinutes = Math.max(1, Math.round((completedAt.getTime() - checkInDate.getTime()) / 60000))

    // Store cost + parts in notes as JSON supplement (MachineAssignment has no cost/partsReplaced columns)
    // These will be read back at checkout time to populate MachineServiceEntry
    const extraJson = JSON.stringify({
      cost: cost ?? null,
      partsReplaced: partsReplaced ?? [],
    })
    const fullNotes = completionNotes
      ? `${completionNotes}\n__extra__${extraJson}`
      : `__extra__${extraJson}`

    await prisma.machineAssignment.update({
      where: { id },
      data: {
        status: "completed",
        completedAt,
        actualDuration: timeTakenMinutes,
        notes: fullNotes,
        ...(beforePhotos !== undefined ? { beforeImages: beforePhotos } : {}),
        ...(afterPhotos !== undefined ? { afterImages: afterPhotos } : {}),
      },
    })

    // Log location
    if (latitude !== undefined && longitude !== undefined) {
      await prisma.locationLog.create({
        data: {
          userId: worker.id,
          companyId: worker.companyId!,
          latitude,
          longitude,
          timestamp: completedAt,
        },
      }).catch(() => {})
    }

    // Activity log (non-blocking)
    const source = (assignment as any).machineContract?.source ?? "Service"
    const machineName = (assignment as any).machineContract?.machineName ?? "Machine"
    prisma.activityLog.create({
      data: {
        action: "task_status_update",
        description: `${source} marked complete: ${machineName}`,
        metadata: JSON.stringify({
          assignmentId: id,
          type: source,
          machineName,
          status: "completed",
          completedAt: completedAt.toISOString(),
          timeTaken: timeTakenMinutes,
        }),
        projectId: null,
        userId: worker.id,
        companyId: worker.companyId!,
      },
    } as any).catch(() => {})

    return NextResponse.json({
      success: true,
      data: {
        completedAt: completedAt.toISOString(),
        timeTaken: timeTakenMinutes,
        status: "completed",
      },
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.issues[0].message }, { status: 400 })
    }
    console.error("Service mark-complete error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
