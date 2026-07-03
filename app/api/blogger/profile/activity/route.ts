import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (user.role?.toLowerCase() !== "blogger") return NextResponse.json({ error: "Blogger access required" }, { status: 403 })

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
        action: formatBloggerActionName(activity.action),
        description: activity.description || formatBloggerActionDescription(activity.action),
        timestamp: activity.createdAt.toISOString().replace("T", " ").substring(0, 19),
        ip: activity.ipAddress || "unknown",
        status: status,
      }
    })

    return NextResponse.json({ success: true, data: formattedActivities })
  } catch (error) {
    console.error("Error fetching blogger activity logs:", error)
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

function formatBloggerActionName(action: string): string {
  const actionMap: Record<string, string> = {
    blogger_profile_updated: "Profile Update",
    blogger_password_changed: "Password Change",
    blogger_security_settings_updated: "Security Update",
    login: "Login",
    logout: "Logout",
    blog_created: "Blog Created",
    blog_updated: "Blog Updated",
    blog_deleted: "Blog Deleted",
    blog_published: "Blog Published",
    failed_login: "Failed Login",
  }

  return actionMap[action] || "Activity"
}

function formatBloggerActionDescription(action: string): string {
  const descriptionMap: Record<string, string> = {
    blogger_profile_updated: "Updated profile information",
    blogger_password_changed: "Changed account password",
    blogger_security_settings_updated: "Modified security settings",
    login: "Successful login",
    logout: "Logged out of the system",
    blog_created: "Created a new blog post",
    blog_updated: "Updated a blog post",
    blog_deleted: "Deleted a blog post",
    blog_published: "Published a blog post",
    failed_login: "Failed login attempt - incorrect password",
  }

  return descriptionMap[action] || "Performed blog management task"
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

