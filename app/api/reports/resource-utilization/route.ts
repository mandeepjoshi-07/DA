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
    const startDate = searchParams.get("startDate")
    const endDate = searchParams.get("endDate")

    const companyFilter = { companyId: user.companyId }

    const dateFilter: any = {}
    if (startDate) {
      dateFilter.gte = new Date(startDate)
    }
    if (endDate) {
      dateFilter.lte = new Date(endDate)
    }

    // Get workers
    const workers = await prisma.user.findMany({
      where: {
        ...companyFilter,
        isActive: true,
        role: {
          in: ["technician", "worker", "manager"],
        },
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
      },
    })

    // Get work sessions
    const workSessions = await prisma.workSession.findMany({
      where: {
        ...companyFilter,
        ...(Object.keys(dateFilter).length > 0 && { checkInTime: dateFilter }),
        status: "completed",
      },
      include: {
        project: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    // Get workflow stage assignments
    const assignments = await prisma.workflowStageAssignment.findMany({
      where: {
        ...companyFilter,
        ...(Object.keys(dateFilter).length > 0 && { createdAt: dateFilter }),
      },
      include: {
        stage: {
          include: {
            project: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    })

    // Calculate worker utilization
    const workerUtilization = workers.map((worker) => {
      const workerSessions = workSessions.filter((ws) => ws.workerId === worker.id)
      const totalHours = workerSessions.reduce((sum, ws) => sum + (ws.duration || 0), 0) / 60 // Convert minutes to hours
      const workerAssignments = assignments.filter((a) => a.userId === worker.id)
      const assignedProjects = new Set(workerAssignments.map((a) => a.stage.projectId)).size

      return {
        workerId: worker.id,
        workerName: `${worker.firstName} ${worker.lastName}`,
        email: worker.email,
        role: worker.role,
        totalHours,
        sessionsCount: workerSessions.length,
        assignedProjects,
        utilizationRate: 0, // Can be calculated based on expected hours
      }
    })

    // Calculate project utilization
    const projectUtilization = workSessions.reduce((acc: any, session) => {
      const projectId = session.projectId
      const projectName = session.project.name

      if (!acc[projectId]) {
        acc[projectId] = {
          projectId,
          projectName,
          totalHours: 0,
          workerCount: new Set(),
          sessionsCount: 0,
        }
      }

      acc[projectId].totalHours += (session.duration || 0) / 60
      acc[projectId].workerCount.add(session.workerId)
      acc[projectId].sessionsCount += 1

      return acc
    }, {})

    // Format project utilization
    const projectUtilizationFormatted = Object.values(projectUtilization).map((proj: any) => ({
      ...proj,
      workerCount: proj.workerCount.size,
    }))

    // Summary
    const totalWorkers = workers.length
    const totalHours = workSessions.reduce((sum, ws) => sum + (ws.duration || 0), 0) / 60
    const averageHoursPerWorker = totalWorkers > 0 ? totalHours / totalWorkers : 0

    return NextResponse.json({
      success: true,
      data: {
        summary: {
          totalWorkers,
          totalHours,
          averageHoursPerWorker: Math.round(averageHoursPerWorker * 100) / 100,
          totalSessions: workSessions.length,
        },
        workerUtilization,
        projectUtilization: projectUtilizationFormatted,
      },
    })
  } catch (error) {
    console.error("Get resource utilization report error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

