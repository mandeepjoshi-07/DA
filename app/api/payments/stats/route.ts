import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getAuthenticatedUser } from '@/lib/auth'

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Get current date for month calculations
    const now = new Date()
    const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0)

    // Get total payments count and amount
    const totalPayments = await prisma.payment.count({
      where: {
        companyId: user.companyId!,
      },
    })

    const totalAmountResult = await prisma.payment.aggregate({
      where: {
        companyId: user.companyId!,
      },
      _sum: {
        amountReceived: true,
      },
    })

    // Get this month's payments
    const thisMonthResult = await prisma.payment.aggregate({
      where: {
        companyId: user.companyId!,
        paymentDate: {
          gte: startOfThisMonth,
        },
      },
      _sum: {
        amountReceived: true,
      },
    })

    // Get last month's payments
    const lastMonthResult = await prisma.payment.aggregate({
      where: {
        companyId: user.companyId!,
        paymentDate: {
          gte: startOfLastMonth,
          lte: endOfLastMonth,
        },
      },
      _sum: {
        amountReceived: true,
      },
    })

    const stats = {
      totalPayments,
      totalAmount: Number(totalAmountResult._sum.amountReceived || 0),
      thisMonth: Number(thisMonthResult._sum.amountReceived || 0),
      lastMonth: Number(lastMonthResult._sum.amountReceived || 0),
    }

    return NextResponse.json({
      success: true,
      data: stats,
    })
  } catch (error) {
    console.error("Get payment stats error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

