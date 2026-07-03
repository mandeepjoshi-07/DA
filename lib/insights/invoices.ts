import type { InsightGenerator } from "./types"
import { maxUpdatedAt, rowCount, pickRandom } from "./utils"

export const invoicesInsights: InsightGenerator = {
  async signature({ prisma, companyId }) {
    const m = await maxUpdatedAt(prisma, "invoices", companyId)
    const c = await rowCount(prisma, "invoices", companyId)
    return `invoices:${m}:${c}`
  },

  async compute({ prisma, companyId }) {
    const messages: string[] = []
    const where = { companyId } as any
    const now = new Date()

    const [total, statusGroups, overdue, dueSoon, paidThisMonth] = await Promise.all([
      prisma.invoice.count({ where }),
      prisma.invoice.groupBy({ by: ["status"], where, _count: true }),
      prisma.invoice.count({
        where: { ...where, dueDate: { lt: now }, status: { notIn: ["paid", "cancelled"] } },
      }),
      prisma.invoice.count({
        where: {
          ...where,
          dueDate: { gte: now, lte: new Date(Date.now() + 7 * 86400000) },
          status: { notIn: ["paid", "cancelled"] },
        },
      }),
      prisma.invoice.aggregate({
        where: {
          ...where,
          status: "paid",
          updatedAt: { gte: new Date(now.getFullYear(), now.getMonth(), 1) },
        },
        _sum: { total: true },
        _count: true,
      }),
    ])

    if (total === 0) {
      return [
        "No invoices yet — create your first one to start tracking revenue.",
        "Your billing dashboard is empty. Issue an invoice to see insights here.",
      ]
    }

    const sMap = new Map<string, number>()
    for (const s of statusGroups) sMap.set(String(s.status).toLowerCase(), (s as any)._count)
    const draft = sMap.get("draft") || 0
    const sent = sMap.get("sent") || 0
    const paid = sMap.get("paid") || 0
    const partiallyPaid = sMap.get("partially_paid") || 0
    const cancelled = sMap.get("cancelled") || 0

    messages.push(`You've issued ${total} invoice${total === 1 ? "" : "s"} all-time.`)

    if (overdue > 0) {
      messages.push(`${overdue} invoice${overdue === 1 ? " is" : "s are"} overdue — collecting these is the highest-leverage thing today.`)
      messages.push(`Heads up: ${overdue} unpaid invoice${overdue === 1 ? "" : "s"} past due. A reminder usually does the trick.`)
    }
    if (dueSoon > 0) {
      messages.push(`${dueSoon} invoice${dueSoon === 1 ? "" : "s"} due in the next 7 days — keep an eye on them.`)
    }
    if (overdue === 0 && sent > 0) {
      messages.push("Zero overdue invoices — your collections are tight. Well done.")
    }

    if (draft > 0) {
      messages.push(`${draft} invoice${draft === 1 ? " is" : "s are"} sitting in draft — send them to start the clock.`)
    }
    if (partiallyPaid > 0) {
      messages.push(`${partiallyPaid} invoice${partiallyPaid === 1 ? "" : "s"} partially paid — a quick follow-up could close them out.`)
    }

    if (paidThisMonth._count > 0) {
      const sum = paidThisMonth._sum.total ? Number(paidThisMonth._sum.total).toLocaleString() : "0"
      messages.push(`${paidThisMonth._count} invoice${paidThisMonth._count === 1 ? "" : "s"} paid this month — that's a healthy pulse.`)
    }
    if (paid > 0 && total > 0) {
      const collectRate = Math.round((paid / total) * 100)
      messages.push(`Lifetime payment rate: ${collectRate}%.`)
    }

    if (cancelled > 0 && total > 0) {
      const cancelRate = Math.round((cancelled / total) * 100)
      if (cancelRate > 15) {
        messages.push(`${cancelRate}% of invoices got cancelled — worth checking the reasons.`)
      }
    }

    messages.push("Tip: filter by status + date range to focus on what needs collection this week.")
    messages.push("Did you know? Bulk-uploading invoices saves a lot of typing.")

    return pickRandom(messages, Math.min(8, messages.length))
  },
}
