import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdmin } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    // Check if user is super admin
    const user = await requireSuperAdmin(request)
    if (!user || user instanceof Response) {
      return Response.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const url = new URL(request.url)
    const status = url.searchParams.get("status")
    const plan = url.searchParams.get("plan")
    const search = url.searchParams.get("search")
    const startDate = url.searchParams.get("startDate")
    const endDate = url.searchParams.get("endDate")
    const page = parseInt(url.searchParams.get("page") || "1")
    const limit = parseInt(url.searchParams.get("limit") || "50")

    // Build where clause
    const where: any = {}

    if (status) {
      where.status = status
    }

    if (plan) {
      where.subscriptionPlan = plan
    }

    if (search) {
      where.company = {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { email: { contains: search, mode: "insensitive" } }
        ]
      }
    }

    if (startDate || endDate) {
      where.createdAt = {}
      if (startDate) {
        where.createdAt.gte = new Date(startDate)
      }
      if (endDate) {
        where.createdAt.lte = new Date(endDate + "T23:59:59.999Z")
      }
    }

    // Fetch transactions with pagination
    const [transactions, total] = await Promise.all([
      prisma.subscriptionPayment.findMany({
        where,
        include: {
          company: {
            select: {
              name: true,
              email: true
            }
          }
        },
        orderBy: {
          createdAt: "desc"
        },
        skip: (page - 1) * limit,
        take: limit
      }),
      prisma.subscriptionPayment.count({ where })
    ])

    // Calculate summary statistics
    const stats = await prisma.subscriptionPayment.groupBy({
      by: ["status"],
      _count: { status: true },
      _sum: { amount: true }
    })

    const summary = {
      total: total,
      completed: stats.find(s => s.status === "completed")?._count.status || 0,
      initiated: stats.find(s => s.status === "initiated")?._count.status || 0,
      failed: stats.find(s => s.status === "failed")?._count.status || 0,
      totalRevenue: stats
        .filter(s => s.status === "completed")
        .reduce((sum, s) => sum + (s._sum.amount || 0), 0)
    }

    return Response.json({
      success: true,
      transactions,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      },
      summary
    })
  } catch (error) {
    console.error("Error fetching transactions:", error)
    return Response.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
