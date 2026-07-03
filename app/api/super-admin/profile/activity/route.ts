import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdmin } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireSuperAdmin(request)
    if (authResult instanceof NextResponse) return authResult
    const user = authResult

    const activities = await prisma.userActivityLog.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        action: true,
        description: true,
        ipAddress: true,
        userAgent: true,
        createdAt: true,
      },
    })

    // Format activities for the UI
    const formattedActivities = activities.map((activity) => {
      const deviceInfo = activity.userAgent ? parseUserAgent(activity.userAgent) : "Unknown Device"
      const status = determineActivityStatus(activity.action)

      return {
        id: Number.parseInt(activity.id.slice(-6), 16), // Convert to number for UI compatibility
        action: formatSuperAdminActionName(activity.action),
        description: activity.description || formatSuperAdminActionDescription(activity.action),
        timestamp: activity.createdAt.toISOString().replace("T", " ").substring(0, 19),
        ip: activity.ipAddress || "unknown",
        status: status,
      }
    })

    return NextResponse.json(formattedActivities)
  } catch (error) {
    console.error("Error fetching super admin activity logs:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

function parseUserAgent(userAgent: string): string {
  if (userAgent.includes("Mobile") || userAgent.includes("Android") || userAgent.includes("iPhone")) {
    if (userAgent.includes("Safari") && !userAgent.includes("Chrome")) {
      return "Mobile Safari"
    } else if (userAgent.includes("Chrome")) {
      return "Mobile Chrome"
    }
    return "Mobile Browser"
  } else if (userAgent.includes("Tablet") || userAgent.includes("iPad")) {
    return "Tablet Safari"
  } else {
    if (userAgent.includes("Chrome")) {
      return "Chrome on macOS"
    } else if (userAgent.includes("Firefox")) {
      return "Firefox"
    } else if (userAgent.includes("Safari")) {
      return "Safari"
    } else if (userAgent.includes("Edge")) {
      return "Edge"
    }
    return "Desktop Browser"
  }
}

function formatSuperAdminActionName(action: string): string {
  const actionMap: Record<string, string> = {
    super_admin_profile_updated: "Settings Update",
    super_admin_password_changed: "Password Change",
    super_admin_security_settings_updated: "Security Update",
    login: "Login",
    logout: "Logout",
    tenant_created: "User Management",
    tenant_updated: "User Management",
    tenant_deleted: "User Management",
    feature_updated: "Feature Management",
    system_settings_updated: "System Configuration",
    database_backup: "Database Backup",
    failed_login: "Failed Login",
  }

  return actionMap[action] || "System Activity"
}

function formatSuperAdminActionDescription(action: string): string {
  const descriptionMap: Record<string, string> = {
    super_admin_profile_updated: "Updated system configuration settings",
    super_admin_password_changed: "Changed account password",
    super_admin_security_settings_updated: "Modified security settings",
    login: "Successful login from Chrome on macOS",
    logout: "Logged out of the system",
    tenant_created: "Created new tenant account for HVAC Pro Solutions",
    tenant_updated: "Updated tenant configuration",
    tenant_deleted: "Removed tenant account",
    feature_updated: "Modified system features",
    system_settings_updated: "Updated global system settings",
    database_backup: "Initiated manual database backup",
    failed_login: "Failed login attempt - incorrect password",
  }

  return descriptionMap[action] || "Performed system administration task"
}

function determineActivityStatus(action: string): string {
  if (action.includes("failed") || action.includes("error")) {
    return "failed"
  } else if (action.includes("warning") || action.includes("alert")) {
    return "warning"
  } else {
    return "success"
  }
}
