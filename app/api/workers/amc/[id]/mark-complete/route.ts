import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { z } from "zod"

const schema = z.object({
  quarter: z.enum(["q1", "q2", "q3", "q4"]),
  checkInTime: z.string(),
  cost: z.number().min(0).optional(),
  completionNotes: z.string().max(2000).optional(),
  beforePhotos: z.array(z.string()).optional(),
  afterPhotos: z.array(z.string()).optional(),
  partsUsed: z.array(z.object({
    name: z.string(),
    qty: z.number().min(1),
    unitPrice: z.number().min(0),
  })).optional(),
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
    const { quarter, checkInTime, cost, completionNotes, beforePhotos, afterPhotos, partsUsed, latitude, longitude } = schema.parse(body)

    const amc = await prisma.amc.findFirst({
      where: { id, companyId: worker.companyId! },
      include: { project: { select: { id: true } } },
    })
    if (!amc) return NextResponse.json({ success: false, error: "AMC not found" }, { status: 404 })

    const assignedField = `${quarter}AssignedTo`
    const assignedTo: string = (amc as any)[assignedField] ?? ""
    const assignedIds = assignedTo.split(",").map((s: string) => s.trim()).filter(Boolean)
    if (!assignedIds.includes(worker.id)) {
      return NextResponse.json({ success: false, error: "You are not assigned to this quarter" }, { status: 403 })
    }

    const qStatus = (amc as any)[`${quarter}Status`]
    if (qStatus === "done") {
      return NextResponse.json({ success: false, error: "This quarter is already completed" }, { status: 400 })
    }
    if (qStatus === "completed") {
      return NextResponse.json({ success: false, error: "This quarter is already marked as complete" }, { status: 400 })
    }

    const completedAt = new Date()
    const checkInDate = new Date(checkInTime)
    const timeTakenMinutes = Math.round((completedAt.getTime() - checkInDate.getTime()) / 60000)

    const amcUpdate: Record<string, any> = {
      [`${quarter}Status`]:      "completed",
      [`${quarter}CompletedAt`]: completedAt,
      [`${quarter}TimeTaken`]:   timeTakenMinutes,
    }
    if (completionNotes)        amcUpdate[`${quarter}CompletionNotes`] = completionNotes
    if (beforePhotos?.length)   amcUpdate[`${quarter}BeforePhotos`]   = JSON.stringify(beforePhotos)
    if (afterPhotos?.length)    amcUpdate[`${quarter}AfterPhotos`]    = JSON.stringify(afterPhotos)
    if (partsUsed?.length)      amcUpdate[`${quarter}Parts`]          = JSON.stringify(partsUsed)

    await prisma.amc.update({ where: { id }, data: amcUpdate })

    // Update linked maintenance record to completed
    const linkedRecord = await prisma.maintenanceRecord.findFirst({
      where: { amcId: id, amcQuarter: quarter, companyId: worker.companyId!, status: { notIn: ["cancelled", "completed"] } },
    })
    if (linkedRecord) {
      await prisma.maintenanceRecord.update({
        where: { id: linkedRecord.id },
        data: {
          status: "completed",
          completedDate: completedAt,
          actualDuration: timeTakenMinutes,
          ...(cost !== undefined ? { cost } : {}),
          ...(completionNotes ? { completionNotes } : {}),
          ...(partsUsed ? { partsUsed } : {}),
        },
      })
    }

    if (latitude !== undefined && longitude !== undefined) {
      await prisma.locationLog.create({
        data: {
          userId: worker.id,
          companyId: worker.companyId!,
          latitude,
          longitude,
          timestamp: completedAt,
        },
      })
    }

    // Activity log (non-blocking)
    const contractNo: string = (amc as any).contractNo ?? ""
    prisma.activityLog.create({
      data: {
        action: "task_status_update",
        description: `AMC marked complete: ${contractNo} — ${quarter.toUpperCase()}`,
        metadata: JSON.stringify({
          amcId: id,
          type: "amc",
          contractNo,
          quarter,
          status: "completed",
          completedAt: completedAt.toISOString(),
          timeTaken: timeTakenMinutes,
          projectId: (amc as any).project?.id ?? null,
        }),
        projectId: (amc as any).project?.id ?? null,
        userId: worker.id,
        companyId: worker.companyId!,
      },
    } as any).catch(() => {})

    return NextResponse.json({
      success: true,
      data: {
        completedAt: completedAt.toISOString(),
        timeTaken: timeTakenMinutes,
        quarter,
      },
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.issues[0].message }, { status: 400 })
    }
    console.error("AMC mark-complete error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
