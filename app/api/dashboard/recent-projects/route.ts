import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

// GET method for fetching recent projects
export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const companyId = user.companyId
    const searchParams = request.nextUrl.searchParams
    const limit = parseInt(searchParams.get("limit") || "5")

    console.log('Dashboard Recent Projects API: Fetching recent projects for company:', companyId)

    // Get recent projects with related data
    const projects = await prisma.project.findMany({
      where: { companyId },
      include: {
        projectManager: {
          select: { firstName: true, lastName: true }
        },
        creator: {
          select: { firstName: true, lastName: true }
        }
      },
      orderBy: { updatedAt: 'desc' },
      take: limit
    })

    // Get workflow stages for progress calculation
    const projectIds = projects.map(p => p.id)
    const workflowStages = await prisma.workflowStage.findMany({
      where: { 
        companyId,
        projectId: { in: projectIds }
      },
      select: { projectId: true, progress: true, status: true }
    })

    const recentProjects = projects.map(p => {
      const projectStages = workflowStages.filter(ws => ws.projectId === p.id)
      const progress = projectStages.length > 0 
        ? projectStages.reduce((sum, stage) => sum + stage.progress, 0) / projectStages.length
        : 0

      return {
        id: p.id,
        name: p.name,
        client: p.clientName,
        status: p.status,
        manager: p.projectManager 
          ? `${p.projectManager.firstName} ${p.projectManager.lastName}`
          : "Unassigned",
        progress: Math.round(progress),
        startDate: p.startDate,
        endDate: p.endDate,
        priority: p.priority
      }
    })

    console.log('Dashboard Recent Projects API: Found', recentProjects.length, 'recent projects')

    return NextResponse.json({
      success: true,
      data: recentProjects,
      message: "Recent projects retrieved successfully"
    })

  } catch (error) {
    console.error("Dashboard Recent Projects API Error:", error)
    return NextResponse.json(
      { 
        success: false, 
        error: "Failed to fetch recent projects",
        message: "An error occurred while fetching recent projects"
      },
      { status: 500 }
    )
  }
}
