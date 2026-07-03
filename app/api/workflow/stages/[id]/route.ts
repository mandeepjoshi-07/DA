import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { updateWorkflowStageSchema } from "@/lib/validations/workflow.validation"
import { updateProjectStatusBasedOnProgress } from "@/lib/utils/project-status-updater"

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const stage = await prisma.workflowStage.findFirst({
      where: {
        id: id,
        companyId: user.companyId || "",
      },
      include: {
        tasks: {
          include: {
            assignedUser: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
          orderBy: { order: "asc" },
        },
        creator: {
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
          },
        },
      },
    })

    if (!stage) {
      return NextResponse.json({ success: false, error: "Workflow stage not found" }, { status: 404 })
    }

    // Parse deliverables JSON string back to array
    const stageWithParsedDeliverables = {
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
    }

    return NextResponse.json({
      success: true,
      data: stageWithParsedDeliverables,
    })
  } catch (error) {
    console.error("Get workflow stage error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const validatedData = updateWorkflowStageSchema.parse({ ...body, id })

    // Verify stage belongs to user's company
    const existingStage = await prisma.workflowStage.findFirst({
      where: {
        id: id,
        companyId: user.companyId as string,
      },
    })

    if (!existingStage) {
      return NextResponse.json({ success: false, error: "Workflow stage not found" }, { status: 404 })
    }

    const updateData: any = {}
    if (validatedData.title !== undefined) {
      updateData.title = validatedData.title
      updateData.name = validatedData.title
    }
    if (validatedData.description !== undefined) updateData.description = validatedData.description
    if (validatedData.status !== undefined) updateData.status = validatedData.status
    if (validatedData.progress !== undefined) updateData.progress = validatedData.progress
    if (validatedData.estimatedDays !== undefined) updateData.estimatedDuration = validatedData.estimatedDays
    if (validatedData.actualDays !== undefined) updateData.actualDuration = validatedData.actualDays
    if (validatedData.startDate !== undefined) updateData.startDate = validatedData.startDate ? new Date(validatedData.startDate) : null
    if (validatedData.endDate !== undefined) updateData.endDate = validatedData.endDate ? new Date(validatedData.endDate) : null
    if (validatedData.deliverables !== undefined) updateData.deliverables = JSON.stringify(validatedData.deliverables)

    const stage = await prisma.workflowStage.update({
      where: { id: id },
      data: updateData,
      include: {
        tasks: {
          include: {
            assignedUser: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
          orderBy: { order: "asc" },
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

    // Create activity log
    await prisma.activityLog.create({
      data: {
        projectId: existingStage.projectId,
        companyId: user.companyId!,
        userId: user.id,
        action: "stage_updated",
        description: `Workflow stage "${stage.title}" was updated`,
        metadata: JSON.stringify({
          stageId: stage.id,
          stageName: stage.title,
          changes: validatedData,
        }),
      },
    })

    // Update project status based on overall progress after stage update
    try {
      await updateProjectStatusBasedOnProgress(
        existingStage.projectId,
        user.id,
        user.companyId as string
      )
    } catch (error) {
      console.error("Error updating project status based on progress:", error)
      // Don't fail the stage update if project status update fails
    }

    return NextResponse.json({
      success: true,
      data: stage,
      message: "Workflow stage updated successfully",
    })
  } catch (error) {
    console.error("Update workflow stage error:", error)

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

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { id } = await params
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Verify stage belongs to user's company
    const existingStage = await prisma.workflowStage.findFirst({
      where: {
        id: id,
        companyId: user.companyId as string,
      },
    })

    if (!existingStage) {
      return NextResponse.json({ success: false, error: "Workflow stage not found" }, { status: 404 })
    }

    await prisma.workflowStage.delete({
      where: { id: id },
    })

    // Create activity log
    await prisma.activityLog.create({
      data: {
        projectId: existingStage.projectId,
        companyId: user.companyId!,
        userId: user.id,
        action: "stage_deleted",
        description: `Workflow stage "${existingStage.title}" was deleted`,
        metadata: JSON.stringify({
          stageId: existingStage.id,
          stageName: existingStage.title,
        }),
      },
    })

    return NextResponse.json({
      success: true,
      message: "Workflow stage deleted successfully",
    })
  } catch (error) {
    console.error("Delete workflow stage error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
