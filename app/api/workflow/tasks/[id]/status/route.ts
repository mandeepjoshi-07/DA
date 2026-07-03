import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { ActivityLogService } from "@/lib/services/activity-log.service"
import { updateProjectStatusBasedOnProgress } from "@/lib/utils/project-status-updater"

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { id } = await params
    const user = await getAuthenticatedUser(request) as any
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { status, completedDate } = body

    if (!status) {
      return NextResponse.json({ success: false, error: "Status is required" }, { status: 400 })
    }

    // Verify task belongs to user's company
    const existingTask = await prisma.workflowTask.findFirst({
      where: {
        id: id,
        companyId: user.companyId,
      },
      include: {
        stage: true,
      },
    })

    if (!existingTask) {
      return NextResponse.json({ success: false, error: "Workflow task not found" }, { status: 404 })
    }

    const updateData: any = { status }
    const now = new Date().toISOString()

    // If moving to in_progress from a non-started state, set start time (in UTC)
    if (status === "in_progress" && !existingTask.completedDate) {
      updateData.startTime = now
    }

    // If moving to completed, set completedDate and endTime (in UTC)
    if (status === "completed") {
      updateData.completedDate = completedDate ? new Date(completedDate).toISOString() : now
      updateData.endTime = now
    }

    const task = await prisma.workflowTask.update({
      where: { id: id },
      data: updateData,
      include: {
        assignedUser: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        stage: {
          select: {
            id: true,
            title: true,
            projectId: true,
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
        action: "task_status_updated",
        description: `Task "${task.title}" status changed to ${status}`,
        metadata: JSON.stringify({
          taskId: task.id,
          taskName: task.title,
          oldStatus: existingTask.status,
          newStatus: status,
          completedDate: updateData.completedDate || null,
          endTime: updateData.endTime || null,
        }),
      },
    })

    // Send notifications for task completion
    if (status === "completed" && task.assignedUser) {
      try {
        // Get project details for notification
        const project = await prisma.project.findUnique({
          where: { id: existingTask.stage.projectId },
          select: { id: true, name: true, projectManagerId: true, createdById: true }
        })

        if (project) {
          // Notify the assigned worker
          await NotificationHelper.notifyUser(
            user.companyId!,
            task.assignedUser.id,
            "Task Completed by Admin",
            `Admin ${user.firstName} ${user.lastName} has marked your task "${task.title}" as completed in project "${project.name}"`,
            "success",
            `/workers/projects/${project.id}`,
            {
              projectId: project.id,
              projectName: project.name,
              taskId: task.id,
              taskName: task.title,
              completedBy: `${user.firstName} ${user.lastName}`,
              completedByRole: user.role,
              action: "task_completed"
            }
          )

          // Notify project managers
          const notificationPromises = []

          if (project.projectManagerId && project.projectManagerId !== user.id) {
            notificationPromises.push(
              NotificationHelper.notifyUser(
                user.companyId!,
                project.projectManagerId,
                "Task Completed",
                `${user.firstName} ${user.lastName} has marked task "${task.title}" as completed in project "${project.name}"`,
                "info",
                `/projects/${project.id}`,
                {
                  projectId: project.id,
                  projectName: project.name,
                  taskId: task.id,
                  taskName: task.title,
                  completedBy: `${user.firstName} ${user.lastName}`,
                  completedByRole: user.role,
                  action: "task_completed"
                }
              )
            )
          }

          if (project.createdById && project.createdById !== user.id && project.createdById !== project.projectManagerId) {
            notificationPromises.push(
              NotificationHelper.notifyUser(
                user.companyId!,
                project.createdById,
                "Task Completed",
                `${user.firstName} ${user.lastName} has marked task "${task.title}" as completed in project "${project.name}"`,
                "info",
                `/projects/${project.id}`,
                {
                  projectId: project.id,
                  projectName: project.name,
                  taskId: task.id,
                  taskName: task.title,
                  completedBy: `${user.firstName} ${user.lastName}`,
                  completedByRole: user.role,
                  action: "task_completed"
                }
              )
            )
          }

          await Promise.allSettled(notificationPromises)
          console.log(`Task completion notifications sent for task ${task.title} in project ${project.name}`)
        }
      } catch (error) {
        console.error("Error sending task completion notifications:", error)
        // Don't fail the API call if notifications fail
      }
    }

    // Update stage status based on task status change
    try {
      const stage = await prisma.workflowStage.findFirst({
        where: { id: task.stage.id, companyId: user.companyId },
        select: { id: true, startDate: true, endDate: true, status: true },
      })

      if (stage) {
        const now = new Date()

        // If task changes to in_progress, update stage status from pending to in_progress
        if (status === "in_progress") {
          const stageUpdates: any = {}
          
          // Set start date if not set
          if (!stage.startDate) {
            stageUpdates.startDate = now
          }
          
          // Update status from pending to in_progress
          if (stage.status === "pending") {
            stageUpdates.status = "in_progress"
          }
          
          // Apply updates if any
          if (Object.keys(stageUpdates).length > 0) {
            await prisma.workflowStage.update({
              where: { id: stage.id },
              data: stageUpdates,
            })
            console.log(`Stage ${stage.id} updated:`, stageUpdates)
          }
        }

        // Recalculate stage progress on every task status change
        const [totalCount, completedCount] = await Promise.all([
          prisma.workflowTask.count({ where: { stageId: stage.id, companyId: user.companyId } }),
          prisma.workflowTask.count({ where: { stageId: stage.id, companyId: user.companyId, status: "completed" } }),
        ])

        if (totalCount > 0) {
          if (completedCount === totalCount) {
            // All tasks completed — mark stage as completed
            await prisma.workflowStage.update({
              where: { id: stage.id },
              data: { status: "completed", endDate: now, progress: 100 },
            })
          } else {
            const progress = Math.round((completedCount / totalCount) * 100)
            // If stage was completed but a task moved back, revert stage status to in_progress
            const stageStatus = stage.status === "completed" ? "in_progress" : stage.status
            await prisma.workflowStage.update({
              where: { id: stage.id },
              data: { progress, status: stageStatus, endDate: null },
            })
          }
        }
      }
    } catch (error) {
      console.error("Error updating stage status:", error)
      // Don't fail the task update if stage status update fails
    }

    // Update project status based on overall progress after task status change
    try {
      await updateProjectStatusBasedOnProgress(
        existingTask.stage.projectId,
        user.id,
        user.companyId as string
      )
    } catch (error) {
      console.error("Error updating project status based on progress:", error)
      // Don't fail the task update if project status update fails
    }

    return NextResponse.json({
      success: true,
      data: task,
      message: "Task status updated successfully",
    })
  } catch (error) {
    console.error("Update task status error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}