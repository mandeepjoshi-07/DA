import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { z } from "zod"

const schema = z.object({
  action: z.enum(["start", "end"]),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const worker = await getAuthenticatedWorker(request)
    if (!worker) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { id } = await params
    const { action } = schema.parse(await request.json())

    const record = await prisma.maintenanceRecord.findFirst({
      where: { id, companyId: worker.companyId!, assignedTo: worker.id, status: "in_progress" },
      select: { id: true, breakMinutes: true, breakStartedAt: true },
    })
    if (!record) return NextResponse.json({ success: false, error: "Record not found or not in progress" }, { status: 404 })

    if (action === "start") {
      if (record.breakStartedAt) {
        return NextResponse.json({ success: false, error: "Break already in progress" }, { status: 400 })
      }
      await prisma.maintenanceRecord.update({
        where: { id },
        data: { breakStartedAt: new Date() },
      })
      return NextResponse.json({ success: true, data: { onBreak: true, breakStartedAt: new Date() } })
    }

    // action === "end"
    if (!record.breakStartedAt) {
      return NextResponse.json({ success: false, error: "No break in progress" }, { status: 400 })
    }

    const elapsed = Math.round((Date.now() - record.breakStartedAt.getTime()) / 60000)
    const totalBreakMinutes = (record.breakMinutes ?? 0) + elapsed

    await prisma.maintenanceRecord.update({
      where: { id },
      data: { breakStartedAt: null, breakMinutes: totalBreakMinutes },
    })

    return NextResponse.json({ success: true, data: { onBreak: false, breakMinutes: totalBreakMinutes, addedMinutes: elapsed } })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.issues[0].message }, { status: 400 })
    }
    console.error("Worker maintenance break error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
