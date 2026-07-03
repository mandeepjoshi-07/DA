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
    const projectId = searchParams.get("projectId")
    const startDate = searchParams.get("startDate")
    const endDate = searchParams.get("endDate")
    const workType = searchParams.get("workType")
    const status = searchParams.get("status")
    const limit = parseInt(searchParams.get("limit") || "50")
    const offset = parseInt(searchParams.get("offset") || "0")

    // Build where clause
    const whereClause: any = {
      workerId: user.id
    }

    if (projectId) {
      whereClause.projectId = projectId
    }

    if (startDate) {
      whereClause.checkInTime = {
        ...whereClause.checkInTime,
        gte: new Date(startDate)
      }
    }

    if (endDate) {
      whereClause.checkInTime = {
        ...whereClause.checkInTime,
        lte: new Date(endDate)
      }
    }

    if (workType) {
      whereClause.workType = workType
    }

    if (status) {
      whereClause.status = status
    }

    // Get work sessions
    const [sessions, totalCount] = await Promise.all([
      (prisma as any).workSession.findMany({
        where: whereClause,
        include: {
          project: {
            select: {
              id: true,
              name: true,
              locationAddress: true,
              locationCity: true,
              locationState: true,
              locationZip: true
            }
          }
        },
        orderBy: {
          checkInTime: "desc"
        },
        take: limit,
        skip: offset
      }),
      (prisma as any).workSession.count({ where: whereClause })
    ])

    // Calculate statistics
    const stats = await (prisma as any).workSession.aggregate({
      where: {
        workerId: user.id,
        status: "completed",
        ...(startDate && endDate ? {
          checkInTime: {
            gte: new Date(startDate),
            lte: new Date(endDate)
          }
        } : {})
      },
      _sum: {
        duration: true
      },
      _count: {
        id: true
      }
    })

    // Format sessions
    const formattedSessions = sessions.map((session: any) => ({
      id: session.id,
      projectId: session.projectId,
      projectName: session.project.name,
      projectAddress: [
        session.project.locationAddress,
        session.project.locationCity,
        session.project.locationState,
        session.project.locationZip
      ].filter(Boolean).join(", "),
      checkInTime: session.checkInTime,
      checkOutTime: session.checkOutTime,
      duration: session.duration,
      workType: session.workType,
      status: session.status,
      notes: session.notes,
      workCompleted: session.workCompleted,
      checkInLocation: session.checkInLocation,
      checkOutLocation: session.checkOutLocation
    }))

    return NextResponse.json({
      success: true,
      data: {
        sessions: formattedSessions,
        pagination: {
          total: totalCount,
          limit,
          offset,
          hasMore: offset + limit < totalCount
        },
        statistics: {
          totalSessions: stats._count.id,
          totalDuration: stats._sum.duration || 0,
          averageDuration: stats._count.id > 0 ? Math.round((stats._sum.duration || 0) / stats._count.id) : 0
        }
      }
    })
  } catch (error) {
    console.error("Get work session history error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
