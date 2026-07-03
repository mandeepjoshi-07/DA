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

    if (!user.companyId) {
      return NextResponse.json(
        { success: false, error: "User must be associated with a company" },
        { status: 400 }
      )
    }

    const { searchParams } = new URL(request.url)
    const startDate = searchParams.get("startDate")
    const endDate = searchParams.get("endDate")
    const workerId = searchParams.get("workerId") // Optional filter by worker
    const status = searchParams.get("status") // Optional filter by status (active/completed)

    // Build date range filter
    const dateFilter: any = {}
    if (startDate) {
      dateFilter.gte = new Date(startDate)
    }
    if (endDate) {
      dateFilter.lte = new Date(endDate + 'T23:59:59.999Z')
    }

    // Build where clause
    const where: any = {
      companyId: user.companyId,
    }

    if (Object.keys(dateFilter).length > 0) {
      where.clockInTime = dateFilter
    }

    if (workerId) {
      where.userId = workerId
    }

    if (status) {
      where.status = status
    }

    // Get all work sessions for workers in the company
    const workSessions = await (prisma as any).userWorkSession.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
          },
        },
      },
      orderBy: {
        clockInTime: "desc",
      },
    })

    // Format the response
    const formattedSessions = workSessions.map((session: any) => {
      const duration = session.duration || (session.clockOutTime 
        ? Math.round((new Date(session.clockOutTime).getTime() - new Date(session.clockInTime).getTime()) / (1000 * 60))
        : null)

      return {
        id: session.id,
        workerId: session.userId,
        workerName: `${session.user.firstName || ''} ${session.user.lastName || ''}`.trim() || session.user.email,
        workerEmail: session.user.email,
        workerPhone: session.user.phone,
        // Ensure dates are returned as UTC ISO strings
        clockInTime: session.clockInTime instanceof Date 
          ? session.clockInTime.toISOString() 
          : typeof session.clockInTime === 'string' 
            ? session.clockInTime 
            : new Date(session.clockInTime).toISOString(),
        clockOutTime: session.clockOutTime 
          ? (session.clockOutTime instanceof Date 
              ? session.clockOutTime.toISOString() 
              : typeof session.clockOutTime === 'string' 
                ? session.clockOutTime 
                : new Date(session.clockOutTime).toISOString())
          : null,
        duration: duration, // in minutes
        status: session.status,
        notes: session.notes,
        location: session.location ? (typeof session.location === 'string' ? JSON.parse(session.location) : session.location) : null,
        createdAt: session.createdAt instanceof Date ? session.createdAt.toISOString() : session.createdAt,
        updatedAt: session.updatedAt instanceof Date ? session.updatedAt.toISOString() : session.updatedAt,
      }
    })

    // Aggregate multiple clock-ins per day per worker
    // Group by workerId and date (day only, ignoring time)
    const sessionsByWorkerDate = new Map<string, any[]>()
    
    // Group sessions by worker and date
    formattedSessions.forEach((session: any) => {
      const dateKey = new Date(session.clockInTime).toISOString().split('T')[0] // YYYY-MM-DD
      const key = `${session.workerId}_${dateKey}`
      
      if (!sessionsByWorkerDate.has(key)) {
        sessionsByWorkerDate.set(key, [])
      }
      sessionsByWorkerDate.get(key)!.push(session)
    })
    
    // Process each group to create aggregated sessions
    const aggregatedSessions: any[] = []
    
    sessionsByWorkerDate.forEach((sessions, key) => {
      // Sort sessions by clockInTime (ascending) to find first and last
      sessions.sort((a, b) => new Date(a.clockInTime).getTime() - new Date(b.clockInTime).getTime())
      
      const firstSession = sessions[0]
      const lastSession = sessions[sessions.length - 1]
      
      // Start time: first clock in
      const clockInTime = firstSession.clockInTime
      
      // End time: only use last session's clock out (if it exists)
      // If last session doesn't have clock out, set to null
      const clockOutTime = lastSession.clockOutTime || null
      
      // Duration: sum only completed sessions (those with clockOutTime)
      const totalDuration = sessions
        .filter(s => s.clockOutTime !== null && s.clockOutTime !== undefined)
        .reduce((sum, s) => sum + (s.duration || 0), 0)
      
      // Status: active if last session is active (has no clock out)
      const status = lastSession.status === 'active' || !lastSession.clockOutTime ? 'active' : 'completed'
      
      // Get the most recent updatedAt
      const updatedAt = sessions.reduce((latest, s) => {
        return new Date(s.updatedAt) > new Date(latest) ? s.updatedAt : latest
      }, sessions[0].updatedAt)
      
      aggregatedSessions.push({
        id: firstSession.id, // Keep first session ID
        workerId: firstSession.workerId,
        workerName: firstSession.workerName,
        workerEmail: firstSession.workerEmail,
        workerPhone: firstSession.workerPhone,
        clockInTime: clockInTime,
        clockOutTime: clockOutTime,
        duration: totalDuration,
        status: status,
        notes: firstSession.notes,
        location: firstSession.location,
        createdAt: firstSession.createdAt,
        updatedAt: updatedAt,
      })
    })

    // Get summary statistics from aggregated sessions
    const totalSessions = aggregatedSessions.length
    const activeSessions = aggregatedSessions.filter((s: any) => s.status === 'active').length
    const completedSessions = aggregatedSessions.filter((s: any) => s.status === 'completed').length
    const totalDuration = aggregatedSessions.reduce((sum: number, s: any) => sum + (s.duration || 0), 0)
    const averageDuration = totalSessions > 0 ? Math.round(totalDuration / totalSessions) : 0

    // Get unique workers count
    const uniqueWorkers = new Set(aggregatedSessions.map((s: any) => s.workerId)).size

    return NextResponse.json({
      success: true,
      data: {
        sessions: aggregatedSessions,
        summary: {
          totalSessions,
          activeSessions,
          completedSessions,
          totalDuration,
          averageDuration,
          uniqueWorkers,
        },
      },
    })
  } catch (error) {
    console.error("Get attendance error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

