import type { InsightGenerator } from "./types"
import { maxUpdatedAt, rowCount, pickRandom } from "./utils"

export const itemsInsights: InsightGenerator = {
  async signature({ prisma, companyId }) {
    const im = await maxUpdatedAt(prisma, "inventory_items", companyId)
    const ic = await rowCount(prisma, "inventory_items", companyId)
    return `items:${im}:${ic}`
  },

  async compute({ prisma, companyId }) {
    const messages: string[] = []
    const where = { companyId } as any

    const [total, categoryGroups, byStatus] = await Promise.all([
      prisma.inventoryItem.count({ where }),
      prisma.inventoryItem.groupBy({ by: ["category"], where, _count: true }),
      prisma.inventoryItem.groupBy({ by: ["status"], where, _count: true }),
    ])

    if (total === 0) {
      return [
        "No catalog items yet — add your first product to start tracking inventory.",
        "Empty catalog. Once you add items, low-stock alerts and value insights will appear here.",
      ]
    }

    messages.push(`Your catalog has ${total} item${total === 1 ? "" : "s"} across ${categoryGroups.length} categor${categoryGroups.length === 1 ? "y" : "ies"}.`)

    // Top category by count
    const sortedCats = [...categoryGroups].sort((a, b) => (b as any)._count - (a as any)._count)
    if (sortedCats.length > 0) {
      const top = sortedCats[0]
      messages.push(`"${top.category}" is your largest category with ${(top as any)._count} item${(top as any)._count === 1 ? "" : "s"}.`)
    }

    const sMap = new Map<string, number>()
    for (const s of byStatus) sMap.set(String(s.status).toLowerCase(), (s as any)._count)
    const inactive = sMap.get("inactive") || 0
    const discontinued = sMap.get("discontinued") || 0
    if (inactive > 0) {
      messages.push(`${inactive} item${inactive === 1 ? " is" : "s are"} marked inactive — clean them up or reactivate?`)
    }
    if (discontinued > 0) {
      messages.push(`${discontinued} discontinued item${discontinued === 1 ? "" : "s"} still in your catalog.`)
    }

    // Low-stock detection (best-effort — skipped if `inventory` table missing).
    try {
      const lowStock = await prisma.$queryRawUnsafe<{ c: bigint }[]>(
        `SELECT COUNT(DISTINCT i.id) AS c
         FROM inventory_items i
         LEFT JOIN inventory inv ON inv.inventoryItemId = i.id
         WHERE i.companyId = ?
           AND COALESCE(inv.quantity, 0) <= COALESCE(i.minStock, 0)
           AND COALESCE(i.minStock, 0) > 0`,
        companyId
      )
      const lowCount = Number(lowStock[0]?.c || 0)
      if (lowCount > 0) {
        messages.push(`${lowCount} item${lowCount === 1 ? " is" : "s are"} at or below minimum stock — restock soon.`)
        messages.push(`Heads up: ${lowCount} low-stock alert${lowCount === 1 ? "" : "s"} active.`)
      }
    } catch {
      // ignore
    }

    messages.push("Tip: tag items with brand & model to make purchase orders quicker to build.")
    messages.push("Pro tip: items without SKU codes are harder to receive. Add SKUs where you can.")

    return pickRandom(messages, Math.min(8, messages.length))
  },
}
