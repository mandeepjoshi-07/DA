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
    const projectId = searchParams.get("projectId")

    const companyFilter: any = { companyId: user.companyId }

    if (projectId) {
      companyFilter.id = projectId
    }

    // Get projects with timeline data
    const projects = await prisma.project.findMany({
      where: companyFilter,
      include: {
        workflowStages: {
          select: {
            id: true,
            name: true,
            status: true,
            progress: true,
            order: true,
            startDate: true,
            endDate: true,
            createdAt: true,
            updatedAt: true,
          },
          orderBy: { order: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
    })

    const now = new Date()

    // Analyze timeline adherence
    const timelineAnalysis = projects.map((project) => {
      const stages = project.workflowStages || []
      const totalStages = stages.length
      const completedStages = stages.filter((s) => s.status === "completed" || s.progress === 100).length
      const averageProgress =
        stages.length > 0
          ? Math.round(stages.reduce((sum, stage) => sum + (stage.progress || 0), 0) / stages.length)
          : 0

      // Calculate delays
      let delayedStages = 0
      let totalDelayDays = 0

      stages.forEach((stage) => {
        if (stage.endDate) {
          const endDate = new Date(stage.endDate)
          if (endDate < now && stage.status !== "completed") {
            delayedStages += 1
            const delayDays = Math.floor((now.getTime() - endDate.getTime()) / (1000 * 60 * 60 * 24))
            totalDelayDays += delayDays
          }
        }
      })

      // Project end date analysis
      let projectDelay = 0
      if (project.endDate) {
        const endDate = new Date(project.endDate)
        if (endDate < now && project.status !== "completed") {
          projectDelay = Math.floor((now.getTime() - endDate.getTime()) / (1000 * 60 * 60 * 24))
        }
      }

      return {
        projectId: project.id,
        projectName: project.name,
        status: project.status,
        startDate: project.startDate,
        endDate: project.endDate,
        totalStages,
        completedStages,
        averageProgress,
        delayedStages,
        totalDelayDays: totalDelayDays > 0 ? totalDelayDays : 0,
        projectDelay,
        onSchedule: projectDelay === 0 && delayedStages === 0,
        stages: stages.map((s) => ({
          id: s.id,
          name: s.name,
          status: s.status,
          progress: s.progress,
          order: s.order,
          startDate: s.startDate,
          endDate: s.endDate,
          isDelayed: s.endDate ? new Date(s.endDate) < now && s.status !== "completed" : false,
        })),
      }
    })

    // Summary statistics
    const totalProjects = projects.length
    const onScheduleProjects = timelineAnalysis.filter((p) => p.onSchedule).length
    const delayedProjects = timelineAnalysis.filter((p) => !p.onSchedule).length
    const averageDelay = timelineAnalysis.length > 0
      ? Math.round(timelineAnalysis.reduce((sum, p) => sum + p.projectDelay, 0) / timelineAnalysis.length)
      : 0

    return NextResponse.json({
      success: true,
      data: {
        summary: {
          totalProjects,
          onScheduleProjects,
          delayedProjects,
          averageDelay,
        },
        projects: timelineAnalysis,
      },
    })
  } catch (error) {
    console.error("Get project timeline report error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

