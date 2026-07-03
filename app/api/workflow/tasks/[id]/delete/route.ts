import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await getAuthenticatedUser(request)as any
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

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
