import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const startDate = searchParams.get("startDate")
    const endDate = searchParams.get("endDate")

    const dateFilter: any = {}
    if (startDate) {
      dateFilter.gte = new Date(`${startDate}T00:00:00.000Z`)
    }
    if (endDate) {
      dateFilter.lte = new Date(`${endDate}T23:59:59.999Z`)
    }

    // Get revenue (paid invoices) with more details
    const invoices = await prisma.invoice.findMany({
      where: {
        companyId: user.companyId,
        status: "paid",
        ...(Object.keys(dateFilter).length > 0 && { issueDate: dateFilter }),
      },
      select: {
        id: true,
        invoiceNumber: true,
        total: true,
        issueDate: true,
        project: {
          select: {
            name: true,
          },
        },
      },
      orderBy: {
        issueDate: "desc",
      },
    })

    // Get expenses (purchase orders) with more details
    const purchaseOrders = await prisma.purchaseOrder.findMany({
      where: {
        companyId: user.companyId,
        ...(Object.keys(dateFilter).length > 0 && { createdAt: dateFilter }),
      },
      include: {
        items: true,
        supplier: {
          select: {
            name: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    })

    // Calculate revenue
    const totalRevenue = invoices.reduce((sum, inv) => sum + Number(inv.total), 0)

    // Calculate expenses
    const totalExpenses = purchaseOrders.reduce((sum, po) => {
      const poTotal = po.items.reduce((itemSum, item) => itemSum + Number(item.totalPrice), 0)
      return sum + poTotal
    }, 0)

    // Calculate profit
    const grossProfit = totalRevenue - totalExpenses
    const profitMargin = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0

    // Group by month
    const monthlyData: any = {}

    invoices.forEach((inv) => {
      const month = new Date(inv.issueDate).toLocaleDateString("en-US", { month: "short", year: "numeric" })
      if (!monthlyData[month]) {
        monthlyData[month] = { month, revenue: 0, expenses: 0 }
      }
      monthlyData[month].revenue += Number(inv.total)
    })

    purchaseOrders.forEach((po) => {
      const month = new Date(po.createdAt).toLocaleDateString("en-US", { month: "short", year: "numeric" })
      const poTotal = po.items.reduce((sum, item) => sum + Number(item.totalPrice), 0)
      if (!monthlyData[month]) {
        monthlyData[month] = { month, revenue: 0, expenses: 0 }
      }
      monthlyData[month].expenses += poTotal
    })

    // Calculate profit for each month
    const monthlyProfitLoss = Object.values(monthlyData).map((data: any) => ({
      ...data,
      profit: data.revenue - data.expenses,
      margin: data.revenue > 0 ? ((data.revenue - data.expenses) / data.revenue) * 100 : 0,
    }))

    return NextResponse.json({
      success: true,
      data: {
        summary: {
          totalRevenue,
          totalExpenses,
          grossProfit,
          profitMargin: Math.round(profitMargin * 100) / 100,
        },
        monthly: monthlyProfitLoss,
        invoices: invoices.map((inv) => ({
          id: inv.id,
          invoiceNumber: inv.invoiceNumber,
          amount: Number(inv.total),
          date: inv.issueDate,
          projectName: inv.project?.name || "N/A",
        })),
        expenses: purchaseOrders.map((po) => ({
          id: po.id,
          orderNumber: po.orderNumber,
          amount: po.items.reduce((sum, item) => sum + Number(item.totalPrice), 0),
          date: po.createdAt,
          supplierName: po.supplier?.name || "N/A",
          itemCount: po.items.length,
        })),
        periods: {
          current: {
            revenue: totalRevenue,
            expenses: totalExpenses,
            profit: grossProfit,
          },
        },
      },
    })
  } catch (error) {
    console.error("Get profit loss report error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

