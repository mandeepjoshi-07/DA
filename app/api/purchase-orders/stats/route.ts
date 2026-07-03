import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const where = { companyId: user.companyId }

    // Get all purchase orders for the company
    const purchaseOrders = await prisma.purchaseOrder.findMany({
      where,
      select: {
        status: true,
        totalAmount: true,
      },
    })

    const totalOrders = purchaseOrders.length
    const totalAmount = purchaseOrders.reduce((sum, po) => sum + Number(po.totalAmount), 0)

    const statusCounts = purchaseOrders.reduce(
      (acc, po) => {
        acc[po.status] = (acc[po.status] || 0) + 1
        return acc
      },
      {} as Record<string, number>,
    )

    const averageOrderValue = totalOrders > 0 ? totalAmount / totalOrders : 0

    const stats = {
      totalOrders,
      totalAmount,
      draftOrders: statusCounts.draft || 0,
      confirmedOrders: statusCounts.confirmed || 0,
      deliveredOrders: statusCounts.delivered || 0,
      cancelledOrders: statusCounts.cancelled || 0,
      averageOrderValue,
    }

    return NextResponse.json({
      success: true,
      data: stats,
    })
  } catch (error) {
    console.error("Get purchase order stats error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
