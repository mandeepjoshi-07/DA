import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

// GET method for fetching dashboard data.
// Performance: this used to pull every project / invoice / hvac calculation /
// enquiry as a full findMany then count / filter in JS. For tenants with
// thousands of rows that easily exceeded the 30s axios timeout. Refactored
// to use count / groupBy / aggregate where only totals are needed, plus
// bounded findMany (take: 10) for the recent / activity widgets.
export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const companyId = user.companyId
    const now = new Date()
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999)

    // ── Bounded queries — return only what each widget needs ──────────────
    const [
      totalProjects,
      projectStatusGroups,
      recentProjectsRaw,
      upcomingDeadlineProjects,
      // Inventory: load only items with current inventory + active item record.
      inventoryItems,
      // Invoice rollups — counts + sums, no row pulls.
      paidAggregate,
      lastMonthPaidAggregate,
      hvacCount,
      hvacThisMonthCount,
      totalWorkers,
      activeWorkSessionGroups,
      // Enquiries: only need counts + groupBys.
      totalEnquiries,
      enquiryStatusGroups,
      enquiryPriorityGroups,
      convertedEnquiries,
      // Procurement: small filtered query.
      procurementItems,
      partialPayments,
      companyForCurrency,
    ] = await Promise.all([
      prisma.project.count({ where: { companyId } }),
      prisma.project.groupBy({
        by: ["status"],
        where: { companyId },
        _count: { _all: true },
      }),
      prisma.project.findMany({
        where: { companyId },
        select: {
          id: true,
          name: true,
          clientName: true,
          status: true,
          startDate: true,
          endDate: true,
          priority: true,
          updatedAt: true,
          projectManager: { select: { firstName: true, lastName: true } },
          creator: { select: { firstName: true, lastName: true } },
        },
        orderBy: { updatedAt: "desc" },
        take: 10,
      }),
      // Upcoming deadlines: only future endDates, sorted ASC, limited to 5.
      prisma.project.findMany({
        where: {
          companyId,
          endDate: { gte: now },
        },
        select: { id: true, name: true, endDate: true, priority: true },
        orderBy: { endDate: "asc" },
        take: 5,
      }),

      prisma.inventory.findMany({
        where: { companyId },
        select: {
          quantity: true,
          isSoldOut: true,
          updatedAt: true,
          inventoryItemId: true,
          inventoryItem: {
            where: { status: "active" },
            select: { id: true, name: true, category: true, minStock: true, updatedAt: true },
          },
          supplier: { select: { name: true } },
        },
      }),

      prisma.invoice.aggregate({
        where: { companyId, status: "paid" },
        _sum: { total: true },
        _count: { _all: true },
      }),
      prisma.invoice.aggregate({
        where: {
          companyId,
          status: "paid",
          createdAt: { gte: startOfLastMonth, lte: endOfLastMonth },
        },
        _sum: { total: true },
      }),

      prisma.hvacCalculation.count({ where: { companyId } }),
      prisma.hvacCalculation.count({
        where: { companyId, createdAt: { gte: startOfMonth } },
      }),

      prisma.user.count({
        where: { companyId, isActive: true, role: "worker" },
      }),
      (prisma as any).userWorkSession.groupBy({
        where: { companyId, status: "active" },
        by: ["userId"],
      }),

      prisma.enquiry.count({ where: { companyId } }),
      prisma.enquiry.groupBy({
        by: ["status"],
        where: { companyId },
        _count: { _all: true },
      }),
      prisma.enquiry.groupBy({
        by: ["priority"],
        where: { companyId },
        _count: { _all: true },
      }),
      prisma.enquiry.count({
        where: { companyId, convertedToProjectId: { not: null } },
      }),

      prisma.procurementItem.findMany({
        where: {
          companyId,
          inventoryItemId: { not: null },
          blockedQuantity: { gt: 0 },
        },
        select: { inventoryItemId: true, blockedQuantity: true },
      }),

      prisma.payment.aggregate({
        where: { invoice: { companyId, status: "partially_paid" } },
        _sum: { amountReceived: true },
      }),

      prisma.company.findUnique({
        where: { id: companyId },
        select: { currency: true },
      }),
    ])

    const defaultCurrency = companyForCurrency?.currency ?? "USD"

    // Revenue by currency (paid + partially_paid).
    const allInvoicesByCurrency = await prisma.$queryRaw<
      Array<{ currency: string; amount: number }>
    >`
      SELECT COALESCE(NULLIF(TRIM(i.currency), ''), ${defaultCurrency}) as currency,
             SUM(
               CASE
                 WHEN i.status = 'paid' THEN i.total
                 WHEN i.status = 'partially_paid' THEN COALESCE(p.totalPaid, 0)
                 ELSE 0
               END
             ) as amount
      FROM invoices i
      LEFT JOIN (
        SELECT invoiceId, SUM(amountReceived) as totalPaid
        FROM payments
        GROUP BY invoiceId
      ) p ON i.id = p.invoiceId
      WHERE i.companyId = ${companyId}
        AND i.status IN ('paid', 'partially_paid')
      GROUP BY COALESCE(NULLIF(TRIM(i.currency), ''), ${defaultCurrency})
      ORDER BY amount DESC
    `
    const paymentsReceivedByCurrency = allInvoicesByCurrency.map((row) => ({
      currency: row.currency,
      amount: Number(row.amount),
    }))

    // ── Stats from groupBy results ────────────────────────────────────────
    const projectStatusMap = new Map<string, number>()
    for (const r of projectStatusGroups) {
      const k = String(r.status).toLowerCase()
      projectStatusMap.set(k, ((r as any)._count?._all ?? 0))
    }
    const activeProjects =
      (projectStatusMap.get("in progress") || 0) +
      (projectStatusMap.get("in_progress") || 0) +
      (projectStatusMap.get("active") || 0) +
      (projectStatusMap.get("progress") || 0)

    const enquiryStatusMap = new Map<string, number>()
    for (const r of enquiryStatusGroups) {
      enquiryStatusMap.set(String(r.status).toLowerCase(), (r as any)._count?._all ?? 0)
    }
    const newEnquiries = enquiryStatusMap.get("new") || 0

    const enquiryPriorityMap = new Map<string, number>()
    for (const r of enquiryPriorityGroups) {
      enquiryPriorityMap.set(String(r.priority).toLowerCase(), (r as any)._count?._all ?? 0)
    }
    const urgentEnquiries = enquiryPriorityMap.get("urgent") || 0

    const paidInvoicesRevenue = Number(paidAggregate._sum.total ?? 0)
    const partialRevenue = Number(partialPayments._sum.amountReceived ?? 0)
    const totalRevenue = paidInvoicesRevenue + partialRevenue
    const revenueLastMonth = Number(lastMonthPaidAggregate._sum.total ?? 0)

    const stats = {
      activeProjects,
      workersOnline: activeWorkSessionGroups.length,
      heatLoadsCalculated: hvacCount,
      paymentsReceived: totalRevenue,
      paymentsReceivedByCurrency,
      totalProjects,
      totalWorkers,
      totalHeatLoads: hvacCount,
      totalRevenue,
      projectsStartingThisWeek: activeProjects,
      heatLoadsThisMonth: hvacThisMonthCount,
      revenueThisMonth: totalRevenue,
      revenueLastMonth,
      totalEnquiries,
      newEnquiries,
      convertedEnquiries,
      urgentEnquiries,
    }

    // ── Recent projects (with stage progress, only for these 10) ──────────
    const recentProjectIds = recentProjectsRaw.map((p) => p.id)
    const recentStages = recentProjectIds.length > 0
      ? await prisma.workflowStage.findMany({
          where: { companyId, projectId: { in: recentProjectIds } },
          select: { projectId: true, progress: true, status: true },
        })
      : []
    const stagesByProject = new Map<string, number[]>()
    for (const s of recentStages) {
      if (!s.projectId) continue
      const list = stagesByProject.get(s.projectId) || []
      list.push(s.progress)
      stagesByProject.set(s.projectId, list)
    }

    const recentProjects = recentProjectsRaw.slice(0, 5).map((p) => {
      const list = stagesByProject.get(p.id) || []
      const progress = list.length > 0
        ? list.reduce((a, b) => a + b, 0) / list.length
        : 0
      return {
        id: p.id,
        name: p.name,
        client: p.clientName,
        status: p.status,
        manager: p.projectManager
          ? `${p.projectManager.firstName} ${p.projectManager.lastName}`
          : "Unassigned",
        progress: Math.round(progress),
        startDate: p.startDate,
        endDate: p.endDate,
        priority: p.priority,
      }
    })

    // ── Procurement blocked-quantity map ──────────────────────────────────
    const procurementBlockedMap = new Map<string, number>()
    for (const procItem of procurementItems) {
      if (procItem.inventoryItemId) {
        procurementBlockedMap.set(
          procItem.inventoryItemId,
          (procurementBlockedMap.get(procItem.inventoryItemId) || 0) +
            (procItem.blockedQuantity || 0)
        )
      }
    }

    // ── Low stock items ───────────────────────────────────────────────────
    const inventoryItemMap = new Map<string, any>()
    for (const record of inventoryItems as any[]) {
      const inventoryItemId = record.inventoryItemId
      if (!inventoryItemId || !record.inventoryItem) continue

      if (!inventoryItemMap.has(inventoryItemId)) {
        inventoryItemMap.set(inventoryItemId, {
          id: inventoryItemId,
          name: record.inventoryItem.name,
          category: record.inventoryItem.category,
          minStock: record.inventoryItem.minStock || 0,
          totalQuantity: 0,
          updatedAt: record.inventoryItem.updatedAt,
          latestInventory: null,
        })
      }
      const item = inventoryItemMap.get(inventoryItemId)
      if (!record.isSoldOut) item.totalQuantity += record.quantity || 0
      if (
        !item.latestInventory ||
        new Date(record.updatedAt) > new Date(item.latestInventory.updatedAt)
      ) {
        item.latestInventory = {
          supplier: record.supplier,
          updatedAt: record.updatedAt,
        }
      }
    }

    const lowStockItems = Array.from(inventoryItemMap.values())
      .map((item: any) => {
        const procurementBlockedQty = procurementBlockedMap.get(item.id) || 0
        const availableQty = Math.max(0, item.totalQuantity - procurementBlockedQty)
        const minStock = item.minStock || 0
        return {
          id: item.id,
          name: item.name,
          current: availableQty,
          minimum: minStock,
          category: item.category,
          supplier: item.latestInventory?.supplier?.name,
          lastRestocked: item.latestInventory?.updatedAt || item.updatedAt,
          ratio: minStock > 0 ? availableQty / minStock : 0,
          hasInventory: true,
        }
      })
      .filter((item: any) => item.minimum > 0 && item.current <= item.minimum)
      .sort((a: any, b: any) => a.ratio - b.ratio)
      .slice(0, 10)

    // ── Upcoming deadlines ────────────────────────────────────────────────
    const upcomingDeadlines = upcomingDeadlineProjects.map((p) => ({
      id: p.id,
      title: p.name,
      dueDate: p.endDate!,
      type: "project" as const,
      priority: p.priority,
    }))

    // ── Recent activities (last 10 project updates) ──────────────────────
    const recentActivities = recentProjectsRaw.map((p) => ({
      id: p.id,
      action: "Project Updated",
      entity: "project",
      entityName: p.name,
      timestamp: p.updatedAt,
      user: p.creator
        ? `${p.creator.firstName} ${p.creator.lastName}`
        : "Unknown",
    }))

    return NextResponse.json({
      success: true,
      data: {
        stats,
        recentProjects,
        lowStockItems,
        upcomingDeadlines,
        recentActivities,
      },
      message: "Dashboard data retrieved successfully",
    })
  } catch (error: any) {
    console.error("Dashboard API Error:", error)
    return NextResponse.json(
      {
        success: false,
        error:
          process.env.NODE_ENV === "production"
            ? "Failed to fetch dashboard data"
            : error?.message || "Failed to fetch dashboard data",
        message: "An error occurred while fetching dashboard data",
      },
      { status: 500 }
    )
  }
}

// POST method for refreshing dashboard data
export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    return GET(request)
  } catch (error) {
    console.error("Dashboard Refresh API Error:", error)
    return NextResponse.json(
      {
        success: false,
        error: "Failed to refresh dashboard data",
        message: "An error occurred while refreshing dashboard data",
      },
      { status: 500 }
    )
  }
}
