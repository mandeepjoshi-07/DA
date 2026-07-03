import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { getCompanyDateFormat, formatDateServer } from "@/lib/utils/server-date-format"

function verifyCronKey(request: NextRequest): boolean {
  const cronKey = request.headers.get("x-cron-key")
  const expectedKey = process.env.CRON_SECRET
  if (!expectedKey || !cronKey) return false
  return cronKey === expectedKey
}

async function alreadyNotifiedToday(companyId: string, poId: string): Promise<boolean> {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const tomorrow = new Date(today)
  tomorrow.setDate(tomorrow.getDate() + 1)

  const existing = await prisma.notification.findFirst({
    where: {
      companyId,
      createdAt: { gte: today, lt: tomorrow },
      metadata: { contains: poId },
      title: { contains: "Overdue PO Payment" },
    },
    select: { id: true },
  })
  return !!existing
}

function parseExpectedDate(orderDate: Date, paymentTerms: string | null): Date | null {
  if (!paymentTerms) return null
  const term = paymentTerms.toLowerCase().trim()
  if (term.includes("receipt") || term.includes("immediate") || term === "cod") {
    return new Date(orderDate)
  }
  const match = term.match(/(\d+)/)
  if (match) {
    const d = new Date(orderDate)
    d.setDate(d.getDate() + parseInt(match[1], 10))
    return d
  }
  return null
}

export async function GET(request: NextRequest) {
  if (!verifyCronKey(request)) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
  }

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  let notified = 0
  let skipped = 0
  let errors = 0

  try {
    // Get all companies
    const companies = await prisma.company.findMany({ select: { id: true } })

    for (const company of companies) {
      // Fetch all non-cancelled/draft POs for this company with supplier payment terms
      const purchaseOrders = await prisma.purchaseOrder.findMany({
        where: {
          companyId: company.id,
          status: { notIn: ["cancelled", "draft"] },
        },
        include: {
          supplier: { select: { name: true, paymentTerms: true } },
        },
      })

      // Fetch existing payments for this company
      let paymentsByPo = new Map<string, number>()
      try {
        const payments = await (prisma as any).poPayment.findMany({
          where: { companyId: company.id },
          select: { purchaseOrderId: true, amount: true },
        })
        for (const p of payments) {
          paymentsByPo.set(
            p.purchaseOrderId,
            (paymentsByPo.get(p.purchaseOrderId) ?? 0) + Number(p.amount)
          )
        }
      } catch {
        // po_payments table doesn't exist yet — skip payment deduction
      }

      const companyDateFormat = await getCompanyDateFormat(company.id)

      for (const po of purchaseOrders) {
        const expectedDate = parseExpectedDate(po.orderDate, po.supplier.paymentTerms)
        if (!expectedDate || expectedDate >= today) continue // not overdue

        const totalPaid = paymentsByPo.get(po.id) ?? 0
        const balance = Number(po.totalAmount) - totalPaid
        if (balance <= 0) continue // fully paid

        // Skip if already notified today for this PO
        const alreadySent = await alreadyNotifiedToday(company.id, po.id)
        if (alreadySent) { skipped++; continue }

        const daysOverdue = Math.floor(
          (today.getTime() - expectedDate.getTime()) / (1000 * 60 * 60 * 24)
        )
        const title = `Overdue PO Payment — ${po.orderNumber}`
        const message = `Payment of ₹${balance.toFixed(2)} to ${po.supplier.name} is overdue by ${daysOverdue} day${daysOverdue !== 1 ? "s" : ""}. Expected: ${formatDateServer(expectedDate, companyDateFormat)}.`

        try {
          await NotificationHelper.notifyCompanyUsers(
            company.id,
            title,
            message,
            "error",
            "/po-payments",
            {
              poId: po.id,
              orderNumber: po.orderNumber,
              supplierId: po.supplierId,
              balance,
              daysOverdue,
              type: "po_payment_overdue",
            },
            ["ADMIN", "MANAGER"]
          )
          notified++
        } catch (err) {
          console.error(`[po-overdue-cron] Failed to notify for PO ${po.orderNumber}:`, err)
          errors++
        }
      }
    }

    console.log(`[po-overdue-cron] Done — notified: ${notified}, skipped: ${skipped}, errors: ${errors}`)
    return NextResponse.json({ success: true, notified, skipped, errors })
  } catch (error) {
    console.error("[po-overdue-cron] Fatal error:", error)
    return NextResponse.json({ success: false, error: "Cron job failed" }, { status: 500 })
  }
}

// Allow manual POST trigger
export const POST = GET
