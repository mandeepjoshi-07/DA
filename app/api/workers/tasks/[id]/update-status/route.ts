import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { NotificationService } from "@/lib/services/notification.service"
import { updateProjectStatusBasedOnProgress } from "@/lib/utils/project-status-updater"
import { z } from "zod"

const updateTaskStatusSchema = z.object({
  status: z.enum(["Todo", "In Progress", "Completed", "Blocked" ]),
  notes: z.string().optional(),
  completedDate: z.string().datetime().optional()
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    // Check if user is a worker
    if (user.role !== "worker") {
      return NextResponse.json(
        { success: false, error: "Worker access required" },
        { status: 403 }
      )
    }

    const { id: taskId } = await params
    const body = await request.json()
    const validatedData = updateTaskStatusSchema.parse(body)
    const { status, notes, completedDate } = validatedData

    // Check if task exists and user has access
    const task = await prisma.task.findFirst({
      where: {
        id: taskId,
        assignedTo: user.id,
        project: {
          companyId: user.companyId as any
        }
      },
      include: {
        project: {
          include: {
            creator: true,
            projectManager: true
          }
        }
      }
    })

    if (!task) {
      return NextResponse.json(
        { success: false, error: "Task not found or access denied" },
        { status: 404 }
      )
    }

    // Update task status
    const updatedTask = await prisma.task.update({
      where: { id: taskId },
      data: {
        status,
        updatedAt: new Date(),
        ...(status === "Completed" && completedDate ? { 
          // Note: Task model doesn't have completedDate field, but we can log it in activity
        } : {})
      }
    })

    // Log activity
    await prisma.activityLog.create({
      data: {
        action: "task_status_update",
        description: `Task status updated to ${status}`,
        metadata: JSON.stringify({
          taskId,
          oldStatus: task.status,
          newStatus: status,
          notes,
          completedDate,
          workerId: user.id,
          workerName: `${user.firstName} ${user.lastName}`
        }),
        projectId: task.projectId,
        userId: user.id,
        companyId: user.companyId as any
      }
    })

    // Create notifications for project stakeholders
    const notificationTitle = "Task Status Updated"
    const notificationMessage = `Associate ${user.firstName} ${user.lastName} updated task "${task.title}" status to ${status}.`
    
    // Notify project creator
    if (task.project.creator && task.project.creator.id !== user.id) {
      await NotificationService.createNotification({
        companyId: user.companyId!,
        userId: task.project.creator.id,
        title: notificationTitle,
        message: notificationMessage,
        type: status === "Completed" ? "success" : "info",
        actionUrl: `/projects/${task.projectId}`,
        metadata: JSON.stringify({
          taskId,
          projectId: task.projectId,
          workerId: user.id,
          workerName: `${user.firstName} ${user.lastName}`,
          status,
          notes
        })
      })
    }

    // Notify project manager
    if (task.project.projectManager && task.project.projectManager.id !== user.id && task.project.projectManager.id !== task.project.creator?.id) {
      await NotificationService.createNotification({
        companyId: user.companyId!,
        userId: task.project.projectManager.id,
        title: notificationTitle,
        message: notificationMessage,
        type: status === "Completed" ? "success" : "info",
        actionUrl: `/projects/${task.projectId}`,
        metadata: JSON.stringify({
          taskId,
          projectId: task.projectId,
          workerId: user.id,
          workerName: `${user.firstName} ${user.lastName}`,
          status,
          notes
        })
      })
    }

    // Update project status based on overall progress after task status change
    try {
      await updateProjectStatusBasedOnProgress(
        task.projectId,
        user.id,
        user.companyId as string
      )
    } catch (error) {
      console.error("Error updating project status based on progress:", error)
      // Don't fail the task update if project status update fails
    }

    return NextResponse.json({
      success: true,
      data: {
        task: {
          id: updatedTask.id,
          title: updatedTask.title,
          status: updatedTask.status,
          updatedAt: updatedTask.updatedAt
        }
      },
      message: "Task status updated successfully"
    })
  } catch (error) {
    console.error("Update task status error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: error.errors[0].message,
        },
        { status: 400 },
      )
    }

    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
