import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { z } from "zod"

const updateMaintenanceTaskSchema = z.object({
  status: z.enum(["pending", "in_progress", "paused", "completed"]).optional(),
  notes: z.string().optional(),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; itemMaintenanceId: string; taskIndex: string }> }
) {
  try {
    const user = await getAuthenticatedWorker(request)
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    if (!user.companyId) {
      return NextResponse.json(
        { success: false, error: "User not associated with a company" },
        { status: 400 }
      )
    }

    const { id, itemMaintenanceId, taskIndex } = await params
    const taskIndexNum = parseInt(taskIndex, 10)

    if (isNaN(taskIndexNum) || taskIndexNum < 0) {
      return NextResponse.json({ success: false, error: "Invalid task index" }, { status: 400 })
    }

    const body = await request.json()
    const validatedData = updateMaintenanceTaskSchema.parse(body)

    // Verify maintenance record and item maintenance belong to company
    const maintenance = await prisma.maintenanceRecord.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!maintenance) {
      return NextResponse.json({ success: false, error: "Maintenance record not found" }, { status: 404 })
    }

    const itemMaintenance = await prisma.itemMaintenance.findFirst({
      where: {
        id: itemMaintenanceId,
        maintenanceRecordId: id,
        companyId: user.companyId,
      },
    })

    if (!itemMaintenance) {
      return NextResponse.json({ success: false, error: "Item maintenance not found" }, { status: 404 })
    }

    // Parse existing tasks
    let tasks: any[] = []
    if (itemMaintenance.tasks) {
      try {
        tasks = Array.isArray(itemMaintenance.tasks) 
          ? [...itemMaintenance.tasks] 
          : JSON.parse(itemMaintenance.tasks as string)
      } catch (e) {
        tasks = []
      }
    }

    // Validate task index
    if (taskIndexNum >= tasks.length) {
      return NextResponse.json({ success: false, error: "Task index out of range" }, { status: 400 })
    }

    // Verify the task is assigned to this worker
    const task = tasks[taskIndexNum]
    if (!task || task.assignedTo !== user.id) {
      return NextResponse.json({ 
        success: false, 
        error: "Task not found or not assigned to you" 
      }, { status: 403 })
    }

    // Update the task
    tasks[taskIndexNum] = {
      ...task,
      ...(validatedData.status !== undefined && { status: validatedData.status }),
      ...(validatedData.notes !== undefined && { notes: validatedData.notes }),
    }

    // Update ItemMaintenance with updated tasks
    const updated = await prisma.itemMaintenance.update({
      where: {
        id: itemMaintenanceId,
      },
      data: {
        tasks: JSON.parse(JSON.stringify(tasks)),
      },
    })

    return NextResponse.json({
      success: true,
      data: updated,
      message: "Task updated successfully",
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: "Validation error", details: error.issues },
        { status: 400 }
      )
    }
    console.error("Error updating maintenance task:", error)
    return NextResponse.json(
      { success: false, error: "Failed to update task" },
      { status: 500 }
    )
  }
}

