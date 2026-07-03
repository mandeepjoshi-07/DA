import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; stageId: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    const { id: projectId, stageId } = await params
    const body = await request.json()
    const { action, notes } = body

    if (action !== 'update') {
      return NextResponse.json(
        { success: false, message: "Invalid action. Must be 'update'" },
        { status: 400 }
      )
    }

    // Verify the project exists and user has access
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        companyId: user.companyId!,
      },
    })

    if (!project) {
      return NextResponse.json(
        { success: false, message: "Project not found" },
        { status: 404 }
      )
    }

    // Update the workflow stage notes
    const updatedStage = await prisma.workflowStage.update({
      where: {
        id: stageId,
        projectId: projectId,
      },
      data: {
        notes: notes || null,
      },
    })

    return NextResponse.json({
      success: true,
      data: updatedStage,
      message: "Stage notes updated successfully",
    })
  } catch (error) {
    console.error("Error updating stage notes:", error)
    return NextResponse.json(
      { success: false, message: "Failed to update stage notes" },
      { status: 500 }
    )
  }
}
