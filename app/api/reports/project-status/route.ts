import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const status = searchParams.get("status")
    const startDate = searchParams.get("startDate")
    const endDate = searchParams.get("endDate")

    const companyFilter: any = { companyId: user.companyId }

    if (status && status !== "all") {
      companyFilter.status = status
    }

    // Add date filtering if provided
    if (startDate || endDate) {
      const dateFilter: any = {}
      if (startDate) {
        dateFilter.gte = new Date(`${startDate}T00:00:00.000Z`)
      }
      if (endDate) {
        dateFilter.lte = new Date(`${endDate}T23:59:59.999Z`)
      }
      if (Object.keys(dateFilter).length > 0) {
        companyFilter.createdAt = dateFilter
      }
    }

    // Get projects with workflow stages
    const projects = await prisma.project.findMany({
      where: companyFilter,
      include: {
        projectManager: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        workflowStages: {
          select: {
            id: true,
            name: true,
            status: true,
            progress: true,
            order: true,
          },
          orderBy: { order: "asc" },
        },
        client: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    })

    // Status label mapping
    const statusLabelMap: Record<string, string> = {
      in_progress: "In Progress",
      "In Progress": "In Progress",
      active: "Active",
      Active: "Active",
      completed: "Completed",
      Completed: "Completed",
      on_hold: "On Hold",
      "On Hold": "On Hold",
      pending: "Pending",
      Pending: "Pending",
      cancelled: "Cancelled",
      Cancelled: "Cancelled",
      draft: "Draft",
      Draft: "Draft",
    }

    // Group by status
    const byStatus = projects.reduce((acc: any, project) => {
      const status = project.status || "Unknown"
      if (!acc[status]) {
        acc[status] = { status, count: 0, projects: [] }
      }
      acc[status].count += 1

      acc[status].projects.push({
        name: project.name,
        status: statusLabelMap[project.status || ""] || project.status || "Unknown",
        priority: project.priority || "N/A",
        budget: project.budget ? Number(project.budget) : null,
        startDate: project.startDate,
        endDate: project.endDate,
        manager: project.projectManager
          ? `${project.projectManager.firstName || ""} ${project.projectManager.lastName || ""}`.trim() || "N/A"
          : "N/A",
        client: project.client?.name || "N/A",
        progress: project.workflowStages.length > 0
          ? Math.round(
              project.workflowStages.reduce((sum, stage) => sum + (stage.progress || 0), 0) /
                project.workflowStages.length
            )
          : 0,
      })
      return acc
    }, {})

    // Calculate overall stats
    const totalProjects = projects.length
    const activeProjects = projects.filter(
      (p) =>
        p.status === "in_progress" ||
        p.status === "In Progress" ||
        p.status === "Active" ||
        p.status === "active"
    ).length
    const completedProjects = projects.filter(
      (p) => p.status === "completed" || p.status === "Completed"
    ).length

    return NextResponse.json({
      success: true,
      data: {
        summary: {
          totalProjects,
          activeProjects,
          completedProjects
        },
        byStatus: Object.values(byStatus).map((statusGroup: any) => ({
          ...statusGroup,
          status: statusLabelMap[statusGroup.status] || statusGroup.status,
        })),
        projects: projects.map((p) => {
          // Calculate progress more accurately
          let progress = 0
          if (p.workflowStages.length > 0) {
            const totalProgress = p.workflowStages.reduce((sum, stage) => sum + (stage.progress || 0), 0)
            const averageProgress = totalProgress / p.workflowStages.length
            // Round to nearest integer, but ensure it's between 0 and 100
            progress = Math.max(0, Math.min(100, Math.round(averageProgress)))
          }

          return {
            name: p.name || "Unnamed Project",
            status: statusLabelMap[p.status || ""] || p.status || "Unknown",
            priority: p.priority || "N/A",
            budget: p.budget ? Number(p.budget) : null,
            startDate: p.startDate,
            endDate: p.endDate,
            manager: p.projectManager
              ? `${p.projectManager.firstName || ""} ${p.projectManager.lastName || ""}`.trim() || "N/A"
              : "N/A",
            client: p.client?.name || "N/A",
            progress,
          }
        }),
      },
    })
  } catch (error) {
    console.error("Get project status report error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

