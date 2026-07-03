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

    // Fetch default currency first — needed for currency-grouped queries below
    const companyForCurrency = await prisma.company.findUnique({
      where: { id: user.companyId },
      select: { currency: true }
    })
    const defaultCurrency = companyForCurrency?.currency ?? "USD"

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
      paidInvoicesTotal,
      partiallyPaidRevenue,
      pendingAmount,
      overdueAmount,
    ] = await Promise.all([
      prisma.invoice.count({ where }),
      prisma.invoice.count({ where: { ...where, status: "paid" } }),
      prisma.invoice.count({ where: { ...where, status: "draft" } }),
      prisma.invoice.count({ where: { ...where, status: "sent" } }),
      // Overdue invoices: past due date, not paid, not cancelled
      prisma.invoice.count({
        where: {
          ...where,
          dueDate: { lt: currentDate },
          status: { notIn: ["paid", "cancelled"] }
        }
      }),
      // Calculate revenue from fully paid invoices
      prisma.invoice.aggregate({
        where: { ...where, status: "paid" },
        _sum: { total: true },
      }),
      // Calculate revenue from partially paid invoices (sum of received amounts)
      prisma.$queryRaw`
        SELECT COALESCE(SUM(p.amountReceived), 0) as partiallyPaidRevenue
        FROM payments p
        INNER JOIN invoices i ON p.invoiceId = i.id
        WHERE i.companyId = ${user.companyId}
          AND i.status = 'partially_paid'
      `,
      // Pending: draft (full amount) + sent/pending/partially_paid (remaining balance) — exclude cancelled
      prisma.$queryRaw`
        SELECT COALESCE(SUM(i.total - COALESCE(p.totalPaid, 0)), 0) as pendingAmount
        FROM invoices i
        LEFT JOIN (
          SELECT invoiceId, SUM(amountReceived) as totalPaid
          FROM payments
          GROUP BY invoiceId
        ) p ON i.id = p.invoiceId
        WHERE i.companyId = ${user.companyId}
          AND i.status NOT IN ('paid', 'cancelled')
          AND (i.total - COALESCE(p.totalPaid, 0)) > 0
      `,
      // Overdue: past due date, not paid (draft/cancelled excluded)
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
          AND i.status NOT IN ('paid', 'draft', 'cancelled')
          AND (i.total - COALESCE(p.totalPaid, 0)) > 0
      `,
    ])

    // Pending amount grouped by currency
    const pendingByCurrencyRaw = await prisma.$queryRaw<Array<{ currency: string; amount: number }>>`
      SELECT COALESCE(NULLIF(TRIM(i.currency), ''), ${defaultCurrency ?? 'USD'}) as currency,
             COALESCE(SUM(i.total - COALESCE(p.totalPaid, 0)), 0) as amount
      FROM invoices i
      LEFT JOIN (
        SELECT invoiceId, SUM(amountReceived) as totalPaid
        FROM payments
        GROUP BY invoiceId
      ) p ON i.id = p.invoiceId
      WHERE i.companyId = ${user.companyId}
        AND i.status NOT IN ('paid', 'cancelled')
        AND (i.total - COALESCE(p.totalPaid, 0)) > 0
      GROUP BY COALESCE(NULLIF(TRIM(i.currency), ''), ${defaultCurrency ?? 'USD'})
      ORDER BY amount DESC
    `

    // Overdue amount grouped by currency
    const overdueByCurrencyRaw = await prisma.$queryRaw<Array<{ currency: string; amount: number }>>`
      SELECT COALESCE(NULLIF(TRIM(i.currency), ''), ${defaultCurrency ?? 'USD'}) as currency,
             COALESCE(SUM(i.total - COALESCE(p.totalPaid, 0)), 0) as amount
      FROM invoices i
      LEFT JOIN (
        SELECT invoiceId, SUM(amountReceived) as totalPaid
        FROM payments
        GROUP BY invoiceId
      ) p ON i.id = p.invoiceId
      WHERE i.companyId = ${user.companyId}
        AND i.dueDate < ${currentDate}
        AND i.status NOT IN ('paid', 'draft', 'cancelled')
        AND (i.total - COALESCE(p.totalPaid, 0)) > 0
      GROUP BY COALESCE(NULLIF(TRIM(i.currency), ''), ${defaultCurrency ?? 'USD'})
      ORDER BY amount DESC
    `

    // Combine fully paid invoice totals with partially paid received amounts
    const paidInvoicesTotalAmount = Number(paidInvoicesTotal._sum.total || 0)
    const partiallyPaidResult = partiallyPaidRevenue as unknown as [{ partiallyPaidRevenue: number }]
    const partiallyPaidRevenueAmount = Number(partiallyPaidResult[0]?.partiallyPaidRevenue || 0)
    const totalRevenueAmount = paidInvoicesTotalAmount + partiallyPaidRevenueAmount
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
        status: { notIn: ["paid", "cancelled"] }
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

    // Revenue by currency: paid invoices use full total, partially_paid use received amount only
    const allInvoicesByCurrency = await prisma.$queryRaw<Array<{ currency: string; amount: number }>>`
      SELECT COALESCE(NULLIF(TRIM(i.currency), ''), ${defaultCurrency}) as currency,
             SUM(
               CASE
                 WHEN i.status = 'paid' THEN i.total
                 WHEN i.status = 'partially_paid' THEN COALESCE(p.totalPaid, 0)
                 ELSE 0
               END
             ) as amount
      FROM invoices i
      LEFT JOIN (
        SELECT invoiceId, SUM(amountReceived) as totalPaid
        FROM payments
        GROUP BY invoiceId
      ) p ON i.id = p.invoiceId
      WHERE i.companyId = ${user.companyId}
        AND i.status IN ('paid', 'partially_paid')
      GROUP BY COALESCE(NULLIF(TRIM(i.currency), ''), ${defaultCurrency})
      ORDER BY amount DESC
    `

    const revenueByCurrency = allInvoicesByCurrency.map(row => ({
      currency: row.currency,
      amount: Number(row.amount)
    }))

    // Type the raw query results properly
    const pendingResult = pendingAmount as unknown as [{ pendingAmount: number }]
    const overdueResult = overdueAmount as unknown as [{ overdueAmount: number }]

    const stats = {
      totalInvoices,
      totalRevenue: totalRevenueAmount,
      pendingAmount: Number(pendingResult[0]?.pendingAmount || 0),
      overdueAmount: Number(overdueResult[0]?.overdueAmount || 0),
      paidInvoices,
      draftInvoices,
      sentInvoices,
      overdueInvoices,
      revenueByCurrency,
      pendingByCurrency: pendingByCurrencyRaw.map(r => ({ currency: r.currency, amount: Number(r.amount) })),
      overdueByCurrency: overdueByCurrencyRaw.map(r => ({ currency: r.currency, amount: Number(r.amount) })),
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
