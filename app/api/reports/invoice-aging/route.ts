import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const now = new Date()
    const companyFilter = { companyId: user.companyId }

    // Get all invoices that are not paid
    const invoices = await prisma.invoice.findMany({
      where: {
        ...companyFilter,
        status: { not: "paid" },
      },
      include: {
        project: {
          select: {
            id: true,
            name: true,
            clientName: true,
            budget: true,
          },
        },
        payments: {
          select: {
            amountReceived: true,
          },
        },
      },
      orderBy: { dueDate: "asc" },
    })

    // Calculate aging buckets
    const agingBuckets = {
      current: { amount: 0, count: 0, invoices: [] as any[] }, // Not due yet
      days30: { amount: 0, count: 0, invoices: [] as any[] }, // 1-30 days overdue
      days60: { amount: 0, count: 0, invoices: [] as any[] }, // 31-60 days overdue
      days90: { amount: 0, count: 0, invoices: [] as any[] }, // 61-90 days overdue
      over90: { amount: 0, count: 0, invoices: [] as any[] }, // Over 90 days overdue
    }

    invoices.forEach((inv) => {
      const dueDate = new Date(inv.dueDate)
      const daysOverdue = Math.floor((now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24))
      const totalPaid = inv.payments.reduce((sum, p) => sum + Number(p.amountReceived), 0)
      const outstanding = Number(inv.total) - totalPaid

      if (outstanding <= 0) return

      const invoiceData = {
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        issueDate: inv.issueDate,
        dueDate: inv.dueDate,
        total: Number(inv.total),
        outstanding,
        daysOverdue: daysOverdue > 0 ? daysOverdue : 0,
        status: inv.status,
        projectName: inv.project?.name || "N/A",
        clientName: inv.project?.clientName || inv.clientName || "N/A",
        totalPaid,
      }

      if (daysOverdue <= 0) {
        agingBuckets.current.amount += outstanding
        agingBuckets.current.count += 1
        agingBuckets.current.invoices.push(invoiceData)
      } else if (daysOverdue <= 30) {
        agingBuckets.days30.amount += outstanding
        agingBuckets.days30.count += 1
        agingBuckets.days30.invoices.push(invoiceData)
      } else if (daysOverdue <= 60) {
        agingBuckets.days60.amount += outstanding
        agingBuckets.days60.count += 1
        agingBuckets.days60.invoices.push(invoiceData)
      } else if (daysOverdue <= 90) {
        agingBuckets.days90.amount += outstanding
        agingBuckets.days90.count += 1
        agingBuckets.days90.invoices.push(invoiceData)
      } else {
        agingBuckets.over90.amount += outstanding
        agingBuckets.over90.count += 1
        agingBuckets.over90.invoices.push(invoiceData)
      }
    })

    const totalOutstanding = Object.values(agingBuckets).reduce((sum, bucket) => sum + bucket.amount, 0)

    // Flatten all invoices for detailed list
    const allInvoices = Object.values(agingBuckets)
      .flatMap((bucket) => bucket.invoices)
      .sort((a, b) => b.daysOverdue - a.daysOverdue) // Sort by days overdue (most overdue first)

    return NextResponse.json({
      success: true,
      data: {
        summary: {
          totalOutstanding,
          totalInvoices: invoices.length,
        },
        agingBuckets: {
          current: {
            label: "Current",
            ...agingBuckets.current,
          },
          days30: {
            label: "1-30 Days",
            ...agingBuckets.days30,
          },
          days60: {
            label: "31-60 Days",
            ...agingBuckets.days60,
          },
          days90: {
            label: "61-90 Days",
            ...agingBuckets.days90,
          },
          over90: {
            label: "Over 90 Days",
            ...agingBuckets.over90,
          },
        },
        invoices: allInvoices, // Flattened list for detailed view
      },
    })
  } catch (error) {
    console.error("Get invoice aging report error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

