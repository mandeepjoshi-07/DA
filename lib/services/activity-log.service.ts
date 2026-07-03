import { prisma } from "@/lib/db"

export type UserActivityAction =
  | "login"
  | "logout"
  | "profile_updated"
  | "password_changed"
  | "notification_preferences_updated"
  | string

export interface LogUserActivityInput {
  userId: string
  action: UserActivityAction
  description?: string
  ipAddress?: string | null
  userAgent?: string | null
  metadata?: Record<string, unknown>
}

export interface LogActivityInput {
  userId: string
  companyId: string
  action: string
  description?: string
  entityType?: string
  entityId?: string
  metadata?: Record<string, unknown>
}

export class ActivityLogService {
  static extractRequestContext(request: Request) {
    const ipAddress =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      undefined
    const userAgent = request.headers.get("user-agent")?.substring(0, 255) || undefined
    return { ipAddress, userAgent }
  }

  static async logUserActivity(input: LogUserActivityInput) {
    try {
      const activity = await prisma.userActivityLog.create({
        data: {
          userId: input.userId,
          action: input.action,
          description: input.description,
          ipAddress: input.ipAddress?.toString().slice(0, 64),
          userAgent: input.userAgent?.toString().slice(0, 255),
          metadata: input.metadata ? JSON.stringify(input.metadata) : null,
        },
      })

      return { success: true as const, data: activity }
    } catch (error) {
      console.error("logUserActivity error:", error)
      return { success: false as const, error: "Failed to log user activity" }
    }
  }

  static async logActivity(input: LogActivityInput) {
    try {
      // For now, we'll use the userActivityLog table
      // In the future, you might want to create a separate activity log table
      const activity = await prisma.userActivityLog.create({
        data: {
          userId: input.userId,
          action: input.action,
          description: input.description,
          metadata: JSON.stringify({
            ...input.metadata,
            companyId: input.companyId,
            entityType: input.entityType,
            entityId: input.entityId,
          }),
        },
      })

      return { success: true as const, data: activity }
    } catch (error) {
      console.error("logActivity error:", error)
      return { success: false as const, error: "Failed to log activity" }
    }
  }
}


