import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Authenticate user
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      )
    }

    const projectId = params.id
    const body = await request.json()
    const { status, endDate } = body

    // Validate required fields
    if (!status) {
      return NextResponse.json(
        { success: false, error: "Status is required" },
        { status: 400 }
      )
    }

    // Check if project exists and user has access
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: {
        creator: true,
        projectManager: true,
      },
    })

    if (!project) {
      return NextResponse.json(
        { success: false, error: "Project not found" },
        { status: 404 }
      )
    }

    // Check if user has permission to update this project
    const isCreator = project.creator.id === user.id
    const isProjectManager = project.projectManager?.id === user.id
    const isAdmin = user.role === "admin" || user.role === "super_admin"

    if (!isCreator && !isProjectManager && !isAdmin) {
      return NextResponse.json(
        { success: false, error: "Access denied" },
        { status: 403 }
      )
    }

    // Update project status
    const updatedProject = await prisma.project.update({
      where: { id: projectId },
      data: {
        status,
        ...(endDate && { endDate }),
        updatedAt: new Date(),
      },
    })

    // Log the activity
    try {
      await prisma.activityLog.create({
        data: {
          action: "PROJECT_STATUS_UPDATE",
          description: `Project status updated to ${status}`,
          metadata: JSON.stringify({
            previousStatus: project.status,
            newStatus: status,
            endDate,
          }),
          projectId: projectId,
          userId: user.id,
        } as any,
      })
    } catch (activityError) {
      // Don't fail the main operation if activity logging fails
      console.error("Failed to log activity:", activityError)
    }

    return NextResponse.json({
      success: true,
      message: "Project status updated successfully",
      data: {
        id: updatedProject.id,
        status: updatedProject.status,
        endDate: updatedProject.endDate,
        updatedAt: updatedProject.updatedAt,
      },
    })
  } catch (error) {
    console.error("Error updating project status:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
