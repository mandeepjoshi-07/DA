import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { z } from "zod"

const schema = z.object({
  taskIndex: z.number().int().min(0),
  completed: z.boolean(),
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
    const { taskIndex, completed } = schema.parse(body)

    const record = await prisma.maintenanceRecord.findFirst({
      where: { id, companyId: worker.companyId!, assignedTo: worker.id },
    })
    if (!record) return NextResponse.json({ success: false, error: "Record not found" }, { status: 404 })
    if (record.status !== "in_progress") {
      return NextResponse.json({ success: false, error: "Task must be in progress to update checklist" }, { status: 400 })
    }

    const tasks = Array.isArray(record.tasks) ? [...(record.tasks as any[])] : []
    if (taskIndex >= tasks.length) {
      return NextResponse.json({ success: false, error: "Invalid task index" }, { status: 400 })
    }

    tasks[taskIndex] = {
      ...tasks[taskIndex],
      status: completed ? "completed" : "pending",
      completed,
    }

    await prisma.maintenanceRecord.update({
      where: { id },
      data: { tasks },
    })

    return NextResponse.json({ success: true, tasks })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.issues[0].message }, { status: 400 })
    }
    console.error("Worker checklist update error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
