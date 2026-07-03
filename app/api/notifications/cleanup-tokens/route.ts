import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { NotificationService } from "@/lib/services/notification.service"

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Only allow admins to run token cleanup
    if (user.role !== "admin" && user.role !== "owner") {
      return NextResponse.json({ success: false, error: "Insufficient permissions" }, { status: 403 })
    }

    const result = await NotificationService.cleanupInvalidTokens()
    
    return NextResponse.json({
      success: result.success,
      message: result.success 
        ? `Successfully cleaned up ${result.cleanedCount} invalid FCM tokens`
        : "Failed to cleanup tokens",
      cleanedCount: result.cleanedCount || 0,
      error: result.error
    })
  } catch (error) {
    console.error("Token cleanup error:", error)
    return NextResponse.json({ 
      success: false, 
      error: "Internal server error" 
    }, { status: 500 })
  }
}

