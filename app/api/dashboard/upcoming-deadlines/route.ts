import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

// GET method for fetching upcoming deadlines
export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const companyId = user.companyId
    const searchParams = request.nextUrl.searchParams
    const limit = parseInt(searchParams.get("limit") || "5")

    console.log('Dashboard Upcoming Deadlines API: Fetching deadlines for company:', companyId)

    // Get upcoming deadlines from projects
    const projectDeadlines = await prisma.project.findMany({
      where: { 
        companyId,
        endDate: { not: null }
      },
      select: {
        id: true,
        name: true,
        endDate: true,
        priority: true
      },
      orderBy: { endDate: 'asc' },
      take: limit
    })

    // Get upcoming deadlines from workflow tasks
    const taskDeadlines = await prisma.workflowTask.findMany({
      where: { 
        companyId,
        dueDate: { not: null }
      },
      include: {
        stage: {
          select: { projectId: true }
        }
      },
      orderBy: { dueDate: 'asc' },
      take: limit
    })

    // Combine and format deadlines
    const allDeadlines = [
      ...projectDeadlines.map(p => ({
        id: p.id,
        title: p.name,
        dueDate: p.endDate!,
        type: 'project' as const,
        priority: p.priority
      })),
      ...taskDeadlines.map(t => ({
        id: t.id,
        title: t.title,
        dueDate: t.dueDate!,
        type: 'task' as const,
        priority: t.priority
      }))
    ]

    // Sort by due date and take the most urgent ones
    const upcomingDeadlines = allDeadlines
      .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
      .slice(0, limit)

    console.log('Dashboard Upcoming Deadlines API: Found', upcomingDeadlines.length, 'upcoming deadlines')

    return NextResponse.json({
      success: true,
      data: upcomingDeadlines,
      message: "Upcoming deadlines retrieved successfully"
    })

  } catch (error) {
    console.error("Dashboard Upcoming Deadlines API Error:", error)
    return NextResponse.json(
      { 
        success: false, 
        error: "Failed to fetch upcoming deadlines",
        message: "An error occurred while fetching upcoming deadlines"
      },
      { status: 500 }
    )
  }
}
