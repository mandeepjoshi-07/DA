import type { InsightGenerator } from "./types"
import { maxUpdatedAt, rowCount, pickRandom } from "./utils"

export const suppliersInsights: InsightGenerator = {
  async signature({ prisma, companyId }) {
    const m = await maxUpdatedAt(prisma, "suppliers", companyId)
    const c = await rowCount(prisma, "suppliers", companyId)
    return `suppliers:${m}:${c}`
  },

  async compute({ prisma, companyId }) {
    const messages: string[] = []
    const where = { companyId } as any

    const [total, recent30] = await Promise.all([
      prisma.supplier.count({ where }),
      prisma.supplier.count({
        where: { ...where, createdAt: { gte: new Date(Date.now() - 30 * 86400000) } },
      }),
    ])

    if (total === 0) {
      return [
        "No suppliers yet — add your first one to start tracking purchase orders.",
        "Empty supplier book. Add suppliers to enable PO workflows.",
      ]
    }

    messages.push(`Tracking ${total} supplier${total === 1 ? "" : "s"} in your network.`)
    if (recent30 > 0) {
      messages.push(`${recent30} new supplier${recent30 === 1 ? "" : "s"} added in the last 30 days.`)
    }

    // Top supplier by PO count — best-effort.
    try {
      const top = await prisma.$queryRawUnsafe<{ name: string; cnt: bigint }[]>(
        `SELECT s.name AS name, COUNT(po.id) AS cnt
         FROM suppliers s
         LEFT JOIN purchase_orders po ON po.supplierId = s.id AND po.companyId = s.companyId
         WHERE s.companyId = ?
         GROUP BY s.id
         ORDER BY cnt DESC
         LIMIT 1`,
        companyId
      )
      const t = top[0]
      if (t && Number(t.cnt) > 0) {
        messages.push(`Most active supplier: ${t.name} with ${Number(t.cnt)} purchase order${Number(t.cnt) === 1 ? "" : "s"}.`)
      }
    } catch {
      // ignore
    }

    messages.push("Tip: add multiple contacts per supplier so messages don't get lost.")
    messages.push("Pro tip: track lead times in the supplier notes — the team will thank you.")
    return pickRandom(messages, Math.min(8, messages.length))
  },
}
