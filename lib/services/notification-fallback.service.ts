/**
 * Fallback Notification Service
 * 
 * This service provides basic notification functionality when Firebase Admin SDK
 * is not available. It logs notifications to the database and console.
 */

import { prisma } from '@/lib/db'

export interface NotificationPayload {
  title: string
  body: string
  data?: Record<string, string>
  tag?: string
}

export class NotificationFallbackService {
  /**
   * Log notification to database (fallback when Firebase Admin is not available)
   */
  static async logNotification(userId: string, payload: NotificationPayload) {
    try {
      await prisma.notification.create({
        data: {
          userId,
          title: payload.title,
          message: payload.body,
          type: payload.data?.type || 'general',
          data: payload.data || {},
          isRead: false,
        }
      })
      
      console.log(`📱 [FALLBACK] Notification logged for user ${userId}:`, payload.title)
      return { success: true }
    } catch (error) {
      console.error('Error logging notification:', error)
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' }
    }
  }

  /**
   * Send notification to a specific user (fallback)
   */
  static async sendToUser(userId: string, payload: NotificationPayload) {
    console.log(`📱 [FALLBACK] Would send notification to user ${userId}:`, payload.title)
    return await this.logNotification(userId, payload)
  }

  /**
   * Send notification to multiple users (fallback)
   */
  static async sendToUsers(userIds: string[], payload: NotificationPayload) {
    console.log(`📱 [FALLBACK] Would send notification to ${userIds.length} users:`, payload.title)
    
    const results = await Promise.allSettled(
      userIds.map(userId => this.logNotification(userId, payload))
    )

    const successful = results.filter(result => 
      result.status === 'fulfilled' && result.value.success
    ).length

    return {
      success: successful > 0,
      sent: successful,
      total: userIds.length,
      message: 'Notifications logged to database (Firebase Admin not available)'
    }
  }

  /**
   * Send notification to all workers in a company (fallback)
   */
  static async sendToWorkers(companyId: string, payload: NotificationPayload) {
    try {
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
   * Notify worker assignment (fallback)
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
   * Notify task assignment (fallback)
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
   * Notify project update (fallback)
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
}
