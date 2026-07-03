import type { NextRequest } from "next/server"
import { requireSuperAdmin } from "@/lib/auth"
import { prisma } from "@/lib/db"

export async function GET(request: NextRequest) {
  // Ensure only super admins can access
  const authResult = await requireSuperAdmin(request)
  if (authResult instanceof Response) return authResult

  try {
    // Parallel aggregates
    const [
      totalTenants,
      totalUsers,
      totalLeads,
      planCounts,
      recentCompanies,
      mrrByCompany,
      companiesForPlan,
      recentLeads,
    ] = await Promise.all([
      prisma.company.count(),
      prisma.user.count(),
      // Cast to any to avoid Prisma client type mismatches while keeping runtime behavior
      (prisma as any).leadOTP.count(),
      prisma.company.groupBy({ by: ["subscriptionPlan"], _count: true }),
      prisma.company.findMany({
        orderBy: { createdAt: "desc" },
        take: 10,
        select: {
          id: true,
          name: true,
          subscriptionPlan: true,
          status: true,
          createdAt: true,
          users: { select: { id: true } },
        },
      }),
      prisma.invoice.groupBy({ by: ["companyId"], _sum: { total: true } }),
      prisma.company.findMany({ select: { id: true, subscriptionPlan: true } }),
      (prisma as any).leadOTP.findMany({
        orderBy: { createdAt: "desc" },
        take: 10,
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          verified: true,
          createdAt: true,
        },
      }),
    ])

    // Build plan distribution
    const planMap: Record<string, { plan: string; count: number }> = {}
    for (const row of planCounts as { subscriptionPlan: string; _count: number }[]) {
      const key = String(row.subscriptionPlan)
      planMap[key] = { plan: key, count: row._count }
    }

    const planDistribution = ["Starter", "Professional", "Enterprise"].map((plan) => ({
      plan,
      count: planMap[plan]?.count || 0,
    }))

    const totalPlanCount = planDistribution.reduce((acc, p) => acc + p.count, 0) || 1
    const planDistributionWithPct = planDistribution.map((p) => ({
      ...p,
      percentage: Math.round((p.count / totalPlanCount) * 100),
    }))

    // Build recent tenants section
    const mrrMap = (mrrByCompany as { companyId: string; _sum: { total: number | null } }[]).reduce<Record<string, number>>((acc, row) => {
      acc[row.companyId] = Number(row._sum.total || 0)
      return acc
    }, {})

    // Revenue grouped by plan
    const companyPlanMap = (companiesForPlan as { id: string; subscriptionPlan: string }[]).reduce<Record<string, string>>((acc, c) => {
      acc[c.id] = c.subscriptionPlan
      return acc
    }, {})

    const revenueByPlan = (mrrByCompany as { companyId: string; _sum: { total: number | null } }[]).reduce<Record<string, number>>((acc, row) => {
      const plan = companyPlanMap[row.companyId] || "Starter"
      acc[plan] = (acc[plan] || 0) + Number(row._sum.total || 0)
      return acc
    }, {})

    const recentTenants = recentCompanies.map((c) => ({
      id: c.id,
      companyName: c.name,
      plan: c.subscriptionPlan,
      revenue: Math.round((mrrMap[c.id] || 0) / 12), // approx monthly from total
      users: c.users.length,
      joinDate: c.createdAt,
      status: c.status,
    }))

    // High-level stats
    const stats = {
      totalTenants,
      totalUsers,
      totalLeads,
      mrr: (mrrByCompany as { _sum: { total: number | null } }[]).reduce(
        (acc, r) => acc + Number(r._sum.total || 0),
        0,
      ),
      uptime: 99.9,
    }

    // Color mapping for plans (used by frontend progress bars)
    const planColor: Record<string, string> = {
      Starter: "bg-gray-500",
      Professional: "bg-blue-500",
      Enterprise: "bg-purple-500",
    }

    return Response.json({
      success: true,
      data: {
        stats,
        planDistribution: planDistributionWithPct.map((p) => ({
          ...p,
          revenue: Math.round((revenueByPlan[p.plan] || 0) / 12),
          color: planColor[p.plan] || "bg-gray-500",
        })),
        recentTenants,
        recentLeads,
        systemHealth: [
          { name: "API Response Time", value: 145, max: 200, status: "good", unit: "ms" },
          { name: "Database Performance", value: 78, max: 100, status: "good", unit: "%" },
          { name: "Memory Usage", value: 65, max: 100, status: "good", unit: "%" },
          { name: "Storage Usage", value: 42, max: 100, status: "good", unit: "%" },
        ],
      },
    })
  } catch (error) {
    console.error("Super-admin dashboard error:", error)
    return Response.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}


