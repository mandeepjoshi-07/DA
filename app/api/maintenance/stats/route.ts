import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const now = new Date()
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0)

    // Get various maintenance statistics
    const [
      scheduledThisMonth,
      completedThisMonth,
      overdue,
      totalEquipment,
      recentMaintenance,
      upcomingMaintenance,
      equipmentStatus,
      maintenanceByType,
      maintenanceByPriority,
      costAnalytics
    ] = await Promise.all([
      // Scheduled this month
      prisma.maintenanceRecord.count({
        where: {
          companyId: user.companyId!,
          scheduledDate: {
            gte: startOfMonth,
            lte: endOfMonth,
          },
        },
      }),

      // Completed this month
      prisma.maintenanceRecord.count({
        where: {
          companyId: user.companyId!,
          status: "completed",
          completedDate: {
            gte: startOfMonth,
            lte: endOfMonth,
          },
        },
      }),

      // Overdue maintenance
      prisma.maintenanceRecord.count({
        where: {
          companyId: user.companyId!,
          status: {
            in: ["scheduled", "in_progress"],
          },
          scheduledDate: {
            lt: now,
          },
        },
      }),

      // Total unique equipment (count distinct equipment names)
      prisma.maintenanceRecord.groupBy({
        by: ['equipmentName'],
        where: {
          companyId: user.companyId!,
        },
        _count: {
          equipmentName: true,
        },
      }),

      // Recent maintenance (last 5 completed)
      prisma.maintenanceRecord.findMany({
        where: {
          companyId: user.companyId!,
          status: "completed",
        },
        include: {
          assignedUser: {
            select: {
              firstName: true,
              lastName: true,
            },
          },
        },
        orderBy: { completedDate: "desc" },
        take: 5,
      }),

      // Upcoming maintenance (next 10)
      prisma.maintenanceRecord.findMany({
        where: {
          companyId: user.companyId!,
          status: {
            in: ["scheduled", "in_progress"],
          },
          scheduledDate: {
            gte: now,
          },
        },
        include: {
          assignedUser: {
            select: {
              firstName: true,
              lastName: true,
            },
          },
        },
        orderBy: { scheduledDate: "asc" },
        take: 10,
      }),

      // Equipment status overview
      prisma.maintenanceRecord.groupBy({
        by: ['status'],
        where: {
          companyId: user.companyId!,
        },
        _count: {
          status: true,
        },
      }),

      // Maintenance by type
      prisma.maintenanceRecord.groupBy({
        by: ['type'],
        where: {
          companyId: user.companyId!,
        },
        _count: {
          type: true,
        },
      }),

      // Maintenance by priority
      prisma.maintenanceRecord.groupBy({
        by: ['priority'],
        where: {
          companyId: user.companyId!,
        },
        _count: {
          priority: true,
        },
      }),

      // Cost analytics for this month
      prisma.maintenanceRecord.aggregate({
        where: {
          companyId: user.companyId!,
          status: "completed",
          completedDate: {
            gte: startOfMonth,
            lte: endOfMonth,
          },
          cost: {
            not: null,
          },
        },
        _sum: {
          cost: true,
        },
        _avg: {
          cost: true,
        },
        _count: {
          cost: true,
        },
      }),
    ])

    // Calculate high priority count from scheduled this month
    const highPriorityCount = await prisma.maintenanceRecord.count({
      where: {
        companyId: user.companyId!,
        scheduledDate: {
          gte: startOfMonth,
          lte: endOfMonth,
        },
        priority: "high",
      },
    })

    // Process equipment status for dashboard
    const equipmentStatusSummary = {
      operational: 0,
      needsAttention: 0,
      critical: 0,
    }

    // Calculate equipment status based on recent maintenance
    const totalUniqueEquipment = totalEquipment.length
    const criticalEquipment = await prisma.maintenanceRecord.count({
      where: {
        companyId: user.companyId!,
        priority: "critical",
        status: {
          in: ["scheduled", "in_progress", "overdue"],
        },
      },
    })

    const needsAttentionEquipment = await prisma.maintenanceRecord.count({
      where: {
        companyId: user.companyId!,
        priority: "high",
        status: {
          in: ["scheduled", "in_progress"],
        },
      },
    })

    equipmentStatusSummary.critical = criticalEquipment
    equipmentStatusSummary.needsAttention = needsAttentionEquipment
    equipmentStatusSummary.operational = Math.max(0, totalUniqueEquipment - criticalEquipment - needsAttentionEquipment)

    return NextResponse.json({
      success: true,
      data: {
        overview: {
          scheduledThisMonth,
          completedThisMonth,
          overdue,
          totalEquipment: totalUniqueEquipment,
          highPriorityCount,
        },
        recentMaintenance,
        upcomingMaintenance,
        equipmentStatus: equipmentStatusSummary,
        analytics: {
          maintenanceByType,
          maintenanceByPriority,
          equipmentStatus,
          costAnalytics: {
            totalCost: Number(costAnalytics._sum?.cost ?? 0),
            averageCost: Number(costAnalytics._avg?.cost ?? 0),
            recordsWithCost: (costAnalytics._count as any)?.cost ?? 0,
          },
        },
      },
    })
  } catch (error) {
    console.error("Get maintenance stats error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
