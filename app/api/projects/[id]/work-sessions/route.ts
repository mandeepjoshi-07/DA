import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      )
    }

    const { id: projectId } = await params

    // Check if project exists and belongs to user's company
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        companyId: user.companyId!,
      },
      select: {
        id: true,
        name: true,
      },
    })

    if (!project) {
      return NextResponse.json(
        { success: false, error: "Project not found" },
        { status: 404 }
      )
    }

    // Get work session count
    const workSessionCount = await prisma.workSession.count({
      where: {
        projectId: projectId,
      },
    })

    return NextResponse.json({
      success: true,
      data: {
        projectId,
        projectName: project.name,
        hasWorkSessions: workSessionCount > 0,
        workSessionCount,
      },
    })
  } catch (error) {
    console.error("Error checking work sessions:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

