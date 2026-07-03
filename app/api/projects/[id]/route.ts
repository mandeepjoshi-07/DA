import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { updateProjectSchema } from "@/lib/validations/project.validation"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { updateProjectStatusBasedOnProgress } from "@/lib/utils/project-status-updater"
import { PREDEFINED_WORKFLOW_STAGES } from "@/lib/constants/work-stages"

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getAuthenticatedUser(request)
    const { id } = await params;
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const project = await prisma.project.findFirst({
      where: {
        id: id
      },
      include: {
        projectManager: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            role: true,
            phone: true,
          },
        },
        creator: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        company: {
          select: {
            id: true,
            name: true,
            unitSystem: true,
          },
        },
        workflowStages: { // ✅ Include workflow stages
          orderBy: { order: 'asc' },
          include: {
            tasks: {
              include: {
                assignedUser: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    email: true,
                    role: true
                  }
                }
              }
            },
            assignments: {
              include: {
                user: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    email: true,
                    role: true
                  }
                }
              }
            }
          },
        },
      },
    })

    if (!project) {
      return NextResponse.json({ success: false, error: "Project not found" }, { status: 404 })
    }

    // Update project status based on overall progress (check and update if needed)
    try {
      await updateProjectStatusBasedOnProgress(
        id,
        user.id,
        user.companyId as string
      )
      // Re-fetch project to get updated status if it was changed
      const updatedProject = await prisma.project.findFirst({
        where: { id: id },
        select: { status: true },
      })
      if (updatedProject && updatedProject.status !== project.status) {
        project.status = updatedProject.status
      }
    } catch (error) {
      console.error("Error updating project status based on progress:", error)
      // Don't fail the request if status update fails
    }

    // Parse deliverables JSON strings back to arrays for workflow stages
    const projectWithParsedDeliverables = {
      ...project,
      workflowStages: project.workflowStages.map(stage => ({
        ...stage,
        deliverables: stage.deliverables ? (() => {
          try {
            if (Array.isArray(stage.deliverables)) return stage.deliverables
            if (typeof stage.deliverables === 'string') return JSON.parse(stage.deliverables)
            return null
          } catch (error) {
            console.warn('Failed to parse deliverables:', stage.deliverables, error)
            return [stage.deliverables]
          }
        })() : null,
      })),
      managerName: project.projectManager
        ? `${project.projectManager.firstName} ${project.projectManager.lastName}`
        : null,
      creatorName: `${project.creator.firstName} ${project.creator.lastName}`,
      companyName: project.company.name,
      // Lock the unit system to the project's own stored value.
      // If not yet set, resolve from company now and persist it so future
      // settings changes on the company/settings page never affect this project.
      unitSystem: (() => {
        const resolved = (project as any).unitSystem || project.company.unitSystem || 'Imperial'
        // Persist back to DB if project had no unitSystem stored yet (fire-and-forget)
        if (!(project as any).unitSystem) {
          prisma.project.update({ where: { id }, data: { unitSystem: resolved } }).catch(() => {})
        }
        return resolved
      })(),
    }

    return NextResponse.json({
      success: true,
      data: projectWithParsedDeliverables,
    })
  } catch (error) {
    console.error("Get project error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params;

    const body = await request.json()
    const validatedData = updateProjectSchema.parse(body)

    // Check if project exists and belongs to user's company
    const existingProject = await prisma.project.findFirst({
      where: {
        id: id,
        companyId: user.companyId as any,
      },
    })

    if (!existingProject) {
      return NextResponse.json({ success: false, error: "Project not found" }, { status: 404 })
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

      if (!manager) {
        return NextResponse.json({ success: false, error: "Invalid project manager selected" }, { status: 400 })
      }
    }

    // Prepare update data — exclude hvacType from Prisma update (handled via raw SQL below)
    const requestedHvacType: string = (validatedData as any).hvacType || "Duct"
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
            firstName: true,
            lastName: true,
          },
        },
      },
    })

    // Save hvacType via raw SQL (works even if Prisma client hasn't been regenerated)
    await prisma.$executeRawUnsafe(
      `UPDATE \`projects\` SET \`hvacType\` = ? WHERE \`id\` = ?`,
      requestedHvacType,
      id
    )

    // Sync "Pipe Recommendation" stage based on hvacType in the current request
    console.error("[HvacSync] requestedHvacType:", requestedHvacType)

    const pipeStageTemplate = PREDEFINED_WORKFLOW_STAGES.find((s) => s.name === "Pipe Recommendation")!

    if (requestedHvacType !== "Duct") {
      // VRV / VRF / VRV+Duct: ensure Pipe Recommendation stage exists
      const exists = await prisma.workflowStage.findFirst({
        where: { projectId: id, name: "Pipe Recommendation" },
      })
      console.error("[HvacSync] pipeStageExists:", !!exists)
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
        console.error("[HvacSync] Pipe Recommendation stage created:", newStage.id)
      }
    } else {
      // Duct: remove Pipe Recommendation stage if it has no completed tasks
      const pipeStage = await prisma.workflowStage.findFirst({
        where: { projectId: id, name: "Pipe Recommendation" },
        include: { tasks: { where: { status: "completed" }, select: { id: true } } },
      })
      if (pipeStage && pipeStage.tasks.length === 0 && pipeStage.status !== "completed") {
        await prisma.workflowStage.delete({ where: { id: pipeStage.id } })
        console.error("[HvacSync] Pipe Recommendation stage removed")
      }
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

    if (error instanceof Error && error.name === "ZodError") {
      const zodError = error as any
      return NextResponse.json(
        {
          success: false,
          error: zodError.errors[0]?.message || "Validation error",
          errors: zodError.errors,
        },
        { status: 400 },
      )
    }

    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    // Check if project exists and belongs to user's company
    const existingProject = await prisma.project.findFirst({
      where: {
        id: id,
        companyId: user.companyId as any,
      },
    })

    if (!existingProject) {
      return NextResponse.json({ success: false, error: "Project not found" }, { status: 404 })
    }

    // Delete project (cascade will handle related records)
    await prisma.project.delete({
      where: { id: id },
    })

    // Send notifications about the project deletion
    try {
      await NotificationHelper.notifyProjectAction(
        {
          companyId: user.companyId!,
          userId: user.id,
          userRole: user.role,
        },
        existingProject.id,
        existingProject.name,
        "deleted",
        true // Notify team members
      )
    } catch (notificationError) {
      console.error("Error sending project deletion notifications:", notificationError)
      // Don't fail the request if notifications fail
    }

    return NextResponse.json({
      success: true,
      message: "Project deleted successfully",
    })
  } catch (error) {
    console.error("Delete project error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

// Server-compat: alias PUT as POST for proxies that block PUT
export { PUT as POST }
