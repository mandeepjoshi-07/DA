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
        { success: false, error: "Associate access required" },
        { status: 403 }
      )
    }

    // Get active session if exists
    const activeSession = await (prisma as any).userWorkSession.findFirst({
      where: {
        userId: user.id,
        status: "active"
      },
      orderBy: {
        clockInTime: "desc"
      }
    })

    if (!activeSession) {
      return NextResponse.json({
        success: true,
        data: null
      })
    }

    // Calculate current duration
    const currentDuration = Math.round(
      (new Date().getTime() - activeSession.clockInTime.getTime()) / (1000 * 60)
    ) // duration in minutes

    // Parse location if available
    let location = null
    if (activeSession.location) {
      try {
        location = JSON.parse(activeSession.location)
      } catch (e) {
        // Location is not valid JSON, ignore
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        id: activeSession.id,
        clockInTime: activeSession.clockInTime,
        status: activeSession.status,
        currentDuration: currentDuration,
        location: location,
        notes: activeSession.notes
      }
    })
  } catch (error) {
    console.error("Get clock status error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

