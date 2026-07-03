import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { createWorkflowTaskSchema } from "@/lib/validations/workflow.validation"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const stageId = searchParams.get("stageId")
    const projectId = searchParams.get("projectId")

    const whereClause: any = {
      companyId: user.companyId,
    }

    if (stageId) {
      whereClause.stageId = stageId
    }

    if (projectId) {
      whereClause.stage = {
        projectId: projectId,
      }
    }

    const tasks = await prisma.workflowTask.findMany({
      where: whereClause,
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
          },
        },
      },
      orderBy: [{ order: "asc" }, { createdAt: "asc" }],
    })

    return NextResponse.json({
      success: true,
      data: tasks,
    })
  } catch (error) {
    console.error("Get workflow tasks error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = createWorkflowTaskSchema.parse(body)

    // Verify stage belongs to user's company
    const stage = await prisma.workflowStage.findFirst({
      where: {
        id: validatedData.stageId,
      },
    })

    if (!stage) {
      return NextResponse.json({ success: false, error: "Workflow stage not found" }, { status: 404 })
    }

    // Verify assignee if provided
    if (validatedData.assigneeId) {
      const assignee = await prisma.user.findFirst({
        where: {
          id: validatedData.assigneeId,
          companyId: user.companyId,
          isActive: true,
        },
      })

      if (!assignee) {
        return NextResponse.json({ success: false, error: "Invalid assignee selected" }, { status: 400 })
      }
    }

    const task = await prisma.workflowTask.create({
      data: {
        stageId: validatedData.stageId,
        companyId: user.companyId!,
        title: validatedData.title,
        name: validatedData.title,
        description: validatedData.description,
        status: validatedData.status,
        priority: validatedData.priority,
        dueDate: validatedData.dueDate ? new Date(validatedData.dueDate) : null,
        assigneeId: validatedData.assigneeId,
        createdById: user.id,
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
          },
        },
      },
    })

    // Create activity log
    await prisma.activityLog.create({
      data: {
        projectId: stage.projectId,
        companyId: user.companyId!,
        userId: user.id,
        action: "task_created",
        description: `Task "${task.title}" was created in stage "${stage.title}"`,
        metadata: JSON.stringify({
          taskId: task.id,
          taskName: task.title,
          stageId: stage.id,
          stageName: stage.title,
          assigneeId: task.assigneeId,
        }),
      },
    })

    return NextResponse.json({
      success: true,
      data: task,
      message: "Workflow task created successfully",
    })
  } catch (error) {
    console.error("Create workflow task error:", error)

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
