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
    const workerId = searchParams.get("workerId")

    const companyFilter = { companyId: user.companyId }

    const dateFilter: any = {}
    if (startDate) {
      dateFilter.gte = new Date(startDate)
    }
    if (endDate) {
      dateFilter.lte = new Date(endDate)
    }

    // Get workers
    const workersFilter: any = {
      ...companyFilter,
      isActive: true,
      role: {
        in: ["technician", "worker", "manager"],
      },
    }

    if (workerId) {
      workersFilter.id = workerId
    }

    const workers = await prisma.user.findMany({
      where: workersFilter,
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        createdAt: true,
      },
    })

    // Get work sessions for performance metrics
    const workSessions = await prisma.workSession.findMany({
      where: {
        ...companyFilter,
        workerId: workerId ? workerId : undefined,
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

    // Get workflow task completions
    const completedTasks = await prisma.workflowTask.findMany({
      where: {
        ...companyFilter,
        assigneeId: workerId ? workerId : undefined,
        status: "completed",
        ...(Object.keys(dateFilter).length > 0 && { completedDate: dateFilter }),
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
      },
    })

    // Calculate performance metrics for each worker
    const workerPerformance = workers.map((worker) => {
      const workerSessions = workSessions.filter((ws) => ws.workerId === worker.id)
      const workerTasks = completedTasks.filter((t) => t.assigneeId === worker.id)

      const totalHours = workerSessions.reduce((sum, ws) => sum + (ws.duration || 0), 0) / 60
      const sessionsCount = workerSessions.length
      const tasksCompleted = workerTasks.length
      const projectsWorkedOn = new Set(workerSessions.map((ws) => ws.projectId)).size

      // Calculate average session duration
      const averageSessionDuration =
        sessionsCount > 0 ? totalHours / sessionsCount : 0

      // Calculate tasks per hour
      const tasksPerHour = totalHours > 0 ? tasksCompleted / totalHours : 0

      return {
        workerId: worker.id,
        workerName: `${worker.firstName} ${worker.lastName}`,
        email: worker.email,
        role: worker.role,
        metrics: {
          totalHours: Math.round(totalHours * 100) / 100,
          sessionsCount,
          tasksCompleted,
          projectsWorkedOn,
          averageSessionDuration: Math.round(averageSessionDuration * 100) / 100,
          tasksPerHour: Math.round(tasksPerHour * 100) / 100,
        },
        recentSessions: workerSessions.slice(0, 5).map((ws) => ({
          id: ws.id,
          projectName: ws.project.name,
          checkInTime: ws.checkInTime,
          duration: ws.duration,
          workType: ws.workType,
        })),
      }
    })

    // Summary statistics
    const totalWorkers = workers.length
    const totalHours = workSessions.reduce((sum, ws) => sum + (ws.duration || 0), 0) / 60
    const totalTasksCompleted = completedTasks.length
    const averageHoursPerWorker = totalWorkers > 0 ? totalHours / totalWorkers : 0

    return NextResponse.json({
      success: true,
      data: {
        summary: {
          totalWorkers,
          totalHours: Math.round(totalHours * 100) / 100,
          totalTasksCompleted,
          averageHoursPerWorker: Math.round(averageHoursPerWorker * 100) / 100,
        },
        workerPerformance,
      },
    })
  } catch (error) {
    console.error("Get worker performance report error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

