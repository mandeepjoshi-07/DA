import type { InsightGenerator } from "./types"
import { maxUpdatedAt, rowCount, pickRandom } from "./utils"

export const purchaseOrdersInsights: InsightGenerator = {
  async signature({ prisma, companyId }) {
    const m = await maxUpdatedAt(prisma, "purchase_orders", companyId)
    const c = await rowCount(prisma, "purchase_orders", companyId)
    return `po:${m}:${c}`
  },

  async compute({ prisma, companyId }) {
    const messages: string[] = []
    const where = { companyId } as any
    const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1)

    const [total, statusGroups, thisMonth] = await Promise.all([
      prisma.purchaseOrder.count({ where }),
      prisma.purchaseOrder.groupBy({ by: ["status"], where, _count: true }),
      prisma.purchaseOrder.count({
        where: { ...where, createdAt: { gte: startOfMonth } },
      }),
    ])

    if (total === 0) {
      return [
        "No purchase orders yet — create your first PO from a supplier page.",
        "Empty PO list. Once you place orders you'll see procurement insights here.",
      ]
    }

    const sMap = new Map<string, number>()
    for (const s of statusGroups) sMap.set(String(s.status).toLowerCase(), (s as any)._count)
    const draft = sMap.get("draft") || 0
    const open = sMap.get("open") || sMap.get("pending") || sMap.get("sent") || 0
    const received = sMap.get("received") || sMap.get("completed") || 0

    messages.push(`You've raised ${total} purchase order${total === 1 ? "" : "s"} all-time.`)
    if (thisMonth > 0) {
      messages.push(`${thisMonth} PO${thisMonth === 1 ? "" : "s"} created this month.`)
    }
    if (draft > 0) {
      messages.push(`${draft} PO${draft === 1 ? " is" : "s are"} sitting in draft — send them to start delivery.`)
    }
    if (open > 0) {
      messages.push(`${open} PO${open === 1 ? " is" : "s are"} awaiting delivery — track ETAs with suppliers.`)
    }
    if (received > 0) {
      messages.push(`${received} PO${received === 1 ? " has" : "s have"} been fully received.`)
    }

    messages.push("Tip: filter by status to focus on POs that need action this week.")
    messages.push("Pro tip: auto-create receiving entries when a PO is partially or fully delivered.")
    return pickRandom(messages, Math.min(8, messages.length))
  },
}
