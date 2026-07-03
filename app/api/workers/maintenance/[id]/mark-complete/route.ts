import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { z } from "zod"

const partSchema = z.object({
  name: z.string(),
  qty: z.number().min(1),
  unitPrice: z.number().min(0),
})

const schema = z.object({
  actualDuration: z.number().optional(),
  cost: z.number().min(0).optional(),
  completionNotes: z.string().optional(),
  partsUsed: z.array(partSchema).optional(),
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
    const { actualDuration, cost, completionNotes, partsUsed, latitude, longitude } = schema.parse(body)

    const record = await prisma.maintenanceRecord.findFirst({
      where: { id, companyId: worker.companyId!, assignedTo: worker.id },
    })
    if (!record) return NextResponse.json({ success: false, error: "Maintenance record not found" }, { status: 404 })

    if (record.status !== "in_progress") {
      return NextResponse.json({ success: false, error: "Record must be in_progress to mark complete" }, { status: 400 })
    }

    const completedDate = new Date()

    // Calculate actual duration from checkInTime if not provided
    let duration = actualDuration
    if (!duration && record.checkInTime) {
      const elapsed = Math.floor((completedDate.getTime() - new Date(record.checkInTime).getTime()) / 60000)
      duration = Math.max(1, elapsed)
    }

    const updated = await prisma.maintenanceRecord.update({
      where: { id },
      data: {
        status: "completed",
        completedDate,
        ...(duration !== undefined ? { actualDuration: duration } : {}),
        ...(cost !== undefined ? { cost } : {}),
        ...(completionNotes ? { completionNotes } : {}),
        ...(partsUsed !== undefined ? { partsUsed } : {}),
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
          timestamp: completedDate,
        },
      }).catch(() => {})
    }

    return NextResponse.json({
      success: true,
      data: {
        completedAt: completedDate.toISOString(),
        timeTaken: duration ?? null,
        status: updated.status,
      },
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.issues[0].message }, { status: 400 })
    }
    console.error("Maintenance mark-complete error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
