import { prisma } from "@/lib/db"
import { ActivityLogService } from "@/lib/services/activity-log.service"

type MarkOverdueOptions = {
  now?: Date
  timezone?: string | null
}

const toCents = (v: number) => Math.round(Number(v) * 100)
const fromCents = (c: number) => c / 100

export async function markInvoicesOverdue(options: MarkOverdueOptions = {}) {
  const now = options.now ?? new Date()

  // start of today in server time; can be extended for specific TZ later
  const startOfToday = new Date(now)
  startOfToday.setHours(0, 0, 0, 0)

  // Find candidate invoices whose due date has passed and are not paid/cancelled/overdue already
  // Only process invoices that are NOT already paid or overdue
  const candidates = await prisma.invoice.findMany({
    where: {
      dueDate: { lt: startOfToday },
      status: { 
        in: ["draft", "sent", "partially_paid", "pending"] // Include all non-paid statuses (excludes "paid" and "overdue")
      },
    },
    select: { id: true, total: true, companyId: true, status: true, dueDate: true, invoiceNumber: true },
  })

  if (candidates.length === 0) {
    return { checked: 0, updated: 0, companiesAffected: [] as string[] }
  }

  // Aggregate payments per invoice in a single query
  const paymentSums = await prisma.payment.groupBy({
    by: ["invoiceId"],
    where: { invoiceId: { in: candidates.map((c) => c.id) } },
    _sum: { amountReceived: true },
  })

  const invoiceIdToReceivedCents = new Map<string, number>()
  for (const row of paymentSums) {
    invoiceIdToReceivedCents.set(
      row.invoiceId,
      Math.round(Number(row._sum.amountReceived || 0) * 100)
    )
  }

  const toUpdate: { id: string; companyId: string }[] = []
  for (const inv of candidates) {
    const totalCents = toCents(Number(inv.total))
    const receivedCents = invoiceIdToReceivedCents.get(inv.id) ?? 0
    if (receivedCents < totalCents) {
      toUpdate.push({ id: inv.id, companyId: inv.companyId as any })
    }
  }

  if (toUpdate.length === 0) {
    return { checked: candidates.length, updated: 0, companiesAffected: [] as string[] }
  }

  // Update in batches
  const updatedIds: string[] = []
  for (const chunkStart of Array.from({ length: Math.ceil(toUpdate.length / 100) }, (_, i) => i * 100)) {
    const chunk = toUpdate.slice(chunkStart, chunkStart + 100)
    const ids = chunk.map((c) => c.id)
    await prisma.invoice.updateMany({
      where: { id: { in: ids } },
      data: { status: "overdue", updatedAt: new Date() },
    })
    updatedIds.push(...ids)
  }

  // Log summary
  console.log(`[markInvoicesOverdue] Checked ${candidates.length} invoices, marked ${updatedIds.length} as overdue`)

  // Activity logs (best-effort)
  for (const u of toUpdate) {
    await ActivityLogService.logActivity({
      userId: null as any,
      companyId: u.companyId as any,
      action: "status_changed",
      entityType: "invoice",
      entityId: u.id,
      metadata: JSON.stringify({ newStatus: "overdue" }) as any,
    }).catch(() => {})
  }

  const companiesAffected = Array.from(new Set(toUpdate.map((t) => t.companyId)))
  return { checked: candidates.length, updated: updatedIds.length, companiesAffected }
}


