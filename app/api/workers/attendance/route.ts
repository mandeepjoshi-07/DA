import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    if (user.role !== "worker") {
      return NextResponse.json(
        { success: false, error: "Worker access required" },
        { status: 403 }
      )
    }

    const { searchParams } = new URL(request.url)
    const startDate = searchParams.get("startDate") || new Date().toISOString().split('T')[0]
    const endDate = searchParams.get("endDate") || new Date().toISOString().split('T')[0]

    // Get attendance data for the date range
    const attendanceData = await (prisma as any).workSession.findMany({
      where: {
        workerId: user.id,
        checkInTime: {
          gte: new Date(startDate),
          lte: new Date(endDate + 'T23:59:59.999Z')
        }
      },
      include: {
        project: {
          select: {
            id: true,
            name: true,
            locationAddress: true,
            locationCity: true,
            locationState: true
          }
        }
      },
      orderBy: {
        checkInTime: "desc"
      }
    })

    // Group by date
    const attendanceByDate = attendanceData.reduce((acc: any, session: any) => {
      const date = session.checkInTime.toISOString().split('T')[0]
      if (!acc[date]) {
        acc[date] = {
          date,
          sessions: [],
          totalDuration: 0,
          projectCount: 0
        }
      }
      acc[date].sessions.push(session)
      acc[date].totalDuration += session.duration || 0
      acc[date].projectCount = new Set(acc[date].sessions.map((s: any) => s.projectId)).size
      return acc
    }, {} as Record<string, any>)

    // Calculate summary statistics
    const totalSessions = attendanceData.length
    const totalDuration = attendanceData.reduce((sum: number, session: any) => sum + (session.duration || 0), 0)
    const averageDuration = totalSessions > 0 ? Math.round(totalDuration / totalSessions) : 0
    const uniqueProjects = new Set(attendanceData.map((s: any) => s.projectId)).size
    const completedSessions = attendanceData.filter((s: any) => s.status === 'completed').length

    // Get current active session
    const activeSession = await (prisma as any).workSession.findFirst({
      where: {
        workerId: user.id,
        status: "active"
      },
      include: {
        project: {
          select: {
            id: true,
            name: true,
            locationAddress: true,
            locationCity: true,
            locationState: true
          }
        }
      }
    })

    return NextResponse.json({
      success: true,
      data: {
        summary: {
          totalSessions,
          totalDuration,
          averageDuration,
          uniqueProjects,
          completedSessions,
          completionRate: totalSessions > 0 ? Math.round((completedSessions / totalSessions) * 100) : 0
        },
        activeSession: activeSession ? {
          id: activeSession.id,
          projectId: activeSession.projectId,
          projectName: activeSession.project.name,
          projectAddress: [
            activeSession.project.locationAddress,
            activeSession.project.locationCity,
            activeSession.project.locationState
          ].filter(Boolean).join(", "),
          checkInTime: activeSession.checkInTime,
          workType: activeSession.workType,
          currentDuration: Math.round((new Date().getTime() - activeSession.checkInTime.getTime()) / (1000 * 60))
        } : null,
        attendanceByDate: Object.values(attendanceByDate).sort((a: any, b: any) => 
          new Date(b.date).getTime() - new Date(a.date).getTime()
        ),
        dateRange: {
          startDate,
          endDate
        }
      }
    })
  } catch (error) {
    console.error("Get attendance error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
