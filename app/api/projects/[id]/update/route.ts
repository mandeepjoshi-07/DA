import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { ActivityLogService } from "@/lib/services/activity-log.service"
import { updateProjectSchema } from "@/lib/validations/project.validation"
import { updateProjectStatusBasedOnProgress } from "@/lib/utils/project-status-updater"
import { PREDEFINED_WORKFLOW_STAGES } from "@/lib/constants/work-stages"



export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params;

    const body = await request.json()
    
    // Skip Zod validation and use the body directly for partial updates
    // The API will only update the fields that are provided
    const validatedData = body as any

    // Check if project exists and belongs to user's company
    const existingProject = await prisma.project.findFirst({
      where: {
        id: id,
        companyId: user.companyId as any,
      },
      include: {
        workSessions: {
          select: {
            id: true,
          },
        },
      },
    })

    if (!existingProject) {
      return NextResponse.json({ success: false, error: "Project not found" }, { status: 404 })
    }

    // Check if project has work sessions and user is trying to update location
    const hasWorkSessions = existingProject.workSessions.length > 0
    
    // Helper function to compare numeric values (handles type conversion and floating point precision)
    const hasLocationChanged = (newVal: any, oldVal: any): boolean => {
      if (newVal === undefined) return false // Field not being updated
      if (newVal === null && oldVal === null) return false // Both null, no change
      if (newVal === null || oldVal === null) return true // One is null, other isn't
      
      // For numeric values (latitude, longitude, locationRadius), compare as numbers
      if (typeof newVal === 'number' || typeof oldVal === 'number' || !isNaN(Number(newVal)) || !isNaN(Number(oldVal))) {
        const newNum = Number(newVal)
        const oldNum = Number(oldVal)
        // Use small tolerance for floating point comparison (0.000001 degrees ≈ 0.1 meters)
        return Math.abs(newNum - oldNum) > 0.000001
      }
      
      // For string values, compare as strings
      return String(newVal).trim() !== String(oldVal || '').trim()
    }
    
    // Check if location fields are actually being changed
    const isUpdatingLocation = 
      hasLocationChanged(validatedData.latitude, existingProject.latitude) ||
      hasLocationChanged(validatedData.longitude, existingProject.longitude) ||
      hasLocationChanged(validatedData.locationAddress, existingProject.locationAddress) ||
      hasLocationChanged(validatedData.locationCity, existingProject.locationCity) ||
      hasLocationChanged(validatedData.locationState, existingProject.locationState) ||
      hasLocationChanged(validatedData.locationZip, existingProject.locationZip) ||
      hasLocationChanged(validatedData.landmark, (existingProject as any).landmark) ||
      hasLocationChanged(validatedData.locationRadius, existingProject.locationRadius)

    if (hasWorkSessions && isUpdatingLocation) {
      return NextResponse.json({ 
        success: false, 
        error: "Location cannot be updated because work sessions already exist for this project. Please contact an administrator if this change is necessary." 
      }, { status: 400 })
    }

    // Validate project manager if provided
    if (validatedData.projectManagerId) {
      const manager = await prisma.user.findFirst({
        where: {
          id: validatedData.projectManagerId,
          companyId: user.companyId,
          isActive: true,
          role: {
            in: ["owner", "admin", "manager"],
          },
        },
      })
    }

    // Extract hvacType before building updateData (handled via raw SQL to avoid Prisma schema issues)
    const requestedHvacType: string = validatedData.hvacType || "Duct"

    // Prepare update data — exclude hvacType (saved separately via raw SQL)
    const updateData: any = {}

    Object.entries(validatedData).forEach(([key, value]) => {
      if (value !== undefined && key !== "id" && key !== "hvacType") {
        if (key === "startDate" || key === "endDate") {
          updateData[key] = value ? new Date(value as any) : null
        } else {
          updateData[key] = value
        }
      }
    })

    // Update project
    const project = await prisma.project.update({
      where: { id: id },
      data: updateData,
      include: {
        projectManager: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            role: true,
          },
        },
        creator: {
          select: {
            id: true,
            lastName: true,
          },
        },
      },
    })

    // Save hvacType via raw SQL (works regardless of Prisma client regeneration state)
    await prisma.$executeRawUnsafe(
      `UPDATE \`projects\` SET \`hvacType\` = ? WHERE \`id\` = ?`,
      requestedHvacType,
      id
    )

    // Sync "Pipe Recommendation" stage based on hvacType
    const pipeStageTemplate = PREDEFINED_WORKFLOW_STAGES.find((s) => s.name === "Pipe Recommendation")!
    if (requestedHvacType !== "Duct") {
      // VRV / VRF / VRV+Duct → add Pipe Recommendation if missing
      const exists = await prisma.workflowStage.findFirst({
        where: { projectId: id, name: "Pipe Recommendation" },
      })
      if (!exists && pipeStageTemplate) {
        const newStage = await prisma.workflowStage.create({
          data: {
            projectId: id,
            companyId: user.companyId!,
            title: pipeStageTemplate.title,
            name: pipeStageTemplate.name,
            description: pipeStageTemplate.description,
            order: pipeStageTemplate.order,
            status: "pending",
            estimatedDuration: pipeStageTemplate.estimatedDuration,
            deliverables: JSON.stringify(pipeStageTemplate.deliverables),
            createdById: user.id,
          },
        })
        await prisma.workflowTask.createMany({
          data: [
            { stageId: newStage.id, companyId: user.companyId!, title: `${pipeStageTemplate.name} - Planning`, name: `${pipeStageTemplate.name} - Planning`, description: `Plan and prepare for ${pipeStageTemplate.name.toLowerCase()}`, priority: "medium", status: "pending", order: 1, createdById: user.id },
            { stageId: newStage.id, companyId: user.companyId!, title: `${pipeStageTemplate.name} - Execution`, name: `${pipeStageTemplate.name} - Execution`, description: `Execute ${pipeStageTemplate.name.toLowerCase()} activities`, priority: "high", status: "pending", order: 2, createdById: user.id },
            { stageId: newStage.id, companyId: user.companyId!, title: `${pipeStageTemplate.name} - Review`, name: `${pipeStageTemplate.name} - Review`, description: `Review and validate ${pipeStageTemplate.name.toLowerCase()} completion`, priority: "medium", status: "pending", order: 12, createdById: user.id },
          ],
        })
      }
    } else {
      // Duct → remove Pipe Recommendation if it has no completed tasks
      const pipeStage = await prisma.workflowStage.findFirst({
        where: { projectId: id, name: "Pipe Recommendation" },
        include: { tasks: { where: { status: "completed" }, select: { id: true } } },
      })
      if (pipeStage && pipeStage.tasks.length === 0 && pipeStage.status !== "completed") {
        await prisma.workflowStage.delete({ where: { id: pipeStage.id } })
      }
    }

    // Log activity
    try {
      const { ipAddress, userAgent } = ActivityLogService.extractRequestContext(request)
      
      await ActivityLogService.logActivity({
        userId: user.id,
        companyId: user.companyId!,
        action: "project_updated",
        description: `Updated project "${project.name}"`,
        entityType: "project",
        entityId: project.id,
        metadata: {
          projectName: project.name,
          projectId: project.id,
          updatedFields: Object.keys(validatedData).filter(key => key !== "id"),
          ipAddress,
          userAgent
        }
      })
    } catch (activityError) {
      console.error("Error logging project update activity:", activityError)
      // Don't fail the request if activity logging fails
    }

    // Send notifications about the project update
    try {
      // Check if project manager was changed
      const managerChanged = validatedData.projectManagerId && 
        validatedData.projectManagerId !== existingProject.projectManagerId

      // Notify about project update (notifies updater and team members)
      await NotificationHelper.notifyProjectAction(
        {
          companyId: user.companyId!,
          userId: user.id,
          userRole: user.role,
        },
        project.id,
        project.name,
        "updated",
        true // Notify team members
      )

      // Notify new project manager if assigned and different from updater
      // Note: We use notifyUser to avoid duplicate notifications since notifyProjectAction
      // would notify context.userId (updater) again
      if (managerChanged && project.projectManagerId && project.projectManagerId !== user.id) {
        await NotificationHelper.notifyUser(
          user.companyId!,
          project.projectManagerId,
          "Project Assignment",
          `You have been assigned as project manager for "${project.name}"`,
          "info",
          `/projects/${project.id}`,
          { projectId: project.id, action: "assigned", projectName: project.name }
        )
      }

      // Notify previous manager if changed and different from updater and new manager
      if (managerChanged && existingProject.projectManagerId && 
          existingProject.projectManagerId !== user.id &&
          existingProject.projectManagerId !== project.projectManagerId) {
        await NotificationHelper.notifyUser(
          user.companyId!,
          existingProject.projectManagerId,
          "Project Reassignment",
          `You have been removed as project manager from "${project.name}"`,
          "info",
          `/projects`,
          { projectId: project.id, action: "unassigned", projectName: project.name }
        )
      }
    } catch (notificationError) {
      console.error("Error sending project update notifications:", notificationError)
      // Don't fail the request if notifications fail
    }

    // Update project status based on overall progress after project update
    try {
      await updateProjectStatusBasedOnProgress(
        id,
        user.id,
        user.companyId as string
      )
    } catch (error) {
      console.error("Error updating project status based on progress:", error)
      // Don't fail the project update if status update fails
    }

    return NextResponse.json({
      success: true,
      data: project,
      message: "Project updated successfully",
    })
  } catch (error) {
    console.error("Update project error:", error)

    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
