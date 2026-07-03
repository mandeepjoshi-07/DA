import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthenticatedUser(request) as any
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    // Verify stage belongs to user's company
    const existingStage = await prisma.workflowStage.findFirst({
      where: {
        id: id,
        companyId: user.companyId as any,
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
