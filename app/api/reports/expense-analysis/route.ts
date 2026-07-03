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

    const companyFilter: any = { companyId: user.companyId }

    const dateFilter: any = {}
    if (startDate) {
      dateFilter.gte = new Date(`${startDate}T00:00:00.000Z`)
    }
    if (endDate) {
      dateFilter.lte = new Date(`${endDate}T23:59:59.999Z`)
    }

    // Get purchase orders (expenses)
    const purchaseOrders = await prisma.purchaseOrder.findMany({
      where: {
        ...companyFilter,
        ...(Object.keys(dateFilter).length > 0 && { createdAt: dateFilter }),
      },
      include: {
        items: {
          include: {
            item: {
              select: {
                id: true,
                name: true,
                category: true,
              },
            },
          },
        },
        supplier: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    })

    // Calculate totals
    const totalExpenses = purchaseOrders.reduce((sum, po) => {
      const poTotal = po.items.reduce((itemSum, item) => itemSum + Number(item.totalPrice), 0)
      return sum + poTotal
    }, 0)

    // Group by supplier
    const bySupplier = purchaseOrders.reduce((acc: any, po) => {
      const supplierName = po.supplier?.name || "Unknown"
      const poTotal = po.items.reduce((sum, item) => sum + Number(item.totalPrice), 0)
      if (!acc[supplierName]) {
        acc[supplierName] = {
          supplierName,
          supplierId: po.supplierId,
          total: 0,
          orderCount: 0,
        }
      }
      acc[supplierName].total += poTotal
      acc[supplierName].orderCount += 1
      return acc
    }, {})

    // Group by category (from inventory items)
    const byCategory: any = {}
    purchaseOrders.forEach((po) => {
      po.items.forEach((item) => {
        const category = item.item?.category || "Uncategorized"
        if (!byCategory[category]) {
          byCategory[category] = { category, total: 0, itemCount: 0 }
        }
        byCategory[category].total += Number(item.totalPrice)
        byCategory[category].itemCount += 1
      })
    })

    // Group by month
    const byMonth = purchaseOrders.reduce((acc: any, po) => {
      const month = new Date(po.createdAt).toLocaleDateString("en-US", { month: "short", year: "numeric" })
      const poTotal = po.items.reduce((sum, item) => sum + Number(item.totalPrice), 0)
      if (!acc[month]) {
        acc[month] = { month, total: 0, orderCount: 0 }
      }
      acc[month].total += poTotal
      acc[month].orderCount += 1
      return acc
    }, {})

    return NextResponse.json({
      success: true,
      data: {
        summary: {
          totalExpenses,
          totalOrders: purchaseOrders.length,
          averageOrder: purchaseOrders.length > 0 ? totalExpenses / purchaseOrders.length : 0,
        },
        bySupplier: Object.values(bySupplier),
        byCategory: Object.values(byCategory),
        byMonth: Object.values(byMonth),
        purchaseOrders: purchaseOrders.map((po) => {
          const poTotal = po.items.reduce((sum, item) => sum + Number(item.totalPrice), 0)
          return {
            id: po.id,
            orderNumber: po.orderNumber,
            date: po.createdAt,
            status: po.status,
            supplierName: po.supplier?.name || "Unknown",
            amount: poTotal,
            itemCount: po.items.length,
          }
        }),
      },
    })
  } catch (error) {
    console.error("Get expense analysis report error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

