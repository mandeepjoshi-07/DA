import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"

// Helper function to convert BigInt to Number recursively
const convertBigIntToNumber = (obj: any): any => {
  if (obj === null || obj === undefined) {
    return obj
  }
  
  if (typeof obj === 'bigint') {
    return Number(obj)
  }
  
  if (Array.isArray(obj)) {
    return obj.map(convertBigIntToNumber)
  }
  
  if (typeof obj === 'object') {
    const converted: any = {}
    for (const [key, value] of Object.entries(obj)) {
      converted[key] = convertBigIntToNumber(value)
    }
    return converted
  }
  
  return obj
}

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
    const period = searchParams.get("period") || "week" // week, month, year
    const projectId = searchParams.get("projectId")

    // Calculate date range based on period
    const now = new Date()
    let startDate: Date
    let endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59)

    switch (period) {
      case "week":
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
        break
      case "month":
        startDate = new Date(now.getFullYear(), now.getMonth(), 1)
        break
      case "year":
        startDate = new Date(now.getFullYear(), 0, 1)
        break
      default:
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
    }

    // Validate dates
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return NextResponse.json(
        { success: false, error: "Invalid date range" },
        { status: 400 }
      )
    }

    // Build where clause
    const whereClause: any = {
      workerId: user.id,
      status: "completed",
      checkInTime: {
        gte: startDate,
        lte: endDate
      }
    }

    if (projectId) {
      whereClause.projectId = projectId
    }

    // Get time tracking data
    const [sessions, projectStats, workTypeStats, dailyStats] = await Promise.all([
      // All sessions
      (prisma as any).workSession.findMany({
        where: whereClause,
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
      }),

      // Project statistics
      (prisma as any).workSession.groupBy({
        by: ['projectId'],
        where: whereClause,
        _sum: {
          duration: true
        },
        _count: {
          id: true
        }
      }),

      // Work type statistics
      (prisma as any).workSession.groupBy({
        by: ['workType'],
        where: whereClause,
        _sum: {
          duration: true
        },
        _count: {
          id: true
        }
      }),

      // Daily statistics - using Prisma groupBy instead of raw SQL
      prisma.workSession.groupBy({
        by: ['checkInTime'],
        where: {
          workerId: user.id,
          companyId: user.companyId as any,
          status: 'completed',
          checkInTime: {
            gte: startDate,
            lte: endDate
          }
        },
        _sum: {
          duration: true
        },
        _count: {
          id: true
        },
        orderBy: {
          checkInTime: 'desc'
        }
      }).then(groups => {
        // Group by date and calculate stats
        const dailyMap = new Map()
        
        groups.forEach(group => {
          const date = group.checkInTime.toISOString().split('T')[0]
          if (!dailyMap.has(date)) {
            dailyMap.set(date, {
              date,
              sessionCount: 0,
              totalDuration: 0,
              avgDuration: 0
            })
          }
          
          const dayData = dailyMap.get(date)
          dayData.sessionCount += group._count.id
          dayData.totalDuration += Number(group._sum.duration || 0)
        })
        
        // Calculate averages
        dailyMap.forEach(dayData => {
          if (dayData.sessionCount > 0) {
            dayData.avgDuration = Math.round(dayData.totalDuration / dayData.sessionCount)
          }
        })
        
        return Array.from(dailyMap.values()).sort((a, b) => 
          new Date(b.date).getTime() - new Date(a.date).getTime()
        )
      })
    ])

    // Get project details for project stats
    const projectDetails = await prisma.project.findMany({
      where: {
        id: {
          in: projectStats.map((stat: any) => stat.projectId)
        }
      },
      select: {
        id: true,
        name: true,
        locationAddress: true,
        locationCity: true,
        locationState: true
      }
    })

    // Format project statistics
    const formattedProjectStats = projectStats.map((stat: any) => {
      const project = projectDetails.find(p => p.id === stat.projectId)
      const totalDuration = Number(stat._sum.duration || 0)
      const sessionCount = Number(stat._count.id || 0)
      return {
        projectId: stat.projectId,
        projectName: project?.name || "Unknown Project",
        projectAddress: project ? [
          project.locationAddress,
          project.locationCity,
          project.locationState
        ].filter(Boolean).join(", ") : "Unknown Location",
        totalDuration,
        sessionCount,
        averageDuration: sessionCount > 0 ? Math.round(totalDuration / sessionCount) : 0
      }
    }).sort((a: any, b: any) => b.totalDuration - a.totalDuration)

    // Format work type statistics
    const formattedWorkTypeStats = workTypeStats.map((stat: any) => {
      const totalDuration = Number(stat._sum.duration || 0)
      const sessionCount = Number(stat._count.id || 0)
      return {
        workType: stat.workType,
        totalDuration,
        sessionCount,
        averageDuration: sessionCount > 0 ? Math.round(totalDuration / sessionCount) : 0
      }
    }).sort((a: any, b: any) => b.totalDuration - a.totalDuration)

    // Format daily stats - now using Prisma groupBy results
    console.log(`📅 Raw daily stats:`, dailyStats)
    
    const formattedDailyStats = (dailyStats as any[]).map((day: any) => {
      console.log(`📅 Processing day:`, {
        date: day.date,
        sessionCount: day.sessionCount,
        totalDuration: day.totalDuration,
        avgDuration: day.avgDuration
      })
      
      return {
        date: day.date, // Already in YYYY-MM-DD format
        sessionCount: day.sessionCount || 0,
        totalDuration: day.totalDuration || 0,
        avgDuration: day.avgDuration || 0
      }
    })

    console.log(`📅 Formatted daily stats:`, formattedDailyStats)

    // Calculate overall statistics
    const totalSessions = sessions.length
    const totalDuration = sessions.reduce((sum: number, session: any) => sum + (session.duration || 0), 0)
    const averageDuration = totalSessions > 0 ? Math.round(totalDuration / totalSessions) : 0
    const uniqueProjects = new Set(sessions.map((s: any) => s.projectId)).size

    // Calculate productivity metrics
    const workDays = new Set(sessions.map((s: any) => s.checkInTime.toISOString().split('T')[0])).size
    const averageDailyDuration = workDays > 0 ? Math.round(totalDuration / workDays) : 0

    // Prepare response data
    const responseData = {
      period: {
        type: period,
        startDate: startDate.toISOString().split('T')[0],
        endDate: endDate.toISOString().split('T')[0]
      },
      summary: {
        totalSessions,
        totalDuration,
        averageDuration,
        uniqueProjects,
        workDays,
        averageDailyDuration
      },
      projectStats: formattedProjectStats,
      workTypeStats: formattedWorkTypeStats,
      dailyStats: formattedDailyStats,
      recentSessions: sessions.slice(0, 10).map((session: any) => ({
        id: session.id,
        projectName: session.project.name,
        projectAddress: [
          session.project.locationAddress,
          session.project.locationCity,
          session.project.locationState
        ].filter(Boolean).join(", "),
        checkInTime: session.checkInTime,
        checkOutTime: session.checkOutTime,
        duration: session.duration,
        workType: session.workType,
        workCompleted: session.workCompleted
      }))
    }

    // Convert any remaining BigInt values to numbers
    const convertedData = convertBigIntToNumber(responseData)

    return NextResponse.json({
      success: true,
      data: convertedData
    })
  } catch (error) {
    console.error("Get time tracking error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
