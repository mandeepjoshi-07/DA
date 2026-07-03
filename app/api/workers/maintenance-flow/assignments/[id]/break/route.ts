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

    const assignment = await prisma.machineAssignment.findFirst({
      where: { id, companyId: worker.companyId!, technicianId: worker.id, status: "in_progress" },
      select: { id: true, breakMinutes: true, breakStartedAt: true },
    } as any)
    if (!assignment) return NextResponse.json({ success: false, error: "Assignment not found or not in progress" }, { status: 404 })

    if (action === "start") {
      if (assignment.breakStartedAt) {
        return NextResponse.json({ success: false, error: "Break already in progress" }, { status: 400 })
      }
      const breakStartedAt = new Date()
      await prisma.machineAssignment.update({
        where: { id },
        data: { breakStartedAt },
      } as any)
      return NextResponse.json({ success: true, data: { onBreak: true, breakStartedAt } })
    }

    if (!assignment.breakStartedAt) {
      return NextResponse.json({ success: false, error: "No break in progress" }, { status: 400 })
    }

    const elapsed = Math.round((Date.now() - assignment.breakStartedAt.getTime()) / 60000)
    const totalBreakMinutes = (assignment.breakMinutes ?? 0) + elapsed

    await prisma.machineAssignment.update({
      where: { id },
      data: { breakStartedAt: null, breakMinutes: totalBreakMinutes },
    } as any)

    return NextResponse.json({ success: true, data: { onBreak: false, breakMinutes: totalBreakMinutes, addedMinutes: elapsed } })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.issues[0].message }, { status: 400 })
    }
    console.error("Worker service assignment break error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
