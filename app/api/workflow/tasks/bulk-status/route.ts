import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { ActivityLogService } from "@/lib/services/activity-log.service"
import { updateProjectStatusBasedOnProgress } from "@/lib/utils/project-status-updater"

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)as any
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { taskIds, status } = body

    if (!taskIds || !Array.isArray(taskIds) || taskIds.length === 0) {
      return NextResponse.json({ success: false, error: "Task IDs array is required" }, { status: 400 })
    }

    if (!status) {
      return NextResponse.json({ success: false, error: "Status is required" }, { status: 400 })
    }

    // Verify all tasks belong to user's company
    const existingTasks = await prisma.workflowTask.findMany({
      where: {
        id: { in: taskIds },
        companyId: user.companyId,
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
        },
        assignedUser: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true
          }
        }
      },
    })

    if (existingTasks.length !== taskIds.length) {
      return NextResponse.json({ success: false, error: "Some tasks not found or unauthorized" }, { status: 404 })
    }

    // Update all tasks (set completedDate and endTime when marking completed)
    const now = new Date().toISOString()
    const updatePromises = taskIds.map(taskId =>
      prisma.workflowTask.update({
        where: { id: taskId },
        data: { 
          status, 
          ...(status === "completed" ? { 
            completedDate: now,
            endTime: now
          } : {}) 
        },
      })
    )

    await Promise.all(updatePromises)

    // Always recalculate stage progress after any status change
    const stageIds = Array.from(new Set(existingTasks.map((t) => t.stage?.id).filter(Boolean))) as string[]
    const nowDate = new Date()

    for (const stageId of stageIds) {
      const stage = await prisma.workflowStage.findFirst({
        where: { id: stageId, companyId: user.companyId },
        select: { id: true, startDate: true, endDate: true, status: true },
      })

      if (!stage) continue

      // Set start date if not set (only when moving to in_progress or completed)
      if (!stage.startDate && (status === "completed" || status === "in_progress")) {
        await prisma.workflowStage.update({
          where: { id: stageId },
          data: {
            startDate: nowDate,
            ...(stage.status === "pending" ? { status: "in_progress" } : {}),
          },
        })
      }

      // Recompute completion
      const [totalCount, completedCount] = await Promise.all([
        prisma.workflowTask.count({ where: { stageId, companyId: user.companyId } }),
        prisma.workflowTask.count({ where: { stageId, companyId: user.companyId, status: "completed" } }),
      ])

      if (totalCount > 0) {
        if (completedCount === totalCount) {
          await prisma.workflowStage.update({
            where: { id: stageId },
            data: { status: "completed", endDate: nowDate, progress: 100 },
          })
        } else {
          const progress = Math.round((completedCount / totalCount) * 100)
          // If stage was completed but a task moved back, revert to in_progress
          const stageStatus = stage.status === "completed" ? "in_progress" : stage.status
          await prisma.workflowStage.update({
            where: { id: stageId },
            data: { progress, status: stageStatus, endDate: null },
          })
        }
      }
    }

    // Send notifications and log activity for completed tasks
    if (status === "completed") {
      const projectId = existingTasks[0]?.stage?.project?.id
      const projectName = existingTasks[0]?.stage?.project?.name
      
      if (projectId && projectName) {
        try {
          // Get client IP and user agent for activity logging
          const forwarded = request.headers.get("x-forwarded-for")
          const ipAddress = forwarded ? forwarded.split(",")[0] : request.headers.get("x-real-ip") || "unknown"
          const userAgent = request.headers.get("user-agent") || "unknown"

          // Log comprehensive activity for bulk task completion
          await ActivityLogService.logActivity({
            userId: user.id,
            companyId: user.companyId!,
            action: "bulk_task_completed",
            description: `Admin ${user.firstName} ${user.lastName} marked ${taskIds.length} tasks as completed`,
            entityType: "project",
            entityId: projectId,
            metadata: {
              projectId,
              projectName,
              taskIds,
              taskCount: taskIds.length,
              completedBy: `${user.firstName} ${user.lastName}`,
              completedByRole: user.role,
              ipAddress,
              userAgent
            }
          })

          // Get all assigned workers for the completed tasks
          const assignedWorkers = existingTasks
            .filter(task => task.assignedUser)
            .map(task => task.assignedUser!)
            .filter((worker, index, self) => 
              index === self.findIndex(w => w.id === worker.id)
            )

          // Send notifications to assigned workers
          const workerNotificationPromises = assignedWorkers.map(async (worker) => {
            try {
              // Database notification
              await NotificationHelper.notifyUser(
                user.companyId!,
                worker.id,
                "Tasks Completed by Admin",
                `Admin ${user.firstName} ${user.lastName} has marked your assigned tasks as completed in project "${projectName}"`,
                "success",
                `/workers/projects/${projectId}`,
                {
                  projectId,
                  projectName,
                  taskIds,
                  taskCount: taskIds.length,
                  completedBy: `${user.firstName} ${user.lastName}`,
                  completedByRole: user.role,
                  action: "bulk_task_completed"
                }
              )

              console.log(`Notification sent to worker ${worker.firstName} ${worker.lastName} for bulk task completion`)
            } catch (error) {
              console.error(`Failed to send notification to worker ${worker.id}:`, error)
            }
          })

          // Send notifications to project managers and creators
          const project = existingTasks[0]?.stage?.project
          const managerNotificationPromises = []
          
          if (project?.projectManagerId && project.projectManagerId !== user.id) {
            managerNotificationPromises.push(
              NotificationHelper.notifyUser(
                user.companyId!,
                project.projectManagerId,
                "Tasks Completed",
                `${user.firstName} ${user.lastName} has marked ${taskIds.length} tasks as completed in project "${projectName}"`,
                "info",
                `/projects/${projectId}`,
                {
                  projectId,
                  projectName,
                  taskIds,
                  taskCount: taskIds.length,
                  completedBy: `${user.firstName} ${user.lastName}`,
                  completedByRole: user.role,
                  action: "bulk_task_completed"
                }
              )
            )
          }

          if (project?.createdById && project.createdById !== user.id && project.createdById !== project.projectManagerId) {
            managerNotificationPromises.push(
              NotificationHelper.notifyUser(
                user.companyId!,
                project.createdById,
                "Tasks Completed",
                `${user.firstName} ${user.lastName} has marked ${taskIds.length} tasks as completed in project "${projectName}"`,
                "info",
                `/projects/${projectId}`,
                {
                  projectId,
                  projectName,
                  taskIds,
                  taskCount: taskIds.length,
                  completedBy: `${user.firstName} ${user.lastName}`,
                  completedByRole: user.role,
                  action: "bulk_task_completed"
                }
              )
            )
          }

          // Send all notifications in parallel
          await Promise.allSettled([
            ...workerNotificationPromises,
            ...managerNotificationPromises
          ])

          console.log(`Bulk task completion notifications sent for ${taskIds.length} tasks in project ${projectName}`)
        } catch (error) {
          console.error("Error sending bulk task completion notifications:", error)
          // Don't fail the API call if notifications fail
        }
      }
    } else {
      // Create activity log for non-completion bulk updates
      const projectId = existingTasks[0]?.stage?.projectId
      if (projectId) {
        try {
          const forwarded = request.headers.get("x-forwarded-for")
          const ipAddress = forwarded ? forwarded.split(",")[0] : request.headers.get("x-real-ip") || "unknown"
          const userAgent = request.headers.get("user-agent") || "unknown"

          await ActivityLogService.logActivity({
            userId: user.id,
            companyId: user.companyId!,
            action: "bulk_task_status_updated",
            description: `Bulk updated ${taskIds.length} tasks to status: ${status}`,
            entityType: "project",
            entityId: projectId,
            metadata: {
              projectId,
              taskIds,
              newStatus: status,
              count: taskIds.length,
              updatedBy: `${user.firstName} ${user.lastName}`,
              updatedByRole: user.role,
              ipAddress,
              userAgent
            }
          })
        } catch (error) {
          console.error("Error logging bulk task status update activity:", error)
        }
      }
    }

    // Update project status based on overall progress for all affected projects
    try {
      const uniqueProjectIds = Array.from(
        new Set(
          existingTasks
            .map((t) => t.stage?.projectId || t.stage?.project?.id)
            .filter(Boolean)
        )
      ) as string[]

      // Update status for each unique project
      await Promise.all(
        uniqueProjectIds.map((projectId) =>
          updateProjectStatusBasedOnProgress(
            projectId,
            user.id,
            user.companyId as string
          ).catch((error) => {
            console.error(`Error updating project ${projectId} status:`, error)
            // Don't fail the bulk update if individual project status updates fail
          })
        )
      )
    } catch (error) {
      console.error("Error updating project statuses based on progress:", error)
      // Don't fail the bulk task update if project status updates fail
    }

    return NextResponse.json({
      success: true,
      message: `Successfully updated ${taskIds.length} tasks to ${status}`,
      data: { updatedCount: taskIds.length, status },
    })
  } catch (error) {
    console.error("Bulk update task status error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}