import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "../../../../lib/auth"
import { NotificationService } from "@/lib/services/notification.service"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Check if user has companyId
    if (!user.companyId) {
      console.error("User missing companyId:", { userId: user.id, email: user.email })
      return NextResponse.json({ success: false, error: "User not associated with a company" }, { status: 400 })
    }

    const result = await NotificationService.getUnreadCount(user.id, user.companyId)

    if (!result.success) {
      console.error("NotificationService.getUnreadCount failed:", result.error)
      return NextResponse.json({ success: false, error: result.error }, { status: 500 })
    }

    return NextResponse.json(result)
  } catch (error) {
    console.error("Get notification count error:", error)
    return NextResponse.json({ 
      success: false, 
      error: "Internal server error",
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 })
  }
}
