import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { NotificationService } from "@/lib/services/notification.service"
import { ActivityLogService } from "@/lib/services/activity-log.service"
import { z } from "zod"

const createNotificationSchema = z.object({
  title: z.string().min(1, "Title is required"),
  message: z.string().min(1, "Message is required"),
  type: z.enum(["info", "success", "warning", "error"]).default("info"),
  actionUrl: z.string().optional(),
  userId: z.string().optional(), // If not provided, will use current user
  metadata: z.any().optional(),
})

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const page = Number.parseInt(searchParams.get("page") || "1")
    const limit = Number.parseInt(searchParams.get("limit") || "20")
    const unreadOnly = searchParams.get("unreadOnly") === "true"
    const type = searchParams.get("type") || undefined

    const filters = {
      companyId: user.companyId!,
      userId: user.id,
      isRead: unreadOnly ? false : undefined,
      type,
    }

    const pagination = { page, limit }

    const result = await NotificationService.getNotifications(filters, pagination)

    if (!result.success) {
      return NextResponse.json({ success: false, error: result.error }, { status: 500 })
    }

    // Get unread count
    const unreadCountResult = await NotificationService.getUnreadCount(user.id, user.companyId!)
    
    if (unreadCountResult.success) {
      result.data.unreadCount = unreadCountResult.data.unreadCount
    }

    return NextResponse.json(result)
  } catch (error) {
    console.error("Get notifications error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = createNotificationSchema.parse(body)

    const result = await NotificationService.createNotification({
      companyId: user.companyId!,
      userId: validatedData.userId || user.id,
      title: validatedData.title,
      message: validatedData.message,
      type: validatedData.type,
      actionUrl: validatedData.actionUrl,
      metadata: validatedData.metadata,
    })

    if (!result.success) {
      return NextResponse.json({ success: false, error: result.error }, { status: 500 })
    }

    try {
      const { ipAddress, userAgent } = ActivityLogService.extractRequestContext(request)
      await ActivityLogService.logUserActivity({
        userId: user.id,
        action: "notification_created",
        description: "Created a notification",
        ipAddress,
        userAgent,
        metadata: {
          notificationId: (result as any).data?.id,
          title: validatedData.title,
          type: validatedData.type,
          hasActionUrl: Boolean(validatedData.actionUrl),
        },
      })
    } catch (e) {
      console.error("Failed to log notification creation activity:", e)
    }

    return NextResponse.json({
      success: true,
      data: result.data,
      message: "Notification created successfully",
    })
  } catch (error) {
    console.error("Create notification error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.errors[0].message }, { status: 400 })
    }

    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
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
