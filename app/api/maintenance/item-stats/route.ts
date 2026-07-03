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
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())

    // Fetch all maintenance records grouped by inventoryItemId
    const records = await prisma.maintenanceRecord.findMany({
      where: {
        companyId: user.companyId!,
        inventoryItemId: { not: null },
      },
      select: {
        inventoryItemId: true,
        status: true,
        scheduledDate: true,
        completedDate: true,
        cost: true,
      },
      orderBy: { scheduledDate: "desc" },
    })

    // Group by inventoryItemId and compute stats
    const statsMap = new Map<string, {
      lastServiceDate: Date | null
      nextDueDate: Date | null
      overdueCount: number
      totalRecords: number
      completedCount: number
      totalCost: number
    }>()

    for (const r of records) {
      if (!r.inventoryItemId) continue
      if (!statsMap.has(r.inventoryItemId)) {
        statsMap.set(r.inventoryItemId, {
          lastServiceDate: null,
          nextDueDate: null,
          overdueCount: 0,
          totalRecords: 0,
          completedCount: 0,
          totalCost: 0,
        })
      }
      const stat = statsMap.get(r.inventoryItemId)!
      stat.totalRecords++
      stat.totalCost += r.cost ? Number(r.cost) : 0

      if (r.status === "completed") {
        stat.completedCount++
        const completedAt = r.completedDate || r.scheduledDate
        if (completedAt && (!stat.lastServiceDate || completedAt > stat.lastServiceDate)) {
          stat.lastServiceDate = completedAt
        }
      }

      // Next due = earliest future scheduled date that is not completed/cancelled
      if (
        r.scheduledDate &&
        r.scheduledDate >= startOfToday &&
        !["completed", "cancelled"].includes(r.status)
      ) {
        if (!stat.nextDueDate || r.scheduledDate < stat.nextDueDate) {
          stat.nextDueDate = r.scheduledDate
        }
      }

      // Overdue = past scheduled date, not completed/cancelled
      if (
        r.scheduledDate &&
        r.scheduledDate < startOfToday &&
        !["completed", "cancelled"].includes(r.status)
      ) {
        stat.overdueCount++
      }
    }

    // Convert to array with health score
    const result: Record<string, any> = {}
    for (const [itemId, stat] of statsMap.entries()) {
      // Health score: start at 100, deduct for overdue (-25 each, max -75), and no service in long time (-15)
      let score = 100
      score -= Math.min(stat.overdueCount * 25, 75)

      if (stat.lastServiceDate) {
        const daysSinceService = Math.floor(
          (now.getTime() - stat.lastServiceDate.getTime()) / (1000 * 60 * 60 * 24)
        )
        if (daysSinceService > 365) score -= 20
        else if (daysSinceService > 180) score -= 10
      } else if (stat.totalRecords > 0) {
        // Records exist but none completed
        score -= 15
      }

      score = Math.max(0, score)

      result[itemId] = {
        lastServiceDate: stat.lastServiceDate,
        nextDueDate: stat.nextDueDate,
        overdueCount: stat.overdueCount,
        totalRecords: stat.totalRecords,
        completedCount: stat.completedCount,
        totalCost: stat.totalCost,
        healthScore: score,
        healthLabel:
          score >= 80 ? "good" : score >= 50 ? "fair" : score > 0 ? "poor" : "critical",
      }
    }

    return NextResponse.json({ success: true, data: result })
  } catch (error) {
    console.error("Item stats error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
