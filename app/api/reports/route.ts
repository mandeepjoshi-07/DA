import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const reportType = searchParams.get("type") || "overview"
    const startDate = searchParams.get("startDate")
    const endDate = searchParams.get("endDate")

    const dateFilter =
      startDate && endDate
        ? {
            createdAt: {
              gte: new Date(startDate),
              lte: new Date(endDate),
            },
          }
        : {}

    const companyFilter = { companyId: user.companyId }

    switch (reportType) {
      case "overview":
        const [
          totalProjects,
          activeProjects,
          completedProjects,
          totalInvoices,
          paidInvoices,
          totalRevenue,
          totalSuppliers,
          totalItems,
        ] = await Promise.all([
          prisma.project.count({ where: companyFilter }),
          prisma.project.count({ where: { ...companyFilter, status: "in_progress" } }),
          prisma.project.count({ where: { ...companyFilter, status: "completed" } }),
          prisma.invoice.count({ where: companyFilter }),
          prisma.invoice.count({ where: { ...companyFilter, status: "paid" } }),
          prisma.invoice.aggregate({
            where: { ...companyFilter, status: "paid" },
            _sum: { totalAmount: true },
          }),
          prisma.supplier.count({ where: companyFilter }),
          prisma.item.count({ where: companyFilter }),
        ])

        return NextResponse.json({
          success: true,
          data: {
            overview: {
              totalProjects,
              activeProjects,
              completedProjects,
              totalInvoices,
              paidInvoices,
              totalRevenue: totalRevenue._sum.totalAmount || 0,
              totalSuppliers,
              totalItems,
            },
          },
        })

      case "projects":
        const projectStats = await prisma.project.groupBy({
          by: ["status"],
          where: { ...companyFilter, ...dateFilter },
          _count: { status: true },
        })

        const projectsByMonth = await prisma.project.findMany({
          where: { ...companyFilter, ...dateFilter },
          select: {
            createdAt: true,
            status: true,
            budget: true,
          },
          orderBy: { createdAt: "asc" },
        })

        return NextResponse.json({
          success: true,
          data: {
            projectStats,
            projectsByMonth,
          },
        })

      case "financial":
        const invoiceStats = await prisma.invoice.groupBy({
          by: ["status"],
          where: { ...companyFilter, ...dateFilter },
          _count: { status: true },
          _sum: { totalAmount: true },
        })

        const monthlyRevenue = await prisma.invoice.findMany({
          where: { ...companyFilter, status: "paid", ...dateFilter },
          select: {
            invoiceDate: true,
            totalAmount: true,
          },
          orderBy: { invoiceDate: "asc" },
        })

        return NextResponse.json({
          success: true,
          data: {
            invoiceStats,
            monthlyRevenue,
          },
        })

      case "inventory":
        const itemsByCategory = await prisma.item.groupBy({
          by: ["category"],
          where: companyFilter,
          _count: { category: true },
        })

        const supplierStats = await prisma.supplier.groupBy({
          by: ["status"],
          where: companyFilter,
          _count: { status: true },
        })

        return NextResponse.json({
          success: true,
          data: {
            itemsByCategory,
            supplierStats,
          },
        })

      default:
        return NextResponse.json({ success: false, error: "Invalid report type" }, { status: 400 })
    }
  } catch (error) {
    console.error("Get reports error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
