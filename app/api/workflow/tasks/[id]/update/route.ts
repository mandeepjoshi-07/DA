import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { updateWorkflowTaskSchema } from "@/lib/validations/workflow.validation"
import { NotificationService } from "@/lib/services/notification.service"

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await getAuthenticatedUser(request)as any
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = updateWorkflowTaskSchema.parse({ ...body, id: id })

    // Verify task belongs to user's company
    const existingTask = await prisma.workflowTask.findFirst({
      where: {
        id: id,
        companyId: user.companyId as any,
      },
      include: {
        stage: true,
      },
    })

    if (!existingTask) {
      return NextResponse.json({ success: false, error: "Workflow task not found" }, { status: 404 })
    }

    // Verify assignee if provided
    let assignee = null
    if (validatedData.assigneeId) {
      assignee = await prisma.user.findFirst({
        where: {
          id: validatedData.assigneeId,
          companyId: user.companyId,
          isActive: true,
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          fcmToken: true,
        },
      })

      if (!assignee) {
        return NextResponse.json({ success: false, error: "Invalid assignee selected" }, { status: 400 })
      }
    }

    const task = await prisma.workflowTask.update({
      where: { id: id },
      data: {
        title: validatedData.title,
        name: validatedData.title,
        description: validatedData.description,
        status: validatedData.status,
        priority: validatedData.priority,
        dueDate: validatedData.dueDate ? new Date(validatedData.dueDate) : null,
        assigneeId: validatedData.assigneeId,
      },
      include: {
        assignedUser: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        creator: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        stage: {
          select: {
            id: true,
            title: true,
            projectId: true,
            project: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    })

    // Create activity log
    await prisma.activityLog.create({
      data: {
        projectId: existingTask.stage.projectId,
        companyId: user.companyId!,
        userId: user.id,
        action: "task_updated",
        description: `Workflow task "${task.title}" was updated`,
        metadata: JSON.stringify({
          taskId: task.id,
          taskName: task.title,
          changes: validatedData,
        }),
      },
    })

    // Send push notification to assignee if task was assigned
    if (validatedData.assigneeId && assignee) {
      const isNewAssignment = existingTask.assigneeId !== validatedData.assigneeId
      
      if (isNewAssignment) {
        try {
          // Create notification in database
          await NotificationService.createNotification({
            companyId: user.companyId!,
            userId: assignee.id,
            title: "New Task Assignment",
            message: `You have been assigned a new task: "${task.title}"`,
            type: "info",
            actionUrl: `/tasks/${task.id}`,
            metadata: JSON.stringify({
              taskId: task.id,
              taskTitle: task.title,
              taskDescription: task.description,
              projectId: task.stage.projectId,
              projectName: task.stage.project.name,
              stageId: task.stage.id,
              stageTitle: task.stage.title,
              priority: task.priority,
              dueDate: task.dueDate,
              assignedBy: {
                id: user.id,
                name: `${user.firstName} ${user.lastName}`,
                email: user.email
              },
              assignedAt: new Date().toISOString(),
              action: "task_assigned"
            })
          })

          // Send push notification if FCM token is available
          if (assignee.fcmToken) {
            await NotificationService.sendToUser(assignee.id, {
              title: "New Task Assignment",
              body: `You have been assigned a new task: "${task.title}"`,
              data: {
                type: "task_assigned",
                taskId: task.id,
                projectId: task.stage.projectId,
                actionUrl: `/tasks/${task.id}`
              }
            })
          }

          console.log(`📱 Push notification sent to assignee ${assignee.email} for task ${task.id}`)
        } catch (notificationError) {
          console.error("Error sending notification to assignee:", notificationError)
          // Don't fail the main request if notification fails
        }
      }
    }

    return NextResponse.json({
      success: true,
      data: task,
      message: "Workflow task updated successfully",
    })
  } catch (error) {
    console.error("Update workflow task error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
