import { adminMessaging } from '@/lib/firebase-admin'
import { prisma } from '@/lib/db'
import { NotificationFallbackService } from './notification-fallback.service'
import { getCompanyDateFormat, formatDateServer } from '@/lib/utils/server-date-format'

export interface NotificationPayload {
  title: string
  body: string
  data?: Record<string, string>
  tag?: string
}

export class NotificationService {
  // Notification service for managing push notifications and database logging
  /**
   * Send notification to a specific user by their ID
   */
  static async sendToUser(userId: string, payload: NotificationPayload) {
    try {
      // Check if Firebase Admin is available
      if (!adminMessaging) {
        console.warn('Firebase Admin SDK not available. Using fallback service.')
        return await NotificationFallbackService.sendToUser(userId, payload)
      }

      // Get user's FCM token
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { 
          firstName: true, 
          lastName: true, 
          fcmToken: true 
        }
      })

      if (!user) {
        console.log(`User ${userId} not found`)
        return { success: false, error: 'User not found' }
      }

      // Log the notification in the database first
      await this.logNotification(userId, payload)

      // Send FCM push notification if token is available
      if (user.fcmToken) {
        try {
          // Validate FCM token format before sending
          if (!user.fcmToken || user.fcmToken.length < 10) {
            console.log(`Invalid FCM token format for user ${userId}, removing token`)
            await prisma.user.update({
              where: { id: userId },
              data: { fcmToken: null }
            })
            return { success: true, messageId: 'invalid-token', warning: 'Invalid FCM token removed' }
          }

          const message = {
            token: user.fcmToken,
            notification: {
              title: payload.title,
              body: payload.body,
            },
            data: {
              ...payload.data,
              click_action: payload.data?.actionUrl || '/dashboard',
              type: payload.data?.type || 'general'
            },
            android: {
              notification: {
                icon: 'ic_notification',
                color: '#2196F3',
                sound: 'default'
              }
            },
            apns: {
              payload: {
                aps: {
                  sound: 'default',
                  badge: 1
                }
              }
            }
          }

          const response = await adminMessaging.send(message)
          console.log(`📱 Push notification sent to user ${userId}:`, response)
          return { success: true, messageId: response }
        } catch (fcmError: any) {
          console.error(`Failed to send FCM notification to user ${userId}:`, fcmError)
          
          // If the token is invalid, remove it from the database
          if (fcmError.code === 'messaging/invalid-registration-token' || 
              fcmError.code === 'messaging/registration-token-not-registered' ||
              fcmError.message?.includes('Requested entity was not found')) {
            console.log(`Removing invalid FCM token for user ${userId}`)
            try {
              await prisma.user.update({
                where: { id: userId },
                data: { fcmToken: null }
              })
            } catch (updateError) {
              console.error(`Failed to remove invalid FCM token for user ${userId}:`, updateError)
            }
          }
          
          // Don't fail the entire operation if FCM fails
          return { success: true, messageId: 'fcm-failed', warning: 'FCM delivery failed but notification logged' }
        }
      } else {
        console.log(`No FCM token for user ${userId}, notification logged only`)
        return { success: true, messageId: 'no-token', warning: 'No FCM token available' }
      }
    } catch (error) {
      console.error('Error sending notification:', error)
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' }
    }
  }

  /**
   * Send notification to multiple users
   */
  static async sendToUsers(userIds: string[], payload: NotificationPayload) {
    const results = await Promise.allSettled(
      userIds.map(userId => this.sendToUser(userId, payload))
    )

    const successful = results.filter(result => 
      result.status === 'fulfilled' && result.value.success
    ).length

      return {
      success: successful > 0,
      sent: successful,
      total: userIds.length,
      results: results.map((result, index) => ({
        userId: userIds[index],
        success: result.status === 'fulfilled' && result.value.success,
        error: result.status === 'rejected' ? result.reason : 
               (result.status === 'fulfilled' && !result.value.success ? (result.value as any).error : null)
      }))
    }
  }

  /**
   * Send notification to all workers in a company
   */
  static async sendToWorkers(companyId: string, payload: NotificationPayload) {
    try {
      // Check if Firebase Admin is available
      if (!adminMessaging) {
        console.warn('Firebase Admin SDK not available. Using fallback service.')
        return await NotificationFallbackService.sendToWorkers(companyId, payload)
      }

      const workers = await prisma.user.findMany({
        where: {
          companyId,
          role: { in: ['worker', 'technician'] },
          isActive: true
        },
        select: { id: true }
      })

      if (workers.length === 0) {
        return { success: false, error: 'No active workers found' }
      }

      const userIds = workers.map((worker: any) => worker.id)
      return await this.sendToUsers(userIds, payload)
    } catch (error) {
      console.error('Error sending notification to workers:', error)
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' }
    }
  }

  /**
   * Send notification when a worker is assigned to a project
   */
  static async notifyWorkerAssignment(workerId: string, projectId: string, projectName: string) {
    const payload: NotificationPayload = {
      title: 'New Project Assignment',
      body: `You have been assigned to project: ${projectName}`,
      data: {
        type: 'project_assignment',
        projectId,
        click_action: `/workers/projects/${projectId}`
      },
      tag: 'project_assignment'
    }

    return await this.sendToUser(workerId, payload)
  }

  /**
   * Send notification when a worker is assigned to a task
   */
  static async notifyTaskAssignment(workerId: string, taskId: string, taskName: string) {
    const payload: NotificationPayload = {
      title: 'New Task Assignment',
      body: `You have been assigned a new task: ${taskName}`,
      data: {
        type: 'task_assignment',
        taskId,
        click_action: `/workers/tasks/${taskId}`
      },
      tag: 'task_assignment'
    }

    return await this.sendToUser(workerId, payload)
  }

  /**
   * Send notification for project updates
   */
  static async notifyProjectUpdate(workerId: string, projectId: string, projectName: string, updateType: string) {
    const payload: NotificationPayload = {
      title: 'Project Update',
      body: `${projectName} has been updated: ${updateType}`,
      data: {
        type: 'project_update',
        projectId,
        updateType,
        click_action: `/workers/projects/${projectId}`
      },
      tag: 'project_update'
    }

    return await this.sendToUser(workerId, payload)
  }

  /**
   * Log notification in the database
   */
  private static async logNotification(userId: string, payload: NotificationPayload) {
    try {
      // Get user's companyId
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { companyId: true }
      })

      if (!user?.companyId) {
        console.error('User not associated with a company, cannot log notification')
        return
      }

      // Store only essential metadata to avoid database column size issues
      const essentialMetadata = {
        type: payload.data?.type || 'general',
        actionUrl: payload.data?.actionUrl || payload.data?.click_action,
        sessionId: payload.data?.sessionId,
        projectId: payload.data?.projectId,
        workerId: payload.data?.workerId,
        workerName: payload.data?.workerName
      }

      await prisma.notification.create({
        data: {
          userId,
          companyId: user.companyId,
          title: payload.title,
          message: payload.body,
          type: payload.data?.type || 'info',
          actionUrl: payload.data?.actionUrl || payload.data?.click_action,
          metadata: this.serializeMetadata(essentialMetadata),
          isRead: false,
        }
      })
    } catch (error) {
      console.error('Error logging notification:', error)
    }
  }

  /**
   * Update user's FCM token
   */
  static async updateFCMToken(userId: string, fcmToken: string) {
    try {
      // Update user's FCM token in database
      await prisma.user.update({
        where: { id: userId },
        data: { fcmToken }
      })
      
      console.log(`FCM token updated for user ${userId}`)
      return { success: true }
    } catch (error) {
      console.error('Error updating FCM token:', error)
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' }
    }
  }

  /**
   * Remove FCM token (when user logs out)
   */
  static async removeFCMToken(userId: string) {
    try {
      // Remove user's FCM token from database
      await prisma.user.update({
        where: { id: userId },
        data: { fcmToken: null }
      })
      
      console.log(`FCM token removed for user ${userId}`)
      return { success: true }
    } catch (error) {
      console.error('Error removing FCM token:', error)
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' }
    }
  }

  /**
   * Get unread notification count for a user
   */
  static async getUnreadCount(userId: string, companyId: string) {
    try {
      const count = await prisma.notification.count({
        where: {
          userId,
          companyId: companyId,
          isRead: false
        }
      })

      return { 
        success: true, 
        count,
        data: { unreadCount: count }
      }
    } catch (error) {
      console.error('Error getting unread notification count:', error)
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error',
        count: 0,
        data: { unreadCount: 0 }
      }
    }
  }

  /**
   * Get notifications for a user
   */
  static async getNotifications(filters: any, pagination: any) {
    try {
      const { page, limit } = pagination
      const offset = (page - 1) * limit

      const whereClause: any = {
        companyId: filters.companyId
      }

      // Add optional filters
      if (filters.userId) {
        whereClause.userId = filters.userId
      }
      if (filters.isRead !== undefined) {
        whereClause.isRead = filters.isRead
      }
      if (filters.type) {
        whereClause.type = filters.type
      }

      const notifications = await prisma.notification.findMany({
        where: whereClause,
        orderBy: {
          createdAt: 'desc'
        },
        take: limit,
        skip: offset
      })

      // Get total count for pagination
      const totalCount = await prisma.notification.count({
        where: whereClause
      })

      return { 
        success: true, 
        data: { 
          notifications,
          pagination: {
            page,
            limit,
            total: totalCount,
            totalPages: Math.ceil(totalCount / limit)
          }
        }
      }
    } catch (error) {
      console.error('Error getting notifications:', error)
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error',
        data: { notifications: [] }
      }
    }
  }

  /**
   * Mark notification as read
   */
  static async markAsRead(notificationId: string, userId: string) {
    try {
      await prisma.notification.updateMany({
        where: {
          id: notificationId,
          userId
        },
        data: {
          isRead: true
        }
      })

      return { success: true }
    } catch (error) {
      console.error('Error marking notification as read:', error)
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    }
  }

  /**
   * Mark all notifications as read for a user
   */
  static async markAllAsRead(userId: string, companyId: string) {
    try {
      const result = await prisma.notification.updateMany({
        where: {
          userId,
          companyId: companyId,
          isRead: false
        },
        data: {
          isRead: true
        }
      })

      return { 
        success: true,
        data: { updatedCount: result.count }
      }
    } catch (error) {
      console.error('Error marking all notifications as read:', error)
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    }
  }

  /**
   * Safely serialize metadata for database storage
   */
  private static serializeMetadata(metadata: any): string | null {
    if (!metadata) return null
    
    try {
      const jsonString = JSON.stringify(metadata)
      // MySQL TEXT can hold up to 65,535 characters, but let's be safe with 60,000
      if (jsonString.length > 60000) {
        console.warn('Notification metadata too large, truncating:', {
          originalLength: jsonString.length,
          metadata: metadata
        })
        // Truncate the JSON string and add a note
        const truncatedMetadata = {
          ...metadata,
          _truncated: true,
          _originalSize: jsonString.length
        }
        return JSON.stringify(truncatedMetadata).substring(0, 60000)
      }
      return jsonString
    } catch (error) {
      console.error('Error serializing notification metadata:', error)
      return JSON.stringify({ 
        error: 'Failed to serialize metadata',
        originalType: typeof metadata
      })
    }
  }

  /**
   * Create a new notification
   */
  static async createNotification(data: {
    companyId: string
    userId?: string
    title: string
    message: string
    type?: string
    actionUrl?: string
    metadata?: any
  }) {
    try {
      const notification = await prisma.notification.create({
        data: {
          companyId: data.companyId,
          userId: data.userId,
          title: data.title,
          message: data.message,
          type: data.type || 'info',
          actionUrl: data.actionUrl,
          metadata: this.serializeMetadata(data.metadata),
          isRead: false
        }
      })

      return { 
        success: true,
        data: { id: notification.id }
      }
    } catch (error) {
      console.error('Error creating notification:', error)
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    }
  }

  /**
   * Create inventory-specific notification
   */
  static async createInventoryNotification(
    companyId: string,
    userId: string,
    itemId: string,
    action: "low_stock" | "out_of_stock" | "restocked",
    itemName: string,
    quantity?: number
  ) {
    try {
      const title = action === "out_of_stock" ? "Out of Stock Alert" : 
                   action === "low_stock" ? "Low Stock Alert" : 
                   "Inventory Restocked"
      
      const message = action === "out_of_stock" ? 
        `${itemName} is out of stock` :
        action === "low_stock" ? 
        `${itemName} is running low on stock${quantity ? ` (${quantity} remaining)` : ""}` :
        `${itemName} has been restocked${quantity ? ` (${quantity} units)` : ""}`

      const type = action === "out_of_stock" ? "error" : 
                   action === "low_stock" ? "warning" : "success"

      const notification = await prisma.notification.create({
        data: {
          companyId,
          userId,
          title,
          message,
          type,
          actionUrl: `/inventory`,
          metadata: this.serializeMetadata({
            itemId,
            action,
            itemName,
            quantity
          }),
          isRead: false
        }
      })

      return { 
        success: true,
        data: { id: notification.id }
      }
    } catch (error) {
      console.error('Error creating inventory notification:', error)
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    }
  }

  /**
   * Get a notification by ID
   */
  static async getNotificationById(notificationId: string, companyId: string) {
    try {
      const notification = await prisma.notification.findFirst({
        where: {
          id: notificationId,
          companyId
        }
      })

      if (!notification) {
        return { 
          success: false, 
          error: 'Notification not found or access denied' 
        }
      }

      return { 
        success: true,
        data: notification
      }
    } catch (error) {
      console.error('Error getting notification by ID:', error)
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    }
  }

  /**
   * Update a notification
   */
  static async updateNotification(notificationId: string, companyId: string, updateData: {
    isRead?: boolean
    actionUrl?: string
  }) {
    try {
      // First check if the notification exists and belongs to the company
      const notification = await prisma.notification.findFirst({
        where: {
          id: notificationId,
          companyId
        }
      })

      if (!notification) {
        return { 
          success: false, 
          error: 'Notification not found or access denied' 
        }
      }

      // Update the notification
      const updatedNotification = await prisma.notification.update({
        where: {
          id: notificationId
        },
        data: updateData
      })

      return { 
        success: true,
        data: updatedNotification
      }
    } catch (error) {
      console.error('Error updating notification:', error)
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    }
  }

  /**
   * Delete a notification
   */
  static async deleteNotification(notificationId: string, companyId: string) {
    try {
      // First check if the notification exists and belongs to the company
      const notification = await prisma.notification.findFirst({
        where: {
          id: notificationId,
          companyId
        }
      })

      if (!notification) {
        return { 
          success: false, 
          error: 'Notification not found or access denied' 
        }
      }

      // Delete the notification
      await prisma.notification.delete({
        where: {
          id: notificationId
        }
      })

      return { 
        success: true,
        message: 'Notification deleted successfully'
      }
    } catch (error) {
      console.error('Error deleting notification:', error)
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    }
  }

  /**
   * Create invoice-related notification
   */
  static async createInvoiceNotification(
    companyId: string,
    userId: string,
    invoiceId: string,
    action: "created" | "paid" | "overdue" | "sent",
    invoiceNumber: string,
    amount?: number
  ) {
    try {
      const title = action === "created" ? "Invoice Created" :
                   action === "paid" ? "Invoice Paid" :
                   action === "overdue" ? "Invoice Overdue" :
                   "Invoice Sent"
      
      const message = action === "created" ? 
        `Invoice ${invoiceNumber} has been created${amount ? ` (₹${amount})` : ""}` :
        action === "paid" ? 
        `Invoice ${invoiceNumber} has been paid${amount ? ` (₹${amount})` : ""}` :
        action === "overdue" ? 
        `Invoice ${invoiceNumber} is overdue${amount ? ` (₹${amount})` : ""}` :
        `Invoice ${invoiceNumber} has been sent${amount ? ` (₹${amount})` : ""}`

      const type = action === "overdue" ? "warning" : 
                   action === "paid" ? "success" : "info"

      const notification = await prisma.notification.create({
        data: {
          companyId,
          userId,
          title,
          message,
          type,
          actionUrl: `/invoices/${invoiceId}`,
          metadata: this.serializeMetadata({
            invoiceId,
            invoiceNumber,
            action,
            amount,
            type: 'invoice'
          }),
          isRead: false
        }
      })

      // Send push notification
      await this.sendToUser(userId, {
        title,
        body: message,
        data: {
          type: 'invoice',
          action,
          invoiceId,
          invoiceNumber,
          amount: amount?.toString() as any,
          actionUrl: `/invoices/${invoiceId}`
        }
      })

      return { 
        success: true, 
        data: notification 
      }
    } catch (error) {
      console.error('Error creating invoice notification:', error)
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    }
  }

  /**
   * Create project-related notification
   * Note: Creates notification in DB and sends push without duplicate logging
   */
  static async createProjectNotification(
    companyId: string,
    userId: string,
    projectId: string,
    action: "created" | "updated" | "deleted" | "completed",
    projectName: string
  ) {
    try {
      const title = action === "created" ? "Project Created" :
                   action === "updated" ? "Project Updated" :
                   action === "deleted" ? "Project Deleted" :
                   "Project Completed"
      
      const message = action === "created" ? 
        `New project "${projectName}" has been created` :
        action === "updated" ? 
        `Project "${projectName}" has been updated` :
        action === "deleted" ? 
        `Project "${projectName}" has been deleted` :
        `Project "${projectName}" has been completed`

      const type = action === "deleted" ? "warning" : 
                   action === "completed" ? "success" : "info"

      // Create notification in database
      const notification = await prisma.notification.create({
        data: {
          companyId,
          userId,
          title,
          message,
          type,
          actionUrl: `/projects/${projectId}`,
          metadata: JSON.stringify({
            projectId,
            projectName,
            action,
            type: 'project'
          })
        }
      })

      // Send push notification directly without logging (to avoid duplicate)
      try {
        if (adminMessaging) {
          const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { fcmToken: true }
          })

          if (user?.fcmToken && user.fcmToken.length >= 10) {
            try {
              await adminMessaging.send({
                token: user.fcmToken,
                notification: {
                  title,
                  body: message,
                },
                data: {
                  type: 'project',
                  action,
                  projectId,
                  projectName,
                  actionUrl: `/projects/${projectId}`,
                  click_action: `/projects/${projectId}`
                },
                android: {
                  notification: {
                    icon: 'ic_notification',
                    color: '#2196F3',
                    sound: 'default'
                  }
                },
                apns: {
                  payload: {
                    aps: {
                      sound: 'default',
                      badge: 1
                    }
                  }
                }
              })
            } catch (fcmError: any) {
              // Handle invalid tokens
              if (fcmError.code === 'messaging/invalid-registration-token' || 
                  fcmError.code === 'messaging/registration-token-not-registered') {
                await prisma.user.update({
                  where: { id: userId },
                  data: { fcmToken: null }
                })
              }
              // Don't fail if push notification fails
              console.error(`Failed to send push notification to user ${userId}:`, fcmError)
            }
          }
        }
      } catch (pushError) {
        // Don't fail if push notification fails
        console.error('Error sending push notification:', pushError)
      }

      return { 
        success: true, 
        data: notification 
      }
    } catch (error) {
      console.error('Error creating project notification:', error)
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    }
  }

  /**
   * Create maintenance-related notification
   */
  static async createMaintenanceNotification(
    companyId: string,
    userId: string,
    maintenanceId: string,
    action: "scheduled" | "due" | "completed" | "overdue" | "started",
    itemName: string,
    dueDate?: Date
  ) {
    try {
      const title = action === "scheduled" ? "Maintenance Scheduled" :
                   action === "due" ? "Maintenance Due" :
                   action === "started" ? "Maintenance Started" :
                   action === "completed" ? "Maintenance Completed" :
                   "Maintenance Overdue"
      
      const _df = dueDate ? await getCompanyDateFormat(companyId) : "DD/MM/YYYY"
      const fmtDue = dueDate ? formatDateServer(dueDate.toISOString(), _df) : ""
      const message = action === "scheduled" ?
        `Maintenance scheduled for ${itemName}${dueDate ? ` (Due: ${fmtDue})` : ""}` :
        action === "due" ?
        `Maintenance due for ${itemName}${dueDate ? ` (Due: ${fmtDue})` : ""}` :
        action === "started" ?
        `Maintenance started for ${itemName}${dueDate ? ` (Started: ${fmtDue})` : ""}` :
        action === "completed" ?
        `Maintenance completed for ${itemName}` :
        `Maintenance overdue for ${itemName}${dueDate ? ` (Was due: ${fmtDue})` : ""}`

      const type = action === "overdue" ? "error" : 
                   action === "due" ? "warning" :
                   action === "started" ? "info" :
                   action === "completed" ? "success" : "info"

      // Create notification in database
      const notification = await prisma.notification.create({
        data: {
          companyId,
          userId,
          title,
          message,
          type,
          actionUrl: `/maintenance`,
          metadata: this.serializeMetadata({
            maintenanceId,
            action,
            itemName,
            dueDate: dueDate?.toISOString(),
            type: 'maintenance'
          }),
          isRead: false
        }
      })

      // Send push notification directly without logging (to avoid duplicate)
      try {
        if (adminMessaging) {
          const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { fcmToken: true }
          })

          if (user?.fcmToken && user.fcmToken.length >= 10) {
            try {
              await adminMessaging.send({
                token: user.fcmToken,
                notification: {
                  title,
                  body: message,
                },
                data: {
                  type: 'maintenance',
                  action,
                  maintenanceId,
                  itemName,
                  dueDate: dueDate?.toISOString() || '',
                  actionUrl: `/maintenance`,
                  click_action: `/maintenance`
                },
                android: {
                  notification: {
                    icon: 'ic_notification',
                    color: '#2196F3',
                    sound: 'default'
                  }
                },
                apns: {
                  payload: {
                    aps: {
                      sound: 'default',
                      badge: 1
                    }
                  }
                }
              })
            } catch (fcmError: any) {
              // Handle invalid tokens
              if (fcmError.code === 'messaging/invalid-registration-token' || 
                  fcmError.code === 'messaging/registration-token-not-registered') {
                await prisma.user.update({
                  where: { id: userId },
                  data: { fcmToken: null }
                })
              }
              // Don't fail if push notification fails
              console.error(`Failed to send push notification to user ${userId}:`, fcmError)
            }
          }
        }
      } catch (pushError) {
        // Don't fail if push notification fails
        console.error('Error sending push notification:', pushError)
      }

      return { 
        success: true, 
        data: notification 
      }
    } catch (error) {
      console.error('Error creating maintenance notification:', error)
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    }
  }

  /**
   * Create ItemMaintenance reminder notification
   */
  static async createItemMaintenanceReminderNotification(
    companyId: string,
    userId: string,
    itemMaintenanceId: string,
    maintenanceRecordId: string,
    itemMaintenanceName: string,
    startDate: Date,
    reminderType: "3_days_before" | "same_day"
  ) {
    try {
      const title = reminderType === "3_days_before" 
        ? "Maintenance Reminder - 3 Days Before" 
        : "Maintenance Reminder - Due Today"
      
      const _df = await getCompanyDateFormat(companyId)
      const dateStr = formatDateServer(startDate.toISOString(), _df)
      const message = reminderType === "3_days_before"
        ? `Maintenance "${itemMaintenanceName}" is scheduled in 3 days (${dateStr}). Please prepare accordingly.`
        : `Maintenance "${itemMaintenanceName}" is due today (${dateStr}). Please start the maintenance tasks.`

      const type = reminderType === "3_days_before" ? "warning" : "error"

      // Create notification in database
      const notification = await prisma.notification.create({
        data: {
          companyId,
          userId,
          title,
          message,
          type,
          actionUrl: `/maintenance?view=${maintenanceRecordId}`,
          metadata: this.serializeMetadata({
            itemMaintenanceId,
            maintenanceRecordId,
            reminderType,
            reminderDate: new Date().toISOString().split('T')[0], // Today's date for duplicate checking
            itemMaintenanceName,
            startDate: startDate.toISOString(),
            type: 'item_maintenance_reminder'
          }),
          isRead: false
        }
      })

      // Send push notification
      try {
        if (adminMessaging) {
          const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { fcmToken: true }
          })

          if (user?.fcmToken && user.fcmToken.length >= 10) {
            try {
              await adminMessaging.send({
                token: user.fcmToken,
                notification: {
                  title,
                  body: message,
                },
                data: {
                  type: 'item_maintenance_reminder',
                  reminderType,
                  itemMaintenanceId,
                  maintenanceRecordId,
                  itemMaintenanceName,
                  startDate: startDate.toISOString(),
                  actionUrl: `/maintenance?view=${maintenanceRecordId}`,
                  click_action: `/maintenance?view=${maintenanceRecordId}`
                },
                android: {
                  notification: {
                    icon: 'ic_notification',
                    color: reminderType === "3_days_before" ? '#FF9800' : '#F44336',
                    sound: 'default'
                  }
                },
                apns: {
                  payload: {
                    aps: {
                      sound: 'default',
                      badge: 1
                    }
                  }
                }
              })
            } catch (fcmError: any) {
              // Handle invalid tokens
              if (fcmError.code === 'messaging/invalid-registration-token' || 
                  fcmError.code === 'messaging/registration-token-not-registered') {
                await prisma.user.update({
                  where: { id: userId },
                  data: { fcmToken: null }
                })
              }
              console.error(`[NotificationService] FCM error for user ${userId}:`, fcmError.message)
            }
          }
        }
      } catch (pushError) {
        console.error(`[NotificationService] Push notification error for user ${userId}:`, pushError)
        // Don't fail the whole operation if push fails
      }

      return { 
        success: true, 
        data: notification 
      }
    } catch (error) {
      console.error('Error creating item maintenance reminder notification:', error)
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    }
  }

  /**
   * Clean up invalid FCM tokens for all users
   * This can be run periodically to remove expired tokens
   */
  static async cleanupInvalidTokens() {
    try {
      console.log('Starting FCM token cleanup...')
      
      const users = await prisma.user.findMany({
        where: {
          fcmToken: { not: null }
        },
        select: {
          id: true,
          fcmToken: true
        }
      })

      let cleanedCount = 0
      
      for (const user of users) {
        if (!user.fcmToken || user.fcmToken.length < 10) {
          await prisma.user.update({
            where: { id: user.id },
            data: { fcmToken: null }
          })
          cleanedCount++
        }
      }

      console.log(`FCM token cleanup completed. Removed ${cleanedCount} invalid tokens.`)
      return { success: true, cleanedCount }
    } catch (error) {
      console.error('Error during FCM token cleanup:', error)
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' }
    }
  }
}