import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"

const assignTaskSchema = z.object({
  assignedTo: z.string().optional(), // Allow unassigning by passing empty string
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  noEndDate: z.boolean().optional().default(false),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; taskIndex: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id, taskIndex } = await params
    const taskIndexNum = parseInt(taskIndex, 10)

    if (isNaN(taskIndexNum) || taskIndexNum < 0) {
      return NextResponse.json({ success: false, error: "Invalid task index" }, { status: 400 })
    }

    const body = await request.json()
    const validatedData = assignTaskSchema.parse(body)

    // Get the maintenance record
    const maintenance = await prisma.maintenanceRecord.findFirst({
      where: {
        id: id,
        companyId: user.companyId!,
      },
    })

    if (!maintenance) {
      return NextResponse.json({ success: false, error: "Maintenance record not found" }, { status: 404 })
    }

    // Parse existing tasks
    let tasks: any[] = []
    if (maintenance.tasks) {
      try {
        tasks = Array.isArray(maintenance.tasks) ? maintenance.tasks : JSON.parse(maintenance.tasks as string)
      } catch (e) {
        tasks = []
      }
    }

    // If no tasks in database, try to parse from description
    if (tasks.length === 0 && maintenance.description) {
      const lines = maintenance.description.split('\n')
      let inTasksSection = false
      const category = "General" // Default category, could be enhanced to get from inventoryItem
      
      for (const line of lines) {
        const trimmedLine = line.trim()
        
        // Check if we're entering the tasks section
        if (trimmedLine.toLowerCase().includes('tasks:') || trimmedLine.toLowerCase().startsWith('tasks')) {
          inTasksSection = true
          continue
        }
        
        // If we're in tasks section, parse numbered tasks
        if (inTasksSection && trimmedLine) {
          // Match patterns like "1. Task name" or "- Task name" or "* Task name"
          const taskMatch = trimmedLine.match(/^(\d+\.|-|\*)\s*(.+)$/)
          if (taskMatch) {
            const taskName = taskMatch[2].trim()
            if (taskName) {
              tasks.push({
                name: taskName,
                category: category,
                assignedTo: undefined,
                startDate: undefined,
                endDate: undefined,
                noEndDate: false,
              })
            }
          } else if (trimmedLine && !trimmedLine.toLowerCase().includes('description') && trimmedLine.length > 0) {
            // If it's not a numbered list but still looks like a task
            tasks.push({
              name: trimmedLine,
              category: category,
              assignedTo: undefined,
              startDate: undefined,
              endDate: undefined,
              noEndDate: false,
            })
          }
        }
      }
    }

    if (taskIndexNum >= tasks.length) {
      return NextResponse.json({ success: false, error: "Task index out of range" }, { status: 400 })
    }

    // Update the specific task
    const task = tasks[taskIndexNum]
    let updatedTask = {
      ...task,
      assignedTo: validatedData.assignedTo || null, // Allow null for unassigning
    }

    // Handle dates
    if (validatedData.startDate) {
      updatedTask.startDate = validatedData.startDate
    }
    if (validatedData.noEndDate && updatedTask.startDate) {
      const startDate = new Date(updatedTask.startDate)
      const endDate = new Date(startDate)
      endDate.setFullYear(endDate.getFullYear() + 5)
      updatedTask.endDate = endDate.toISOString()
      updatedTask.noEndDate = true
    } else if (validatedData.endDate) {
      updatedTask.endDate = validatedData.endDate
      updatedTask.noEndDate = false
    }

    // Update the task in the array
    tasks[taskIndexNum] = updatedTask

    // Update the maintenance record using raw SQL to bypass Prisma type checking
    // This is a workaround for Prisma not recognizing the tasks Json field
    const tasksJson = JSON.stringify(tasks)
    // Escape single quotes in JSON string for SQL
    const escapedJson = tasksJson.replace(/'/g, "''")
    await prisma.$executeRawUnsafe(
      `UPDATE maintenance_records SET tasks = '${escapedJson}' WHERE id = '${id}'`
    )

    // Fetch the updated maintenance record
    const updatedMaintenance = await prisma.maintenanceRecord.findFirst({
      where: { id: id },
      include: {
        assignedUser: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        project: {
          select: {
            id: true,
            name: true,
            clientName: true,
          },
        },
      },
    })

    return NextResponse.json({
      success: true,
      data: updatedMaintenance,
      message: "Task assigned successfully",
    })
  } catch (error) {
    console.error("Assign task error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.issues[0].message }, { status: 400 })
    }

    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

