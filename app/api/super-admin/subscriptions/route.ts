import type { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdmin } from "@/lib/auth"

const PLAN_PRICE: Record<string, number> = {
  Starter: 0,
  Professional: 100,
  Enterprise: 200,
}

function addMonths(date: Date, months: number) {
  const d = new Date(date)
  d.setMonth(d.getMonth() + months)
  return d
}

export async function GET(request: NextRequest) {
  const authResult = await requireSuperAdmin(request)
  if (authResult instanceof Response) return authResult

  try {
    const { searchParams } = new URL(request.url)
    const search = (searchParams.get("search") || "").toLowerCase()

    const now = new Date()
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1)

    const [companies, paidInvoices, overdueInvoices] = await Promise.all([
      prisma.company.findMany({
        select: {
          id: true,
          name: true,
          subscriptionPlan: true,
          billingCycle: true,
          status: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.invoice.findMany({
        where: { status: "paid", paymentDate: { not: null } },
        select: { companyId: true, total: true, paymentDate: true, paymentMethod: true, issueDate: true },
        orderBy: { paymentDate: "desc" },
      }),
      prisma.invoice.findMany({
        where: { status: "overdue" },
        select: { companyId: true },
      }),
    ])

    const overdueMap = overdueInvoices.reduce<Record<string, number>>((acc, inv) => {
      acc[inv.companyId] = (acc[inv.companyId] || 0) + 1
      return acc
    }, {})

    const paidByCompany = paidInvoices.reduce<Record<string, { totalPaid: number; lastPayment?: Date; method?: string }>>(
      (acc, inv) => {
        const key = inv.companyId
        const entry = acc[key] || { totalPaid: 0 }
        entry.totalPaid += Number(inv.total)
        if (!entry.lastPayment || (inv.paymentDate && inv.paymentDate > entry.lastPayment)) {
          entry.lastPayment = inv.paymentDate as Date
          entry.method = inv.paymentMethod || entry.method
        }
        acc[key] = entry
        return acc
      },
      {},
    )

    // Build subscription list
    const subscriptions = companies
      .map((c) => {
        const plan = c.subscriptionPlan || "Starter"
        const amount = PLAN_PRICE[plan] ?? 0
        const paid = paidByCompany[c.id]
        const lastPayment = paid?.lastPayment
        const billingCycle = plan === "Starter" ? "N/A" : c.billingCycle || "Monthly"
        const nextBilling = plan === "Starter" ? "N/A" : addMonths(lastPayment || c.createdAt, billingCycle === "Annual" ? 12 : 1)

        const status = overdueMap[c.id] ? "Past Due" : c.status

        return {
          id: `${c.id}`,
          tenant: c.name,
          tenantId: c.id,
          plan,
          status,
          amount,
          billingCycle,
          nextBilling: nextBilling === "N/A" ? "N/A" : (nextBilling as Date).toISOString(),
          startDate: c.createdAt.toISOString(),
          paymentMethod: paid?.method || (plan === "Starter" ? "N/A" : "Credit Card"),
          lastPayment: lastPayment ? lastPayment.toISOString() : plan === "Starter" ? "N/A" : "N/A",
          totalPaid: Math.round(paid?.totalPaid || 0),
        }
      })
      .filter((s) => {
        if (!search) return true
        return (
          s.tenant.toLowerCase().includes(search) ||
          s.plan.toLowerCase().includes(search) ||
          s.tenantId.toLowerCase().includes(search) ||
          s.status.toLowerCase().includes(search)
        )
      })

    // Revenue trends (last 6 months)
    const months: { key: string; label: string }[] = []
    for (let d = new Date(sixMonthsAgo); d <= now; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
      const label = d.toLocaleDateString(undefined, { month: "short", year: "numeric" })
      months.push({ key, label })
    }
    const revenueByMonth: Record<string, { revenue: number; subscriptions: number }> = {}
    months.forEach((m) => (revenueByMonth[m.key] = { revenue: 0, subscriptions: 0 }))

    // Paid revenue by month
    paidInvoices.forEach((inv) => {
      const d = inv.issueDate
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
      if (revenueByMonth[key]) revenueByMonth[key].revenue += Number(inv.total)
    })
    // Subscriptions count per month based on company creation
    companies.forEach((c) => {
      const d = c.createdAt
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
      if (revenueByMonth[key]) revenueByMonth[key].subscriptions += 1
    })
    const revenueData = months.map((m) => ({ month: m.label, revenue: revenueByMonth[m.key].revenue, subscriptions: revenueByMonth[m.key].subscriptions }))

    // Plan metrics
    const planCounts: Record<string, number> = { Starter: 0, Professional: 0, Enterprise: 0 }
    const revenueByPlan: Record<string, number> = { Starter: 0, Professional: 0, Enterprise: 0 }
    companies.forEach((c) => {
      const plan = c.subscriptionPlan || "Starter"
      planCounts[plan] = (planCounts[plan] || 0) + 1
    })
    paidInvoices.forEach((inv) => {
      const plan = companies.find((c) => c.id === inv.companyId)?.subscriptionPlan || "Starter"
      revenueByPlan[plan] = (revenueByPlan[plan] || 0) + Number(inv.total)
    })
    const totalSubscribers = Object.values(planCounts).reduce((a, b) => a + b, 0) || 1
    const planMetrics = ["Starter", "Professional", "Enterprise"].map((plan) => ({
      plan,
      count: planCounts[plan] || 0,
      revenue: Math.round((revenueByPlan[plan] || 0) / Math.max(1, months.length)),
      percentage: Math.round(((planCounts[plan] || 0) / totalSubscribers) * 100),
    }))

    const monthlyRevenue = subscriptions.filter((s) => s.status === "Active").reduce((sum, s) => sum + s.amount, 0)
    const totalRevenue = subscriptions.reduce((sum, s) => sum + s.totalPaid, 0)
    const activeSubscriptions = subscriptions.filter((s) => s.status === "Active").length
    const pastDueSubscriptions = subscriptions.filter((s) => s.status === "Past Due").length

    return Response.json({
      success: true,
      data: {
        subscriptions,
        revenueData,
        planMetrics,
        totals: {
          monthlyRevenue,
          totalRevenue,
          activeSubscriptions,
          pastDueSubscriptions,
        },
      },
    })
  } catch (error) {
    console.error("Subscriptions api error:", error)
    return Response.json({ success: false, message: "Failed to fetch subscriptions" }, { status: 500 })
  }
}


