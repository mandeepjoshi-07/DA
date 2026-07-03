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

    // Check if user is a worker
    if (user.role !== "worker") {
      return NextResponse.json(
        { success: false, error: "Associate access required" },
        { status: 403 }
      )
    }

    const { searchParams } = new URL(request.url)
    const projectId = searchParams.get("projectId")
    const limit = parseInt(searchParams.get("limit") || "50")
    const offset = parseInt(searchParams.get("offset") || "0")

    // Build where clause
    const whereClause: any = {
      userId: user.id,
      companyId: user.companyId,
      action: {
        in: ["worker_arrived", "worker_left", "worker_check_in", "worker_check_out"]
      }
    }

    if (projectId) {
      whereClause.projectId = projectId
    }

    // Get location history
    const locationHistory = await prisma.activityLog.findMany({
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
        createdAt: "desc"
      },
      take: limit,
      skip: offset
    })

    // Format the response
    const formattedHistory = locationHistory.map(record => {
      const metadata = record.metadata as any
      return {
        id: record.id,
        action: record.action.replace("worker_", ""),
        description: record.description,
        project: record.project,
        location: {
          latitude: metadata?.latitude,
          longitude: metadata?.longitude,
          accuracy: metadata?.accuracy
        },
        timestamp: metadata?.timestamp || record.createdAt,
        notes: metadata?.notes,
        createdAt: record.createdAt
      }
    })

    return NextResponse.json({
      success: true,
      data: {
        locationHistory: formattedHistory,
        pagination: {
          limit,
          offset,
          total: locationHistory.length
        }
      }
    })
  } catch (error) {
    console.error("Location history error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
