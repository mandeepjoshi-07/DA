import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { updateWorkflowStageSchema } from "@/lib/validations/workflow.validation"
import { updateProjectStatusBasedOnProgress } from "@/lib/utils/project-status-updater"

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
        companyId: user.companyId,
      },
    })

    if (!existingStage) {
      return NextResponse.json({ success: false, error: "Workflow stage not found" }, { status: 404 })
    }

    const stage = await prisma.workflowStage.update({
      where: { id: id },
      data: {
        title: validatedData.title,
        name: validatedData.title,
        description: validatedData.description,
        status: validatedData.status,
        progress: validatedData.progress,
        estimatedDuration: validatedData.estimatedDays,
        actualDuration: validatedData.actualDays,
        startDate: validatedData.startDate ? new Date(validatedData.startDate) : null,
        endDate: validatedData.endDate ? new Date(validatedData.endDate) : null,
        deliverables: validatedData.deliverables ? JSON.stringify(validatedData.deliverables) : null,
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
      message: "Workflow stage updated successfully",
    })
  } catch (error) {
    console.error("Update workflow stage error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
