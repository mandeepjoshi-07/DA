import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

// Returns aggregated analytics for the CRM Reports page.
// Optional query params: dateFrom (YYYY-MM-DD), dateTo (YYYY-MM-DD).
// When omitted, defaults to the last 90 days.
export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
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

    const companyWhere = { companyId: user.companyId as any }
    // rangeWhere: enquiries created within the selected date range
    const rangeWhere = {
      ...companyWhere,
      createdAt: { gte: dateFrom, lte: dateTo },
    }
    // updatedInRange: for events that happen at update time (conversion, cancellation)
    const updatedInRange = { gte: dateFrom, lte: dateTo }

    // ── Time-window helpers (always relative to "now", independent of range) ──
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
      bySourceRaw,
      byProjectTypeRaw,
      assigneeGroupRaw,
      convertedInRange,
      convertedAll,
      cancelledInRange,
      pipelineBudgetSum,
      wonBudgetSum,
      recentConversions,
    ] = await Promise.all([
      prisma.enquiry.count({ where: companyWhere }),
      prisma.enquiry.count({ where: rangeWhere }),
      prisma.enquiry.count({ where: { ...companyWhere, createdAt: { gte: startOfToday } } }),
      prisma.enquiry.count({ where: { ...companyWhere, createdAt: { gte: startOfWeek } } }),
      prisma.enquiry.count({ where: { ...companyWhere, createdAt: { gte: startOfMonth } } }),

      prisma.enquiry.groupBy({
        by: ["status"],
        where: rangeWhere,
        _count: { _all: true },
      }),
      prisma.enquiry.groupBy({
        by: ["priority"],
        where: rangeWhere,
        _count: { _all: true },
      }),
      prisma.enquiry.groupBy({
        by: ["source"],
        where: rangeWhere,
        _count: { _all: true },
      }),
      prisma.enquiry.groupBy({
        by: ["projectType"],
        where: rangeWhere,
        _count: { _all: true },
      }),

      prisma.enquiry.groupBy({
        by: ["assignedToId", "status"],
        where: rangeWhere,
        _count: { _all: true },
      }),

      // Bug fix #2: converted in range = status updated to converted within range, not created in range
      prisma.enquiry.findMany({
        where: {
          ...companyWhere,
          status: "converted",
          convertedToProjectId: { not: null },
          updatedAt: updatedInRange,
        },
        select: { id: true, createdAt: true, convertedProject: { select: { createdAt: true } } },
      }),
      prisma.enquiry.count({ where: { ...companyWhere, status: "converted" } }),
      // Bug fix #3: cancelled in range = cancelled (updatedAt) within range, not created in range
      prisma.enquiry.count({
        where: { ...companyWhere, status: "cancelled", updatedAt: updatedInRange },
      }),

      // Bug fix #4: pipeline budget scoped to enquiries created in range that are still active
      prisma.enquiry.aggregate({
        where: { ...rangeWhere, status: { notIn: ["converted", "cancelled"] } },
        _sum: { budget: true },
      }),
      // Bug fix #5: won budget = enquiries converted within the range
      prisma.enquiry.aggregate({
        where: { ...companyWhere, status: "converted", updatedAt: updatedInRange },
        _sum: { budget: true },
      }),

      // Bug fix #6: recent conversions scoped to conversions within range
      prisma.enquiry.findMany({
        where: { ...companyWhere, status: "converted", updatedAt: updatedInRange },
        orderBy: { updatedAt: "desc" },
        take: 5,
        select: {
          id: true,
          enquiryNumber: true,
          clientName: true,
          budget: true,
          updatedAt: true,
          convertedProject: { select: { id: true, name: true } },
        },
      }),
    ])

    // ── Daily trend (in range) — raw SQL via DATE() since MySQL doesn't bin via Prisma ──
    const trendRows = await prisma.$queryRawUnsafe<{ day: string; cnt: bigint }[]>(
      `SELECT DATE(createdAt) AS day, COUNT(*) AS cnt
         FROM enquiries
        WHERE companyId = ?
          AND createdAt >= ?
          AND createdAt <= ?
        GROUP BY DATE(createdAt)
        ORDER BY day ASC`,
      user.companyId,
      dateFrom,
      dateTo,
    )
    const trend = trendRows.map((r) => ({
      date: typeof r.day === "string" ? r.day : new Date(r.day).toISOString().slice(0, 10),
      count: Number(r.cnt),
    }))

    // ── Compute avg days to convert from converted-in-range list ──
    let avgDaysToConvert: number | null = null
    if (convertedInRange.length > 0) {
      const days = convertedInRange
        .map((e) => {
          const projectAt = e.convertedProject?.createdAt
          if (!projectAt) return null
          const diffMs = new Date(projectAt).getTime() - new Date(e.createdAt).getTime()
          return diffMs / (1000 * 60 * 60 * 24)
        })
        .filter((v): v is number => v !== null && !Number.isNaN(v) && v >= 0)
      if (days.length > 0) {
        avgDaysToConvert =
          Math.round((days.reduce((s, d) => s + d, 0) / days.length) * 10) / 10
      }
    }

    // ── Resolve assignee names for the "top assignees" table ──
    const assigneeIds = Array.from(
      new Set(assigneeGroupRaw.map((r) => r.assignedToId).filter((id): id is string => !!id))
    )
    const assignees = assigneeIds.length
      ? await prisma.user.findMany({
          where: { id: { in: assigneeIds } },
          select: { id: true, firstName: true, lastName: true, email: true },
        })
      : []
    const assigneeMap = new Map(assignees.map((a) => [a.id, a]))

    type AssigneeRow = {
      assigneeId: string | null
      name: string
      total: number
      converted: number
      conversionRate: number
    }
    const assigneeAgg = new Map<string, AssigneeRow>()
    for (const row of assigneeGroupRaw) {
      const key = row.assignedToId ?? "__unassigned__"
      const existing = assigneeAgg.get(key)
      const count = row._count._all
      if (existing) {
        existing.total += count
        if (row.status === "converted") existing.converted += count
      } else {
        const u = row.assignedToId ? assigneeMap.get(row.assignedToId) : null
        const name = u ? `${u.firstName} ${u.lastName}`.trim() : "Unassigned"
        assigneeAgg.set(key, {
          assigneeId: row.assignedToId,
          name,
          total: count,
          converted: row.status === "converted" ? count : 0,
          conversionRate: 0,
        })
      }
    }
    const topAssignees = Array.from(assigneeAgg.values())
      .map((a) => ({
        ...a,
        conversionRate: a.total > 0 ? Math.round((a.converted / a.total) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10)

    const conversionRate =
      totalRange > 0 ? Math.round((convertedInRange.length / totalRange) * 1000) / 10 : 0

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
          convertedAll,
          convertedInRange: convertedInRange.length,
          cancelledInRange,
          conversionRate,
          avgDaysToConvert,
          pipelineBudget: Number(pipelineBudgetSum._sum.budget ?? 0),
          wonBudget: Number(wonBudgetSum._sum.budget ?? 0),
        },
        byStatus: byStatusRaw.map((r) => ({
          key: r.status,
          count: r._count._all,
        })),
        byPriority: byPriorityRaw.map((r) => ({
          key: r.priority,
          count: r._count._all,
        })),
        bySource: bySourceRaw.map((r) => ({
          key: r.source ?? "Unspecified",
          count: r._count._all,
        })),
        byProjectType: byProjectTypeRaw.map((r) => ({
          key: r.projectType ?? "Unspecified",
          count: r._count._all,
        })),
        trend,
        topAssignees,
        recentConversions: recentConversions.map((e) => ({
          id: e.id,
          enquiryNumber: e.enquiryNumber,
          clientName: e.clientName,
          budget: e.budget == null ? null : Number(e.budget),
          convertedAt: e.updatedAt,
          project: e.convertedProject,
        })),
      },
    })
  } catch (error) {
    console.error("Get enquiry analytics error:", error)
    return NextResponse.json(
      { success: false, error: "Failed to load analytics" },
      { status: 500 }
    )
  }
}
