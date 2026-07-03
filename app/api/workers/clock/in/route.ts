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

    if (!user.companyId) {
      return NextResponse.json(
        { success: false, error: "User must be associated with a company" },
        { status: 400 }
      )
    }

    // Check if user already has an active session
    const activeSession = await (prisma as any).userWorkSession.findFirst({
      where: {
        userId: user.id,
        status: "active"
      }
    })

    if (activeSession) {
      return NextResponse.json(
        { success: false, error: "You are already clocked in" },
        { status: 400 }
      )
    }

    // Get location from request body if available
    const body = await request.json().catch(() => ({}))
    const { latitude, longitude, accuracy, notes } = body

    // Prepare location data
    let locationData = null
    if (latitude !== undefined && longitude !== undefined) {
      locationData = JSON.stringify({
        latitude,
        longitude,
        accuracy: accuracy || null
      })
    }

    // Create new clock in session - explicitly store as UTC
    // new Date() creates a Date object representing current time
    // Prisma will automatically store DateTime fields as UTC in the database
    const clockInTime = new Date()
    const userWorkSession = await (prisma as any).userWorkSession.create({
      data: {
        userId: user.id,
        companyId: user.companyId,
        clockInTime: clockInTime, // Stored as UTC in database
        status: "active",
        location: locationData,
        notes: notes || null
      }
    })

    return NextResponse.json({
      success: true,
      data: {
        id: userWorkSession.id,
        // Return clockInTime as UTC ISO string
        clockInTime: userWorkSession.clockInTime instanceof Date 
          ? userWorkSession.clockInTime.toISOString() 
          : userWorkSession.clockInTime,
        status: userWorkSession.status,
        location: locationData ? JSON.parse(locationData) : null
      }
    })
  } catch (error) {
    console.error("Clock in error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

