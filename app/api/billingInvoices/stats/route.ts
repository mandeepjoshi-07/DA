import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const where:any = { companyId: user.companyId }

    // Get current date for overdue calculation
    const currentDate = new Date()
    currentDate.setHours(23, 59, 59, 999) // End of today

    // Get invoice statistics
    const [
      totalInvoices,
      paidInvoices,
      draftInvoices,
      sentInvoices,
      overdueInvoices,
      totalRevenue,
      pendingAmount,
      overdueAmount,
    ] = await Promise.all([
      prisma.invoice.count({ where }),
      prisma.invoice.count({ where: { ...where, status: "paid" } }),
      prisma.invoice.count({ where: { ...where, status: "draft" } }),
      prisma.invoice.count({ where: { ...where, status: "sent" } }),
      // Overdue invoices: past due date and not paid
      prisma.invoice.count({ 
        where: { 
          ...where, 
          dueDate: { lt: currentDate },
          status: { not: "paid" }
        } 
      }),
      prisma.invoice.aggregate({
        where: { ...where, status: "paid" },
        _sum: { total: true },
      }),
      // Calculate pending amount: total - sum of payments for non-paid invoices
      prisma.$queryRaw`
        SELECT COALESCE(SUM(i.total - COALESCE(p.totalPaid, 0)), 0) as pendingAmount
        FROM invoices i
        LEFT JOIN (
          SELECT invoiceId, SUM(amountReceived) as totalPaid
          FROM payments
          GROUP BY invoiceId
        ) p ON i.id = p.invoiceId
        WHERE i.companyId = ${user.companyId} 
          AND i.status != 'paid'
          AND (i.total - COALESCE(p.totalPaid, 0)) > 0
      `,
      // Calculate overdue amount: total - sum of payments for overdue invoices
      prisma.$queryRaw`
        SELECT COALESCE(SUM(i.total - COALESCE(p.totalPaid, 0)), 0) as overdueAmount
        FROM invoices i
        LEFT JOIN (
          SELECT invoiceId, SUM(amountReceived) as totalPaid
          FROM payments
          GROUP BY invoiceId
        ) p ON i.id = p.invoiceId
        WHERE i.companyId = ${user.companyId} 
          AND i.dueDate < ${currentDate}
          AND i.status != 'paid'
          AND (i.total - COALESCE(p.totalPaid, 0)) > 0
      `,
    ])

    const totalRevenueAmount = Number(totalRevenue._sum.total || 0)
    const averageInvoiceValue = totalInvoices > 0 
      ? totalRevenueAmount / totalInvoices 
      : 0

    // Get monthly revenue for the last 12 months
    const twelveMonthsAgo = new Date()
    twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12)

    const monthlyRevenue = await prisma.$queryRaw`
      SELECT 
        DATE_FORMAT(issueDate, '%Y-%m') as month,
        SUM(total) as revenue,
        COUNT(*) as count
      FROM invoices 
      WHERE companyId = ${user.companyId} 
        AND status = 'paid' 
        AND issueDate >= ${twelveMonthsAgo}
      GROUP BY DATE_FORMAT(issueDate, '%Y-%m')
      ORDER BY month ASC
    ` as Array<{ month: string; revenue: number; count: number }>

    // Get additional overdue details
    const overdueInvoicesDetails = await prisma.invoice.findMany({
      where: { 
        ...where, 
        dueDate: { lt: currentDate },
        status: { not: "paid" }
      },
      select: {
        id: true,
        invoiceNumber: true,
        total: true,
        dueDate: true,
        status: true,
        clientName: true,
        project: {
          select: {
            name: true,
          }
        }
      },
      orderBy: {
        dueDate: 'asc'
      }
    })

    // Type the raw query results properly
    const pendingResult = pendingAmount as unknown as [{ pendingAmount: number }]
    const overdueResult = overdueAmount as unknown as [{ overdueAmount: number }]

    const stats = {
      totalInvoices,
      totalRevenue: Number(totalRevenue._sum.total || 0),
      pendingAmount: Number(pendingResult[0]?.pendingAmount || 0),
      overdueAmount: Number(overdueResult[0]?.overdueAmount || 0),
      paidInvoices,
      draftInvoices,
      sentInvoices,
      overdueInvoices,
      averageInvoiceValue: Number(averageInvoiceValue),
      monthlyRevenue: monthlyRevenue.map(item => ({
        month: item.month,
        revenue: Number(item.revenue),
        count: Number(item.count),
      })),
      overdueInvoicesDetails: overdueInvoicesDetails.map(invoice => ({
        id: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        total: Number(invoice.total),
        dueDate: invoice.dueDate,
        status: invoice.status,
        clientName: invoice.clientName,
        projectName: invoice.project?.name || 'No Project',
        daysOverdue: Math.ceil((currentDate.getTime() - invoice.dueDate.getTime()) / (1000 * 60 * 60 * 24))
      })),
    }

    return NextResponse.json({
      success: true,
      data: stats,
    })
  } catch (error) {
    console.error("Get invoice stats error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
