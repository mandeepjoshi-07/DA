import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { z } from "zod"
import { NotificationService } from "@/lib/services/notification.service"
import { ActivityLogService } from "@/lib/services/activity-log.service"

const updateTaskSchema = z.object({
  status: z.enum(["pending", "in_progress", "paused", "completed", "blocked"]).optional(),
  notes: z.string().optional(),
  workCompleted: z.string().optional(),
  completedDate: z.string().optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  totalDuration: z.number().optional()
})

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = await params
    const user = await getAuthenticatedWorker(request)
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    const body = await request.json()
    const validatedData = updateTaskSchema.parse(body)

    // Get task details to verify ownership
    const task = await prisma.workflowTask.findFirst({
      where: {
        id: id,
        assigneeId: user.id,
        companyId: user.companyId!
      },
      include: {
        stage: {
          include: {
            project: {
              select: {
                id: true,
                name: true,
                projectManagerId: true,
                createdById: true
              }
            }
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

    // Prepare update data
    const updateData: any = {
      updatedAt: new Date().toISOString()
    }

    if (validatedData.status) {
      updateData.status = validatedData.status
      
      // Set completed date if status is completed (in UTC)
      if (validatedData.status === "completed") {
        updateData.completedDate = new Date().toISOString()
        // Set end time when task is completed (in UTC)
        if (!validatedData.endTime) {
          updateData.endTime = new Date().toISOString()
        }
      }
      
      // Set start time when task starts (in UTC)
      if (validatedData.status === "in_progress" && !(task as any).startTime) {
        updateData.startTime = new Date().toISOString()
      }
    }

    if (validatedData.notes) {
      updateData.notes = validatedData.notes
    }

    if (validatedData.workCompleted) {
      updateData.workCompleted = validatedData.workCompleted
    }

    if (validatedData.completedDate) {
      // Ensure completedDate is stored in UTC format
      const completedDate = new Date(validatedData.completedDate)
      updateData.completedDate = completedDate.toISOString()
    }

    if (validatedData.startTime) {
      // Ensure startTime is stored in UTC format
      const startTime = new Date(validatedData.startTime)
      updateData.startTime = startTime.toISOString()
    }

    if (validatedData.endTime) {
      // Ensure endTime is stored in UTC format
      const endTime = new Date(validatedData.endTime)
      updateData.endTime = endTime.toISOString()
    }

    if (validatedData.totalDuration !== undefined) {
      updateData.totalDuration = validatedData.totalDuration
    }

    // Update the task
    const updatedTask = await prisma.workflowTask.update({
      where: { id: id },
      data: updateData,
      include: {
        stage: {
          include: {
            project: {
              select: {
                id: true,
                name: true,
                status: true,
                projectManagerId: true,
                createdById: true,
                locationAddress: true,
                locationCity: true,
                locationState: true,
                locationZip: true
              }
            }
          }
        }
      }
    })

    // Debug: Log current project status
    console.log(`📊 Current project status: "${updatedTask.stage.project.status}" for project: ${updatedTask.stage.project.name}`)
    console.log(`📊 Task status change: "${task.status}" -> "${validatedData.status}" for task: ${task.title}`)

    // Track if project status was updated
    let projectStatusUpdated = false
    let previousProjectStatus = updatedTask.stage.project.status

    // Update project status if task changes to in_progress and project is not already "In Progress" or "Completed"
    if (validatedData.status === "in_progress" &&
        updatedTask.stage.project.status !== "In Progress") {
      
      const previousStatus = updatedTask.stage.project.status
      console.log(`🔄 Updating project status from "${previousStatus}" to "In Progress" for task: ${task.title}`)
      
      try {
        await prisma.project.update({
          where: { id: updatedTask.stage.project.id },
          data: { status: "in_progress" }
        })
        
        projectStatusUpdated = true

        // Log project status update activity
        await prisma.activityLog.create({
          data: {
            action: "project_status_updated",
            description: `Project status updated from "${previousStatus}" to "In Progress" when task "${task.title}" started`,
            metadata: JSON.stringify({
              projectId: updatedTask.stage.project.id,
              previousStatus: previousStatus,
              newStatus: "in_progress",
              triggeredBy: "task_status_change",
              taskId: id,
              taskTitle: task.title,
              stageId: task.stage.id,
              stageName: task.stage.name
            }),
            projectId: updatedTask.stage.project.id,
            userId: user.id,
            companyId: user.companyId!
          }
        })

        console.log(`📊 Project ${updatedTask.stage.project.id} status updated to "In Progress" due to task ${id} starting`)

        // Send notifications about project status change
        const projectNotificationRecipients = [
          updatedTask.stage.project.projectManagerId,
          updatedTask.stage.project.createdById
        ].filter(Boolean)

        for (const recipientId of projectNotificationRecipients) {
          if (recipientId && recipientId !== user.id) {
            try {
              await NotificationService.sendToUser(recipientId, {
                title: "Project Status Updated",
                body: `Project "${updatedTask.stage.project.name}" is now In Progress - task "${task.title}" has started`,
                data: {
                  type: "project_status_updated",
                  actionUrl: `/projects/${updatedTask.stage.project.id}`,
                  projectId: updatedTask.stage.project.id,
                  projectName: updatedTask.stage.project.name,
                  previousStatus: "Pending",
                  newStatus: "In Progress",
                  triggeredBy: user.id,
                  triggeredByName: `${user.firstName} ${user.lastName}`,
                  taskId: id,
                  taskTitle: task.title,
                  updatedAt: new Date().toISOString()
                }
              })

              console.log(`📱 Project status notification sent to user ${recipientId}`)
            } catch (notificationError) {
              console.error("Failed to send project status notification:", notificationError)
            }
          }
        }
      } catch (projectUpdateError) {
        console.error("Failed to update project status:", projectUpdateError)
        // Continue with task update even if project update fails
      }
    }

    // Create activity log
    await prisma.activityLog.create({
      data: {
        action: "task_updated",
        description: `Task status updated to ${validatedData.status || 'modified'}`,
        metadata: JSON.stringify({
          taskId: id,
          previousStatus: task.status,
          newStatus: validatedData.status,
          updatedBy: user.id,
          notes: validatedData.notes,
          workCompleted: validatedData.workCompleted
        }),
        projectId: task.stage.project.id,
        userId: user.id,
        companyId: user.companyId!
      }
    })

    // Send push notifications to project manager and creator
    const notificationRecipients = [
      task.stage.project.projectManagerId,
      task.stage.project.createdById
    ].filter(Boolean)

    // Check if notes were added/updated
    const hasNotesUpdate = validatedData.notes && validatedData.notes.trim().length > 0
    const previousNotes = task.notes || ""
    const isNewNotes = !previousNotes || previousNotes.trim().length === 0

    for (const recipientId of notificationRecipients) {
      if (recipientId && recipientId !== user.id) {
        try {
          let notificationTitle = "Task Updated"
          let notificationBody = `Task "${task.title}" has been updated by ${user.firstName} ${user.lastName}`
          let notificationType = "task_update"

          // Special notification for notes addition
          if (hasNotesUpdate) {
            if (isNewNotes) {
              notificationTitle = "New Notes Added"
              notificationBody = `${user.firstName} ${user.lastName} added notes to task "${task.title}"`
              notificationType = "task_notes_added"
            } else {
              notificationTitle = "Task Notes Updated"
              notificationBody = `${user.firstName} ${user.lastName} updated notes for task "${task.title}"`
              notificationType = "task_notes_updated"
            }
          }

          // Send push notification (includes database logging)
          await NotificationService.sendToUser(recipientId, {
            title: notificationTitle,
            body: notificationBody,
            data: {
              type: notificationType,
              actionUrl: `/projects/${task.stage.project.id}`,
              taskId: id,
              projectId: task.stage.project.id,
              updatedBy: user.id,
              status: validatedData.status || task.status,
              projectName: task.stage.project.name,
              updatedAt: new Date().toISOString(),
              hasNotes: hasNotesUpdate as any,
              notesPreview: hasNotesUpdate ? validatedData?.notes?.substring(0, 100) + ((validatedData?.notes?.length || 0) > 100 ? '...' : '') : null as any
            }
          })

          // Also create detailed database notification for notes
          if (hasNotesUpdate) {
            await NotificationService.createNotification({
              companyId: user.companyId!,
              userId: recipientId,
              title: notificationTitle,
              message: notificationBody,
              type: "info",
              actionUrl: `/projects/${task.stage.project.id}`,
              metadata: JSON.stringify({
                taskId: id,
                taskTitle: task.title,
                projectId: task.stage.project.id,
                projectName: task.stage.project.name,
                stageId: task.stage.id,
                stageName: task.stage.name,
                updatedBy: {
                  id: user.id,
                  name: `${user.firstName} ${user.lastName}`,
                  email: user.email
                },
                notes: validatedData.notes,
                notesLength: (validatedData?.notes || "")?.length,
                isNewNotes: isNewNotes,
                updatedAt: new Date().toISOString(),
                action: notificationType
              })
            })
          }

          console.log(`📱 Push notification sent for task update to user ${recipientId} (${notificationType})`)
        } catch (notificationError) {
          console.error("Failed to send task update push notification:", notificationError)
          // Continue with other notifications even if one fails
        }
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        task: {
          id: updatedTask.id,
          title: updatedTask.title,
          description: updatedTask.description,
          status: updatedTask.status,
          priority: updatedTask.priority,
          dueDate: updatedTask.dueDate,
          completedDate: updatedTask.completedDate,
          notes: (updatedTask as any).notes,
          workCompleted: (updatedTask as any).workCompleted,
          startTime: (updatedTask as any).startTime,
          endTime: (updatedTask as any).endTime,
          totalDuration: (updatedTask as any).totalDuration,
          createdAt: updatedTask.createdAt,
          updatedAt: updatedTask.updatedAt,
          project: {
            id: updatedTask.stage.project.id,
            name: updatedTask.stage.project.name,
            status: updatedTask.stage.project.status,
            address: [
              updatedTask.stage.project.locationAddress,
              updatedTask.stage.project.locationCity,
              updatedTask.stage.project.locationState,
              updatedTask.stage.project.locationZip
            ].filter(Boolean).join(', ')
          },
          stage: {
            id: updatedTask.stage.id,
            name: updatedTask.stage.name,
            title: updatedTask.stage.title
          },
          projectStatusUpdate: {
            wasUpdated: projectStatusUpdated,
            previousStatus: previousProjectStatus,
            newStatus: projectStatusUpdated ? "In Progress" : updatedTask.stage.project.status
          }
        }
      }
    })

  } catch (error) {
    console.error("Task update error:", error)
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: error.errors[0].message },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
