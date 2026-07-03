import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { NotificationService } from "@/lib/services/notification.service"
import { ActivityLogService } from "@/lib/services/activity-log.service"

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const action = searchParams.get("action")

    if (action === "markAllRead") {
      const result = await NotificationService.markAllAsRead(user.id, user.companyId!)

      if (!result.success) {
        return NextResponse.json({ success: false, error: result.error }, { status: 500 })
      }

      try {
        const { ipAddress, userAgent } = ActivityLogService.extractRequestContext(request)
        await ActivityLogService.logUserActivity({
          userId: user.id,
          action: "notifications_mark_all_read",
          description: "Marked all notifications as read",
          ipAddress,
          userAgent,
          metadata: {
            affectedCount: (result as any).data?.updatedCount,
          },
        })
      } catch (e) {
        console.error("Failed to log notifications markAllRead activity:", e)
      }

      return NextResponse.json(result)
    }

    return NextResponse.json({ success: false, error: "Invalid action" }, { status: 400 })
  } catch (error) {
    console.error("Update notifications error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
