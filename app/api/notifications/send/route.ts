import { NextRequest, NextResponse } from 'next/server'
import { NotificationService } from '@/lib/services/notification.service'
import { verifyToken } from '@/lib/auth'

export async function POST(request: NextRequest) {
  try {
    const authResult = await verifyToken(request)
    if (!authResult.success) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Only admins and owners can send notifications
    if (!['admin', 'owner'].includes(authResult.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const { 
      userIds, 
      companyId, 
      title, 
      body, 
      data, 
      tag,
      type 
    } = await request.json()

    if (!title || !body) {
      return NextResponse.json(
        { error: 'Title and body are required' },
        { status: 400 }
      )
    }

    const payload = {
      title,
      body,
      data: data || {},
      tag: tag || 'general'
    }

    let result

    if (userIds && Array.isArray(userIds)) {
      // Send to specific users
      result = await NotificationService.sendToUsers(userIds, payload)
    } else if (companyId) {
      // Send to all workers in a company
      result = await NotificationService.sendToWorkers(companyId, payload)
    } else {
      return NextResponse.json(
        { error: 'Either userIds or companyId is required' },
        { status: 400 }
      )
    }

    if (result.success) {
      return NextResponse.json({ 
        success: true, 
        message: 'Notification sent successfully',
        ...result
      })
    } else {
      return NextResponse.json(
        { error: result.error || 'Failed to send notification' },
        { status: 500 }
      )
    }
  } catch (error) {
    console.error('Error sending notification:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
