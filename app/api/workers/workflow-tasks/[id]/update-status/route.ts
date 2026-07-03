import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { NotificationService } from "@/lib/services/notification.service"
import { updateProjectStatusBasedOnProgress } from "@/lib/utils/project-status-updater"
import { z } from "zod"

const updateWorkflowTaskStatusSchema = z.object({
  status: z.enum(["pending", "in_progress", "completed", "blocked"]),
  notes: z.string().optional(),
  completedDate: z.string().datetime().optional()
})

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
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

    const body = await request.json()
    const validatedData = updateWorkflowTaskStatusSchema.parse(body)
    const { status, notes, completedDate } = validatedData

    const taskId = params.id

    // Check if workflow task exists and user has access
    const task = await prisma.workflowTask.findFirst({
      where: {
        id: taskId,
        assigneeId: user.id,
        stage: {
          project: {
            companyId: user.companyId as any
          }
        }
      },
      include: {
        stage: {
          include: {
            project: {
              include: {
                creator: true,
                projectManager: true
              }
            }
          }
        }
      }
    })

    if (!task) {
      return NextResponse.json(
        { success: false, error: "Workflow task not found or access denied" },
        { status: 404 }
      )
    }

    // Update workflow task status
    const updatedTask = await prisma.workflowTask.update({
      where: { id: taskId },
      data: {
        status,
        updatedAt: new Date(),
        ...(status === "completed" && completedDate ? { 
          completedDate: new Date(completedDate)
        } : {})
      }
    })

    // Log activity
    await prisma.activityLog.create({
      data: {
        action: "workflow_task_status_update",
        description: `Workflow task status updated to ${status}`,
        metadata: JSON.stringify({
          taskId,
          stageId: task.stageId,
          oldStatus: task.status,
          newStatus: status,
          notes,
          completedDate,
          workerId: user.id,
          workerName: `${user.firstName} ${user.lastName}`
        }),
        projectId: task.stage.project.id,
        userId: user.id,
        companyId: user.companyId as any
      }
    })

    // Create notifications for project stakeholders
    const notificationTitle = "Workflow Task Status Updated"
    const notificationMessage = `Associate ${user.firstName} ${user.lastName} updated workflow task "${task.title}" status to ${status}.`
    
    // Notify project creator
    if (task.stage.project.creator && task.stage.project.creator.id !== user.id) {
      await NotificationService.createNotification({
        companyId: user.companyId!,
        userId: task.stage.project.creator.id,
        title: notificationTitle,
        message: notificationMessage,
        type: status === "completed" ? "success" : "info",
        actionUrl: `/projects/${task.stage.project.id}`,
        metadata: JSON.stringify({
          taskId,
          stageId: task.stageId,
          projectId: task.stage.project.id,
          workerId: user.id,
          workerName: `${user.firstName} ${user.lastName}`,
          status,
          notes
        })
      })
    }

    // Notify project manager
    if (task.stage.project.projectManager && task.stage.project.projectManager.id !== user.id && task.stage.project.projectManager.id !== task.stage.project.creator?.id) {
      await NotificationService.createNotification({
        companyId: user.companyId!,
        userId: task.stage.project.projectManager.id,
        title: notificationTitle,
        message: notificationMessage,
        type: status === "completed" ? "success" : "info",
        actionUrl: `/projects/${task.stage.project.id}`,
        metadata: JSON.stringify({
          taskId,
          stageId: task.stageId,
          projectId: task.stage.project.id,
          workerId: user.id,
          workerName: `${user.firstName} ${user.lastName}`,
          status,
          notes
        })
      })
    }

    return NextResponse.json({
      success: true,
      data: {
        task: {
          id: updatedTask.id,
          title: updatedTask.title,
          status: updatedTask.status,
          completedDate: updatedTask.completedDate,
          updatedAt: updatedTask.updatedAt
        }
      },
      message: "Workflow task status updated successfully"
    })
  } catch (error) {
    console.error("Update workflow task status error:", error)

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
