import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { ActivityLogService } from "@/lib/services/activity-log.service"
import { updateProjectStatusBasedOnProgress } from "@/lib/utils/project-status-updater"

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const { status, progress } = body

    if (!status) {
      return NextResponse.json({ success: false, error: "Status is required" }, { status: 400 })
    }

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

    const updateData: any = { status }
    if (progress !== undefined) {
      updateData.progress = progress
    }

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
        project: {
          select: {
            id: true,
            name: true,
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
        action: "stage_status_updated",
        description: `Stage "${stage.title}" status changed to ${status}`,
        metadata: JSON.stringify({
          stageId: stage.id,
          stageName: stage.title,
          oldStatus: existingStage.status,
          newStatus: status,
          progress: progress,
        }),
      },
    })

    // Update project status based on overall progress after stage status/progress change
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
      message: "Stage status updated successfully",
    })
  } catch (error) {
    console.error("Update stage status error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}