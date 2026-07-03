import { NextRequest, NextResponse } from 'next/server'
import { NotificationService } from '@/lib/services/notification.service'
import { getAuthenticatedUser, getAuthenticatedWorker } from '@/lib/auth'

export async function POST(request: NextRequest) {
  try {
    // Try regular user authentication first
    let user = await getAuthenticatedUser(request)

    // If regular auth fails, try worker authentication
    if (!user) {
      const workerUser = await getAuthenticatedWorker(request)
      if (workerUser) {
        user = workerUser
      }
    }

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { userId, fcmToken } = await request.json()

    if (!userId || !fcmToken) {
      return NextResponse.json(
        { error: 'User ID and FCM token are required' },
        { status: 400 }
      )
    }

    // Verify the user is updating their own token or is an admin
    if (user.id !== userId && !['admin', 'owner'].includes(user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const result = await NotificationService.updateFCMToken(userId, fcmToken)

    if (result.success) {
      return NextResponse.json({ 
        success: true, 
        message: 'FCM token updated successfully' 
      })
    } else {
      return NextResponse.json(
        { error: result.error || 'Failed to update FCM token' },
        { status: 500 }
      )
    }
  } catch (error) {
    console.error('Error updating FCM token:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    // Try regular user authentication first
    let user = await getAuthenticatedUser(request)

    // If regular auth fails, try worker authentication
    if (!user) {
      const workerUser = await getAuthenticatedWorker(request)
      if (workerUser) {
        user = workerUser
      }
    }

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { userId } = await request.json()

    if (!userId) {
      return NextResponse.json(
        { error: 'User ID is required' },
        { status: 400 }
      )
    }

    // Verify the user is removing their own token or is an admin
    if (user.id !== userId && !['admin', 'owner'].includes(user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const result = await NotificationService.removeFCMToken(userId)

    if (result.success) {
      return NextResponse.json({ 
        success: true, 
        message: 'FCM token removed successfully' 
      })
    } else {
      return NextResponse.json(
        { error: result.error || 'Failed to remove FCM token' },
        { status: 500 }
      )
    }
  } catch (error) {
    console.error('Error removing FCM token:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
