import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const page = Number.parseInt(searchParams.get("page") || "1")
    const limit = Number.parseInt(searchParams.get("limit") || "20")
    const action = searchParams.get("action") || undefined
    const startDate = searchParams.get("startDate") || undefined
    const endDate = searchParams.get("endDate") || undefined

    const skip = (page - 1) * limit

    // Build where clause
    const where: any = {
      userId: user.id,
    }

    if (action && action !== "all") {
      where.action = action
    }

    if (startDate || endDate) {
      where.createdAt = {}
      if (startDate) {
        where.createdAt.gte = new Date(startDate)
      }
      if (endDate) {
        where.createdAt.lte = new Date(endDate)
      }
    }

    // Get total count for pagination
    const totalCount = await prisma.userActivityLog.count({ where })

    // Get activities with pagination
    const activities = await prisma.userActivityLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      select: {
        id: true,
        action: true,
        description: true,
        ipAddress: true,
        userAgent: true,
        metadata: true,
        createdAt: true,
      },
    })

    // Format activities for the UI
    const formattedActivities = activities.map((activity) => {
      const deviceInfo = activity.userAgent ? parseUserAgent(activity.userAgent) : "Unknown Device"
      
      // Safely parse metadata with error handling
      let metadata = {}
      try {
        if (activity.metadata && typeof activity.metadata === 'string') {
          metadata = JSON.parse(activity.metadata)
        } else if (activity.metadata && typeof activity.metadata === 'object') {
          metadata = activity.metadata
        }
      } catch (error) {
        console.warn(`Failed to parse metadata for activity ${activity.id}:`, error)
        metadata = {}
      }

      return {
        id: activity.id,
        action: formatActionDescription(activity.action, activity.description || undefined),
        description: activity.description,
        project: getProjectFromMetadata(metadata),
        timestamp: new Date(activity.createdAt).toLocaleString("en-US", {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        }),
        device: deviceInfo,
        ip: activity.ipAddress || "Unknown IP",
        metadata: metadata,
        rawAction: activity.action,
      }
    })

    const totalPages = Math.ceil(totalCount / limit)

    return NextResponse.json({
      success: true,
      data: formattedActivities,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    })
  } catch (error) {
    console.error("Error fetching activity logs:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

function parseUserAgent(userAgent: string): string {
  if (userAgent.includes("Mobile") || userAgent.includes("Android") || userAgent.includes("iPhone")) {
    if (userAgent.includes("Safari") && !userAgent.includes("Chrome")) {
      return "Mobile - Safari"
    } else if (userAgent.includes("Chrome")) {
      return "Mobile - Chrome"
    }
    return "Mobile - Unknown"
  } else if (userAgent.includes("Tablet") || userAgent.includes("iPad")) {
    return "Tablet - Safari"
  } else {
    if (userAgent.includes("Chrome")) {
      return "Desktop - Chrome"
    } else if (userAgent.includes("Firefox")) {
      return "Desktop - Firefox"
    } else if (userAgent.includes("Safari")) {
      return "Desktop - Safari"
    } else if (userAgent.includes("Edge")) {
      return "Desktop - Edge"
    }
    return "Desktop - Unknown"
  }
}

function formatActionDescription(action: string, description?: string): string {
  const actionMap: Record<string, string> = {
    profile_updated: "Updated profile details",
    password_changed: "Changed password",
    notification_preferences_updated: "Updated notification preferences",
    security_settings_updated: "Updated security settings",
    login: "Logged in",
    logout: "Logged out",
    project_created: "Created project",
    purchase_order_created: "Created purchase order",
    receiving_created: "Created receiving record",
    inventory_item_created: "Created inventory item",
    supplier_created: "Created supplier",
    invoice_created: "Created invoice",
    invoice_marked_paid: "Marked invoice as paid",
    notification_created: "Created notification",
    notifications_mark_all_read: "Marked all notifications as read",
  }
  
  return actionMap[action] || description || "Unknown activity"
}

function getProjectFromMetadata(metadata: any): string {
  if (metadata.projectName) {
    return metadata.projectName
  }
  if (metadata.projectId) {
    return `Project ${metadata.projectId.slice(-6)}`
  }
  if (metadata.invoiceNumber) {
    return `Invoice ${metadata.invoiceNumber}`
  }
  if (metadata.orderNumber) {
    return `PO ${metadata.orderNumber}`
  }
  if (metadata.receivingNumber) {
    return `Receiving ${metadata.receivingNumber}`
  }
  if (metadata.itemName) {
    return `Item ${metadata.itemName}`
  }
  if (metadata.supplierName) {
    return `Supplier ${metadata.supplierName}`
  }
  return "General Activity"
}
