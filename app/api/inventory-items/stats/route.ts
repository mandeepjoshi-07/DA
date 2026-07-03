import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const where:any = { companyId: user.companyId }

    // Get total items count
    const totalItems = await prisma.inventoryItem.count({ where })

    // Get active items count
    const activeItems = await prisma.inventoryItem.count({
      where: { ...where, status: "active" }
    })

    // Get low stock items count (only items where minStock > 0 and quantity <= minStock)
    const lowStockItems = await prisma.inventoryItem.count({
      where: {
        ...where,
        minStock: { gt: 0 },
        quantity: { lte: prisma.inventoryItem.fields.minStock },
      }
    })

    // Get total value
    const items = await prisma.inventoryItem.findMany({
      where,
      select: {
        quantity: true,
        unitPrice: true,
      },
    })

    const totalValue = items.reduce((sum, item) => {
      return sum + (item.quantity * (item.unitPrice || 0))
    }, 0)

    // Get categories with counts
    const categoriesData = await prisma.inventoryItem.groupBy({
      by: ['category'],
      where,
      _count: {
        category: true,
      },
    })

    const categories = categoriesData.map(item => ({
      category: item.category,
      count: item._count.category,
    }))

    return NextResponse.json({
      success: true,
      data: {
        totalItems,
        activeItems,
        lowStockItems,
        totalValue,
        categories,
      },
    })
  } catch (error) {
    console.error("Get inventory stats error:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch inventory statistics" },
      { status: 500 }
    )
  }
}
