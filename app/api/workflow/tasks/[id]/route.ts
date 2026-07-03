import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { updateWorkflowTaskSchema } from "@/lib/validations/workflow.validation"

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthenticatedUser(request)as any
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const task = await prisma.workflowTask.findFirst({
      where: {
        id,
        companyId: user.companyId,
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

    if (!task) {
      return NextResponse.json({ success: false, error: "Workflow task not found" }, { status: 404 })
    }

    return NextResponse.json({
      success: true,
      data: task,
    })
  } catch (error) {
    console.error("Get workflow task error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthenticatedUser(request)as any
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const validatedData = updateWorkflowTaskSchema.parse({ ...body, id })

    // Verify task belongs to user's company
    const existingTask = await prisma.workflowTask.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
      include: {
        stage: true,
      },
    })

    if (!existingTask) {
      return NextResponse.json({ success: false, error: "Workflow task not found" }, { status: 404 })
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

    const task = await prisma.workflowTask.update({
      where: { id },
      data: {
        ...(validatedData.title !== undefined && { title: validatedData.title, name: validatedData.title }),
        ...(validatedData.description !== undefined && { description: validatedData.description }),
        ...(validatedData.status !== undefined && { status: validatedData.status }),
        ...(validatedData.priority !== undefined && { priority: validatedData.priority }),
        ...(validatedData.dueDate !== undefined && {
          dueDate: validatedData.dueDate ? new Date(validatedData.dueDate) : null,
        }),
        ...(validatedData.assigneeId !== undefined && { assigneeId: validatedData.assigneeId }),
        ...(validatedData.hvacSummary !== undefined && { hvacSummary: validatedData.hvacSummary }),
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
        projectId: existingTask.stage.projectId,
        companyId: user.companyId!,
        userId: user.id,
        action: "task_updated",
        description: `Task "${task.title}" was updated`,
        metadata: JSON.stringify({
          taskId: task.id,
          taskName: task.title,
          stageId: existingTask.stageId,
          stageName: existingTask.stage.title,
          changes: validatedData,
        }),
      },
    })

    return NextResponse.json({
      success: true,
      data: task,
      message: "Workflow task updated successfully",
    })
  } catch (error) {
    console.error("Update workflow task error:", error)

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
    const user = await getAuthenticatedUser(request)as any
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    // Verify task belongs to user's company
    const existingTask = await prisma.workflowTask.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
      include: {
        stage: true,
      },
    })

    if (!existingTask) {
      return NextResponse.json({ success: false, error: "Workflow task not found" }, { status: 404 })
    }

    await prisma.workflowTask.delete({
      where: { id },
    })

    // Create activity log
    await prisma.activityLog.create({
      data: {
        projectId: existingTask.stage.projectId,
        companyId: user.companyId!,
        userId: user.id,
        action: "task_deleted",
        description: `Task "${existingTask.title}" was deleted`,
        metadata: JSON.stringify({
          taskId: existingTask.id,
          taskName: existingTask.title,
          stageId: existingTask.stageId,
          stageName: existingTask.stage.title,
        }),
      },
    })

    return NextResponse.json({
      success: true,
      message: "Workflow task deleted successfully",
    })
  } catch (error) {
    console.error("Delete workflow task error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

// Server-compat: alias PUT as POST for proxies that block PUT
export { PUT as POST }
