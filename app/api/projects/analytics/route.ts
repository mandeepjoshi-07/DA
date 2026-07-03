import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

// Returns aggregate analytics for the Projects Reports page.
// Optional query params: dateFrom (YYYY-MM-DD), dateTo (YYYY-MM-DD).
// When omitted, defaults to the last 90 days.
export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const dateFromParam = searchParams.get("dateFrom")
    const dateToParam = searchParams.get("dateTo")

    const now = new Date()
    const defaultFrom = new Date(now)
    defaultFrom.setDate(defaultFrom.getDate() - 89)
    defaultFrom.setHours(0, 0, 0, 0)

    const dateFrom = dateFromParam
      ? (() => { const d = new Date(dateFromParam); d.setHours(0, 0, 0, 0); return d })()
      : defaultFrom
    const dateTo = dateToParam
      ? (() => { const d = new Date(dateToParam); d.setHours(23, 59, 59, 999); return d })()
      : now

    const companyWhere = { companyId: user.companyId } as any
    // rangeWhere: projects created within the selected date range
    const rangeWhere = {
      ...companyWhere,
      createdAt: { gte: dateFrom, lte: dateTo },
    }
    // updatedInRange: for events that happen at update time (completion, cancellation)
    const updatedInRange = { gte: dateFrom, lte: dateTo }

    // Always-relative time-window helpers
    const startOfToday = new Date(now)
    startOfToday.setHours(0, 0, 0, 0)
    const startOfWeek = new Date(startOfToday)
    startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay())
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)

    const [
      totalAll,
      totalRange,
      todayCount,
      weekCount,
      monthCount,
      byStatusRaw,
      byPriorityRaw,
      byProjectTypeRaw,
      managerGroupRaw,
      completedInRange,
      completedAll,
      cancelledInRange,
      activeInRange,
      overdueRange,
      pipelineBudget,
      completedBudget,
      largest,
      recentCompletions,
    ] = await Promise.all([
      prisma.project.count({ where: companyWhere }),
      prisma.project.count({ where: rangeWhere }),
      prisma.project.count({ where: { ...companyWhere, createdAt: { gte: startOfToday } } }),
      prisma.project.count({ where: { ...companyWhere, createdAt: { gte: startOfWeek } } }),
      prisma.project.count({ where: { ...companyWhere, createdAt: { gte: startOfMonth } } }),

      prisma.project.groupBy({ by: ["status"], where: rangeWhere, _count: { _all: true } }),
      prisma.project.groupBy({ by: ["priority"], where: rangeWhere, _count: { _all: true } }),
      prisma.project.groupBy({ by: ["projectType"], where: rangeWhere, _count: { _all: true } }),

      prisma.project.groupBy({
        by: ["projectManagerId", "status"],
        where: rangeWhere,
        _count: { _all: true },
      }),

      // Bug fix #6: completed in range = completed (updatedAt) within range, not created in range
      prisma.project.findMany({
        where: {
          ...companyWhere,
          status: { in: ["completed", "Completed"] },
          updatedAt: updatedInRange,
        },
        select: { id: true, createdAt: true, updatedAt: true, startDate: true, endDate: true },
      }),
      prisma.project.count({
        where: { ...companyWhere, status: { in: ["completed", "Completed"] } },
      }),
      // Bug fix #7: cancelled in range = cancelled (updatedAt) within range
      prisma.project.count({
        where: {
          ...companyWhere,
          status: { in: ["cancelled", "Cancelled"] },
          updatedAt: updatedInRange,
        },
      }),
      // Bug fix #8: added "in_progress" variant
      prisma.project.count({
        where: {
          ...rangeWhere,
          status: { in: ["in progress", "In Progress", "in_progress"] },
        },
      }),
      // Bug fix #1: overdue scoped to rangeWhere (created in range), not all-time
      prisma.project.count({
        where: {
          ...rangeWhere,
          endDate: { lt: dateTo },
          status: { notIn: ["completed", "Completed", "cancelled", "Cancelled"] },
        },
      }),
      // Bug fix #2: pipeline budget scoped to projects created in range that are still active
      prisma.project.aggregate({
        where: {
          ...rangeWhere,
          status: { notIn: ["completed", "Completed", "cancelled", "Cancelled"] },
        },
        _sum: { budget: true },
      }),
      // Bug fix #3: completed budget = projects completed within the range
      prisma.project.aggregate({
        where: {
          ...companyWhere,
          status: { in: ["completed", "Completed"] },
          updatedAt: updatedInRange,
        },
        _sum: { budget: true },
      }),
      // Bug fix #4: largest scoped to projects created in range
      prisma.project.findFirst({
        where: { ...rangeWhere, budget: { not: null } },
        orderBy: { budget: "desc" },
        select: { id: true, name: true, clientName: true, budget: true, status: true },
      }),
      // Bug fix #5: recent completions scoped to completions within range
      prisma.project.findMany({
        where: {
          ...companyWhere,
          status: { in: ["completed", "Completed"] },
          updatedAt: updatedInRange,
        },
        orderBy: { updatedAt: "desc" },
        take: 5,
        select: {
          id: true,
          name: true,
          clientName: true,
          budget: true,
          updatedAt: true,
          startDate: true,
          endDate: true,
        },
      }),
    ])

    // Daily trend within range — raw SQL for cheap DATE() bucketing.
    const trendRows = await prisma.$queryRawUnsafe<{ day: string; cnt: bigint }[]>(
      `SELECT DATE(createdAt) AS day, COUNT(*) AS cnt
         FROM projects
        WHERE companyId = ?
          AND createdAt >= ?
          AND createdAt <= ?
        GROUP BY DATE(createdAt)
        ORDER BY day ASC`,
      user.companyId,
      dateFrom,
      dateTo
    )
    const trend = trendRows.map((r) => ({
      date: typeof r.day === "string" ? r.day : new Date(r.day).toISOString().slice(0, 10),
      count: Number(r.cnt),
    }))

    // Average completion duration for completed-in-range projects.
    let avgCompletionDays: number | null = null
    if (completedInRange.length > 0) {
      const days = completedInRange
        .map((p) => {
          const start = p.startDate ? new Date(p.startDate).getTime() : new Date(p.createdAt).getTime()
          const end = p.endDate ? new Date(p.endDate).getTime() : new Date(p.updatedAt).getTime()
          return (end - start) / (1000 * 60 * 60 * 24)
        })
        .filter((v) => Number.isFinite(v) && v >= 0)
      if (days.length > 0) {
        avgCompletionDays = Math.round((days.reduce((s, d) => s + d, 0) / days.length) * 10) / 10
      }
    }

    // Resolve project-manager names for the top-managers table.
    const managerIds = Array.from(
      new Set(managerGroupRaw.map((r) => r.projectManagerId).filter((id): id is string => !!id))
    )
    const managers = managerIds.length
      ? await prisma.user.findMany({
          where: { id: { in: managerIds } },
          select: { id: true, firstName: true, lastName: true, email: true },
        })
      : []
    const mgrMap = new Map(managers.map((m) => [m.id, m]))

    type MgrRow = {
      managerId: string | null
      name: string
      total: number
      completed: number
      completionRate: number
    }
    const mgrAgg = new Map<string, MgrRow>()
    for (const row of managerGroupRaw) {
      const key = row.projectManagerId ?? "__unassigned__"
      const existing = mgrAgg.get(key)
      const count = (row as any)._count?._all ?? 0
      const isComplete = ["completed", "Completed"].includes(String(row.status))
      if (existing) {
        existing.total += count
        if (isComplete) existing.completed += count
      } else {
        const u = row.projectManagerId ? mgrMap.get(row.projectManagerId) : null
        const name = u ? `${u.firstName} ${u.lastName}`.trim() : "Unassigned"
        mgrAgg.set(key, {
          managerId: row.projectManagerId,
          name,
          total: count,
          completed: isComplete ? count : 0,
          completionRate: 0,
        })
      }
    }
    const topManagers = Array.from(mgrAgg.values())
      .map((r) => ({
        ...r,
        completionRate: r.total > 0 ? Math.round((r.completed / r.total) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10)

    return NextResponse.json({
      success: true,
      data: {
        range: { from: dateFrom.toISOString(), to: dateTo.toISOString() },
        summary: {
          totalAll,
          totalRange,
          today: todayCount,
          week: weekCount,
          month: monthCount,
          activeInRange,
          completedAll,
          completedInRange: completedInRange.length,
          cancelledInRange,
          overdue: overdueRange,
          avgCompletionDays,
          pipelineBudget: Number(pipelineBudget._sum.budget ?? 0),
          completedBudget: Number(completedBudget._sum.budget ?? 0),
        },
        byStatus: byStatusRaw.map((r) => ({
          key: String(r.status),
          count: (r as any)._count?._all ?? 0,
        })),
        byPriority: byPriorityRaw.map((r) => ({
          key: String(r.priority),
          count: (r as any)._count?._all ?? 0,
        })),
        byProjectType: byProjectTypeRaw.map((r) => ({
          key: r.projectType ?? "Unspecified",
          count: (r as any)._count?._all ?? 0,
        })),
        trend,
        topManagers,
        largest: largest
          ? {
              id: largest.id,
              name: largest.name,
              clientName: largest.clientName,
              budget: largest.budget == null ? null : Number(largest.budget),
              status: largest.status,
            }
          : null,
        recentCompletions: recentCompletions.map((p) => ({
          id: p.id,
          name: p.name,
          clientName: p.clientName,
          budget: p.budget == null ? null : Number(p.budget),
          completedAt: p.updatedAt,
          startDate: p.startDate,
          endDate: p.endDate,
        })),
      },
    })
  } catch (error: any) {
    console.error("Get project analytics error:", error)
    return NextResponse.json(
      {
        success: false,
        error: process.env.NODE_ENV === "production" ? "Failed to load analytics" : (error?.message || "Failed"),
      },
      { status: 500 }
    )
  }
}
