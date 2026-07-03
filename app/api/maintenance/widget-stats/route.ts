import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const now = new Date()
    // Set to start of today for accurate date comparison (overdue check)
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999) // End of last day of month

    // Get only the widget counts in parallel for efficiency
    const [
      scheduledThisMonth,
      completedThisMonth,
      overdue,
      totalEquipment,
      highPriorityCount,
      monthlyCostResult,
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

      // Completed this month - count if status is completed
      // If completedDate exists, check it's in this month
      // If no completedDate, check updatedAt is in this month (likely completed this month)
      prisma.maintenanceRecord.count({
        where: {
          companyId: user.companyId!,
          status: "completed",
          OR: [
            {
              completedDate: {
                gte: startOfMonth,
                lte: endOfMonth,
              },
            },
            {
              completedDate: null,
              updatedAt: {
                gte: startOfMonth,
                lte: endOfMonth,
              },
            },
          ],
        },
      }),

      // Overdue maintenance - scheduled date is past today AND status is not completed/cancelled
      prisma.maintenanceRecord.count({
        where: {
          companyId: user.companyId!,
          status: {
            in: ["scheduled", "in_progress", "overdue"],
          },
          scheduledDate: {
            lt: startOfToday,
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
      }).then(result => result.length),

      // High priority count from scheduled this month
      prisma.maintenanceRecord.count({
        where: {
          companyId: user.companyId!,
          scheduledDate: {
            gte: startOfMonth,
            lte: endOfMonth,
          },
          priority: "high",
        },
      }),

      // Total cost of completed maintenance this month
      prisma.maintenanceRecord.aggregate({
        where: {
          companyId: user.companyId!,
          status: "completed",
          completedDate: { gte: startOfMonth, lte: endOfMonth },
          cost: { not: null },
        },
        _sum: { cost: true },
      }),
    ])

    return NextResponse.json({
      success: true,
      data: {
        scheduledThisMonth,
        completedThisMonth,
        overdue,
        totalEquipment,
        highPriorityCount,
        monthlyCost: Number(monthlyCostResult._sum.cost ?? 0),
      },
    })
  } catch (error) {
    console.error("Get maintenance widget stats error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

