import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const companyId = user.companyId

    // Calculate date ranges
    const now = new Date()
    const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1)
    const currentMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59)
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59)
    const currentDate = new Date()
    currentDate.setHours(0, 0, 0, 0)

    // Fetch all data in parallel
    const [
      allInvoices,
      allProjects,
      allPurchaseOrders,
      allWorkers,
      workflowStages,
      invoicesThisMonth,
      invoicesLastMonth,
      totalProjects,
      totalProjectsLastMonth,
      activeProjects,
      completedProjects,
      onHoldProjects,
    ] = await Promise.all([
      // All invoices for revenue calculations
      prisma.invoice.findMany({
        where: { companyId },
        select: {
          id: true,
          total: true,
          status: true,
          issueDate: true,
          dueDate: true,
          payments: {
            select: {
              amountReceived: true,
            },
          },
        },
      }),
      // All projects for project stats
      prisma.project.findMany({
        where: { companyId },
        select: {
          id: true,
          status: true,
          budget: true,
          createdAt: true,
        },
      }),
      // All purchase orders for expenses
      prisma.purchaseOrder.findMany({
        where: { companyId },
        include: {
          items: {
            select: {
              totalPrice: true,
            },
          },
        },
      }),
      // All workers
      prisma.user.findMany({
        where: {
          companyId,
          isActive: true,
          role: {
            in: ["owner", "admin", "manager", "technician"],
          },
        },
        select: {
          id: true,
          lastLogin: true,
        },
      }),
      // Workflow stages for completion rate
      prisma.workflowStage.findMany({
        where: { companyId },
        select: { progress: true, status: true },
      }),
      // Revenue this month
      prisma.invoice.aggregate({
        where: {
          companyId,
          status: "paid",
          issueDate: {
            gte: currentMonthStart,
            lte: currentMonthEnd,
          },
        },
        _sum: { total: true },
      }),
      // Revenue last month
      prisma.invoice.aggregate({
        where: {
          companyId,
          status: "paid",
          issueDate: {
            gte: lastMonthStart,
            lte: lastMonthEnd,
          },
        },
        _sum: { total: true },
      }),
      // Total projects
      prisma.project.count({ where: { companyId } }),
      // Total projects last month
      prisma.project.count({
        where: {
          companyId,
          createdAt: { lte: lastMonthEnd },
        },
      }),
      // Active projects
      prisma.project.count({
        where: {
          companyId,
          status: {
            in: ["in_progress", "In Progress", "Active", "active", "progress", "in progress"],
          },
        },
      }),
      // Completed projects
      prisma.project.count({
        where: {
          companyId,
          status: { in: ["completed", "Completed"] },
        },
      }),
      // On-hold projects
      prisma.project.count({
        where: {
          companyId,
          status: {
            in: ["on_hold", "On Hold", "on hold", "hold"],
          },
        },
      }),
    ])

    // Calculate revenue statistics
    const paidInvoices = allInvoices.filter((inv) => inv.status === "paid")
    const totalRevenue = paidInvoices.reduce((sum, inv) => sum + Number(inv.total), 0)
    const revenueThisMonth = Number(invoicesThisMonth._sum.total || 0)
    const revenueLastMonth = Number(invoicesLastMonth._sum.total || 0)

    // Calculate invoice statistics
    const totalInvoices = allInvoices.length
    const paidInvoicesCount = paidInvoices.length
    const pendingInvoices = allInvoices.filter((inv) => inv.status === "sent" || inv.status === "draft")
    const overdueInvoices = allInvoices.filter((inv) => {
      if (inv.status === "paid") return false
      const dueDate = new Date(inv.dueDate)
      return dueDate < currentDate
    })

    // Calculate pending and overdue amounts
    let pendingAmount = 0
    let overdueAmount = 0

    allInvoices.forEach((inv) => {
      if (inv.status === "paid") return
      const totalPaid = inv.payments.reduce((sum, p) => sum + Number(p.amountReceived), 0)
      const outstanding = Number(inv.total) - totalPaid
      const dueDate = new Date(inv.dueDate)
      if (dueDate < currentDate) {
        overdueAmount += outstanding
      } else {
        pendingAmount += outstanding
      }
    })

    const averageInvoice = paidInvoicesCount > 0 ? totalRevenue / paidInvoicesCount : 0

    // Calculate project statistics
    const totalProjectValue = allProjects.reduce((sum, proj) => sum + Number(proj.budget || 0), 0)
    const averageProjectValue = allProjects.length > 0 ? totalProjectValue / allProjects.length : 0

    // Calculate expense statistics
    const totalExpenses = allPurchaseOrders.reduce((sum, po) => {
      const poTotal = po.items.reduce((itemSum, item) => itemSum + Number(item.totalPrice), 0)
      return sum + poTotal
    }, 0)

    const expensesThisMonth = allPurchaseOrders
      .filter((po) => {
        const poDate = new Date(po.createdAt)
        return poDate >= currentMonthStart && poDate <= currentMonthEnd
      })
      .reduce((sum, po) => {
        const poTotal = po.items.reduce((itemSum, item) => itemSum + Number(item.totalPrice), 0)
        return sum + poTotal
      }, 0)

    // Calculate profit
    const grossProfit = totalRevenue - totalExpenses
    const profitMargin = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0

    // Calculate worker statistics
    const totalWorkers = allWorkers.length
    const workersOnline = allWorkers.filter((w) => {
      if (!w.lastLogin) return false
      const lastLogin = new Date(w.lastLogin)
      const hoursSinceLogin = (now.getTime() - lastLogin.getTime()) / (1000 * 60 * 60)
      return hoursSinceLogin < 24
    }).length

    // Calculate completion rate
    const totalStages = workflowStages.length
    const completedStages = workflowStages.filter((s) => s.status === "completed" || s.progress === 100).length
    const completionRate = totalStages > 0 ? Math.round((completedStages / totalStages) * 100) : 0

    // Calculate percentage changes
    const calculateChange = (current: number, previous: number): string => {
      if (previous === 0) return current > 0 ? "+100%" : "0%"
      const change = ((current - previous) / previous) * 100
      return `${change >= 0 ? "+" : ""}${Math.round(change)}%`
    }

    const projectsChange = calculateChange(totalProjects, totalProjectsLastMonth)
    const revenueChange = calculateChange(revenueThisMonth, revenueLastMonth)

    // Get revenue trends for last 12 months
    const twelveMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 11, 1)
    const revenueTrends = []

    for (let i = 11; i >= 0; i--) {
      const monthStart = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const monthEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59)
      const monthName = monthStart.toLocaleDateString("en-US", { month: "short", year: "numeric" })

      // Revenue for this month
      const monthRevenue = allInvoices
        .filter((inv) => {
          const invDate = new Date(inv.issueDate)
          return inv.status === "paid" && invDate >= monthStart && invDate <= monthEnd
        })
        .reduce((sum, inv) => sum + Number(inv.total), 0)

      // Expenses for this month
      const monthExpenses = allPurchaseOrders
        .filter((po) => {
          const poDate = new Date(po.createdAt)
          return poDate >= monthStart && poDate <= monthEnd
        })
        .reduce((sum, po) => {
          const poTotal = po.items.reduce((itemSum, item) => itemSum + Number(item.totalPrice), 0)
          return sum + poTotal
        }, 0)

      // Projects created this month
      const monthProjects = allProjects.filter((proj) => {
        const projDate = new Date(proj.createdAt)
        return projDate >= monthStart && projDate <= monthEnd
      }).length

      revenueTrends.push({
        month: monthName,
        revenue: monthRevenue,
        expenses: monthExpenses,
        projects: monthProjects,
      })
    }

    // Project status distribution - dynamically group by actual DB status
    const projectStatusNormalize: Record<string, string> = {
      pending: "Pending", Pending: "Pending",
      active: "Active", Active: "Active",
      in_progress: "Active", "In Progress": "Active", progress: "Active", "in progress": "Active",
      completed: "Completed", Completed: "Completed",
      on_hold: "On Hold", "On Hold": "On Hold", "on hold": "On Hold", hold: "On Hold",
      draft: "Draft", Draft: "Draft",
      cancelled: "Cancelled", Cancelled: "Cancelled", canceled: "Cancelled", Canceled: "Cancelled",
      paused: "Paused", Paused: "Paused",
    }

    const projectCountMap: Record<string, number> = {}
    allProjects.forEach((p) => {
      const raw = p.status || "Unknown"
      const label = projectStatusNormalize[raw] ?? (raw.charAt(0).toUpperCase() + raw.slice(1))
      projectCountMap[label] = (projectCountMap[label] || 0) + 1
    })

    const projectStatusOrder: Record<string, number> = {
      Pending: 1, Active: 2, Completed: 3, "On Hold": 4, Draft: 5, Cancelled: 6, Paused: 7,
    }

    const projectStatusDistribution = Object.entries(projectCountMap)
      .map(([status, count]) => ({ status, count }))
      .filter((item) => item.count > 0)
      .sort((a, b) => (projectStatusOrder[a.status] || 99) - (projectStatusOrder[b.status] || 99))

    // Invoice status distribution - group by actual DB status
    // DB statuses: paid, sent, draft, overdue, cancelled, partially_paid
    // "sent" = invoice sent to client awaiting payment → display as "Pending"
    // No due-date reclassification: overdue detection is already shown in stats cards
    const invoiceStatusLabelMap: Record<string, string> = {
      paid: "Paid",
      sent: "Pending",
      pending: "Pending",
      overdue: "Overdue",
      draft: "Draft",
      cancelled: "Cancelled",
      partially_paid: "Partially Paid",
    }

    const invoiceStatusMap: Record<string, { count: number; amount: number }> = {}

    allInvoices.forEach((inv) => {
      const rawStatus = (inv.status || "unknown").toLowerCase()
      const displayStatus = invoiceStatusLabelMap[rawStatus]
        ?? (inv.status ? inv.status.charAt(0).toUpperCase() + inv.status.slice(1) : "Unknown")

      if (!invoiceStatusMap[displayStatus]) {
        invoiceStatusMap[displayStatus] = { count: 0, amount: 0 }
      }
      invoiceStatusMap[displayStatus].count += 1

      if (displayStatus === "Paid") {
        invoiceStatusMap[displayStatus].amount += Number(inv.total)
      } else {
        const totalPaid = inv.payments.reduce((sum, p) => sum + Number(p.amountReceived), 0)
        const outstanding = Number(inv.total) - totalPaid
        invoiceStatusMap[displayStatus].amount += Math.max(0, outstanding)
      }
    })

    const invoiceStatusOrder: Record<string, number> = {
      Paid: 1, Pending: 2, Overdue: 3, Draft: 4, Cancelled: 5,
    }

    // Convert to array with proper labels
    const invoiceStatusDistribution = Object.entries(invoiceStatusMap)
      .map(([status, data]) => ({
        status,
        count: data.count,
        amount: data.amount,
      }))
      .filter((item) => item.count > 0)
      .sort((a, b) => (invoiceStatusOrder[a.status] || 99) - (invoiceStatusOrder[b.status] || 99))

    return NextResponse.json({
      success: true,
      data: {
        revenueStats: {
          totalRevenue,
          revenueThisMonth,
          revenueLastMonth,
          averageInvoice,
          totalInvoices,
          paidInvoices: paidInvoicesCount,
          pendingInvoices: pendingInvoices.length,
          overdueInvoices: overdueInvoices.length,
          pendingAmount,
          overdueAmount,
        },
        projectStats: {
          totalProjects,
          activeProjects,
          completedProjects,
          onHoldProjects,
          averageProjectValue,
        },
        workerStats: {
          totalWorkers,
          activeWorkers: totalWorkers,
          workersOnline,
        },
        financialStats: {
          totalExpenses,
          expensesThisMonth,
          grossProfit,
          profitMargin: Math.round(profitMargin * 100) / 100,
        },
        revenueTrends,
        projectStatusDistribution,
        invoiceStatusDistribution,
        quickStats: {
          totalProjects,
          revenueThisMonth,
          activeWorkers: totalWorkers,
          completionRate,
          changes: {
            totalProjects: projectsChange,
            revenueThisMonth: revenueChange,
            activeWorkers: "0%",
            completionRate: "0%",
          },
        },
      },
    })
  } catch (error) {
    console.error("Get reports dashboard error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
