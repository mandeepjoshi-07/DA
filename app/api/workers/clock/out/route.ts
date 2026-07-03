import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"

export async function POST(request: NextRequest) {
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
        { success: false, error: "Associate access required" },
        { status: 403 }
      )
    }

    // Find active session for user
    const activeSession = await (prisma as any).userWorkSession.findFirst({
      where: {
        userId: user.id,
        status: "active"
      }
    })

    if (!activeSession) {
      return NextResponse.json(
        { success: false, error: "No active clock in session found" },
        { status: 404 }
      )
    }

    // Get location from request body if available
    const body = await request.json().catch(() => ({}))
    const { latitude, longitude, accuracy, notes } = body

    // Calculate duration - explicitly store clock out time as UTC
    // new Date() creates a Date object representing current time
    // Prisma will automatically store DateTime fields as UTC in the database
    const clockOutTime = new Date()
    const duration = Math.round(
      (clockOutTime.getTime() - activeSession.clockInTime.getTime()) / (1000 * 60)
    ) // duration in minutes

    // Prepare location data
    let locationData = null
    if (latitude !== undefined && longitude !== undefined) {
      locationData = JSON.stringify({
        latitude,
        longitude,
        accuracy: accuracy || null
      })
    }

    // Update session with clock out
    const updatedSession = await (prisma as any).userWorkSession.update({
      where: { id: activeSession.id },
      data: {
        clockOutTime: clockOutTime,
        duration: duration,
        status: "completed",
        location: locationData || activeSession.location, // Keep original location if no new one provided
        notes: notes || activeSession.notes // Update notes if provided, otherwise keep original
      }
    })

    // Edge Case: If worker is checking out from header, also checkout from active project (WorkSession) if exists
    try {
      const activeWorkSession = await (prisma as any).workSession.findFirst({
        where: {
          workerId: user.id,
          status: "active"
        },
        include: {
          project: {
            select: {
              id: true,
              name: true,
              latitude: true,
              longitude: true,
              locationRadius: true
            }
          }
        }
      })

      if (activeWorkSession) {
        // Store checkout time as UTC
        const workCheckOutTime = new Date()
        const workDuration = Math.round(
          (workCheckOutTime.getTime() - activeWorkSession.checkInTime.getTime()) / (1000 * 60)
        )

        await (prisma as any).workSession.update({
          where: { id: activeWorkSession.id },
          data: {
            checkOutTime: workCheckOutTime,
            checkOutLocation: locationData || activeWorkSession.checkInLocation,
            duration: workDuration,
            status: "completed",
            notes: notes || activeWorkSession.notes
          }
        })

        // Create activity log for project checkout
        await prisma.activityLog.create({
          data: {
            action: "worker_check_out",
            description: `Associate checked out from project (via header checkout)`,
            metadata: JSON.stringify({
              sessionId: activeWorkSession.id,
              projectId: activeWorkSession.projectId,
              workerId: user.id,
              workerName: `${user.firstName} ${user.lastName}`,
              checkInTime: activeWorkSession.checkInTime,
              checkOutTime: workCheckOutTime,
              duration: workDuration
            }),
            projectId: activeWorkSession.projectId,
            userId: user.id,
            companyId: user.companyId!
          }
        })
      }
    } catch (workSessionError) {
      console.error("Error checking out from WorkSession:", workSessionError)
      // Don't fail the header checkout if project checkout fails
    }

    return NextResponse.json({
      success: true,
      data: {
        id: updatedSession.id,
        // Return times as UTC ISO strings
        clockInTime: updatedSession.clockInTime instanceof Date 
          ? updatedSession.clockInTime.toISOString() 
          : updatedSession.clockInTime,
        clockOutTime: updatedSession.clockOutTime instanceof Date 
          ? updatedSession.clockOutTime.toISOString() 
          : updatedSession.clockOutTime,
        duration: updatedSession.duration,
        status: updatedSession.status
      }
    })
  } catch (error) {
    console.error("Clock out error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

