import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { createWorkflowStageSchema } from "@/lib/validations/workflow.validation"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)as any
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const projectId = searchParams.get("projectId")

    if (!projectId) {
      return NextResponse.json({ success: false, error: "Project ID is required" }, { status: 400 })
    }

    const stages = await prisma.workflowStage.findMany({
      where: {
        projectId: projectId,
        companyId: user.companyId,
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
      },
      orderBy: { order: "asc" },
    })

    // Parse deliverables JSON strings back to arrays
    const stagesWithParsedDeliverables = stages.map(stage => ({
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
    }))

    return NextResponse.json({
      success: true,
      data: stagesWithParsedDeliverables,
    })
  } catch (error) {
    console.error("Get workflow stages error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)as any
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = createWorkflowStageSchema.parse(body)as any

    // Verify project belongs to user's company
    const project = await prisma.project.findFirst({
      where: {
        id: validatedData.projectId,
        companyId: user.companyId,
      },
    })

    if (!project) {
      return NextResponse.json({ success: false, error: "Project not found" }, { status: 404 })
    }

    const stage = await prisma.workflowStage.create({
      data: {
        projectId: validatedData.projectId,
        companyId: user.companyId!,
        title: validatedData.title,
        name: validatedData.title,
        description: validatedData.description,
        status: validatedData.status,
        progress: validatedData.progress,
        order: validatedData.order,
        estimatedDuration: validatedData.estimatedDays,
        startDate: validatedData.startDate ? new Date(validatedData.startDate) : null,
        endDate: validatedData.endDate ? new Date(validatedData.endDate) : null,
        dependencies: validatedData.dependencies,
        deliverables: validatedData.deliverables ? JSON.stringify(validatedData.deliverables) : null,
        createdById: user.id,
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
      },
    })

    // Create activity log
    await prisma.activityLog.create({
      data: {
        projectId: validatedData.projectId,
        companyId: user.companyId!,
        userId: user.id,
        action: "stage_created",
        description: `Workflow stage "${stage.title}" was created`,
        entityType: "stage",
        entityId: stage.id,
        metadata: JSON.stringify({
          stageId: stage.id,
          stageName: stage.title,
        }),
      },
    })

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
      message: "Workflow stage created successfully",
    })
  } catch (error) {
    console.error("Create workflow stage error:", error)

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
