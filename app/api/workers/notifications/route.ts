import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { NotificationService } from "@/lib/services/notification.service"
import { prisma } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedWorker(request)
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const unreadOnly = searchParams.get('unreadOnly') === 'true'
    const type = searchParams.get('type') || undefined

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

    return NextResponse.json(result)
  } catch (error) {
    console.error("Worker notifications error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedWorker(request)
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { action, notificationIds } = body

    if (!action) {
      return NextResponse.json(
        { success: false, error: "Action is required" },
        { status: 400 }
      )
    }

    let result: { success: boolean; data: { count: number }; error?: string }
    
    try {
      switch (action) {
        case 'markAllRead':
          const markAllResult = await NotificationService.markAllAsRead(user.id, user.companyId!)
          if (!markAllResult.success) {
            return NextResponse.json({ success: false, error: markAllResult.error }, { status: 500 })
          }
          result = { success: true, data: { count: markAllResult.data?.updatedCount || 0 } }
          break

        case 'mark_read':
          if (!notificationIds || !Array.isArray(notificationIds) || notificationIds.length === 0) {
            return NextResponse.json(
              { success: false, error: "Notification IDs are required" },
              { status: 400 }
            )
          }
          // Mark each notification as read individually
          const markReadPromises = notificationIds.map(id => 
            NotificationService.markAsRead(id, user.id)
          )
          const markReadResults = await Promise.allSettled(markReadPromises)
          const successCount = markReadResults.filter(r => r.status === 'fulfilled').length
          result = { success: true, data: { count: successCount } }
          break

        case 'mark_unread':
          if (!notificationIds || !Array.isArray(notificationIds) || notificationIds.length === 0) {
            return NextResponse.json(
              { success: false, error: "Notification IDs are required" },
              { status: 400 }
            )
          }
          // Mark notifications as unread
          const markUnreadResult = await prisma.notification.updateMany({
            where: {
              id: { in: notificationIds },
              userId: user.id,
              companyId: user.companyId!
            },
            data: { isRead: false }
          })
          result = { success: true, data: { count: markUnreadResult.count } }
          break

        case 'delete':
          if (!notificationIds || !Array.isArray(notificationIds) || notificationIds.length === 0) {
            return NextResponse.json(
              { success: false, error: "Notification IDs are required" },
              { status: 400 }
            )
          }
          // Delete notifications
          const deleteResult = await prisma.notification.deleteMany({
            where: {
              id: { in: notificationIds },
              userId: user.id,
              companyId: user.companyId!
            }
          })
          result = { success: true, data: { count: deleteResult.count } }
          break

        default:
          result = { success: false, data: { count: 0 }, error: 'Invalid action' }
      }

      if (!result.success) {
        return NextResponse.json({ success: false, error: result.error || 'Unknown error' }, { status: 500 })
      }
    } catch (error) {
      console.error('Error updating notifications:', error)
      return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
    }

    return NextResponse.json(result)
  } catch (error) {
    console.error("Worker notification update error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
