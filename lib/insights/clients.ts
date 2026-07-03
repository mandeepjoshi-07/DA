import type { InsightGenerator } from "./types"
import { maxUpdatedAt, rowCount, pickRandom } from "./utils"

export const clientsInsights: InsightGenerator = {
  async signature({ prisma, companyId }) {
    const m = await maxUpdatedAt(prisma, "clients", companyId)
    const c = await rowCount(prisma, "clients", companyId)
    return `clients:${m}:${c}`
  },

  async compute({ prisma, companyId }) {
    const messages: string[] = []
    const where = { companyId, deletedAt: null } as any

    const [total, active, inactive, newest, recent30] = await Promise.all([
      prisma.client.count({ where }),
      prisma.client.count({ where: { ...where, isActive: true } }),
      prisma.client.count({ where: { ...where, isActive: false } }),
      prisma.client.findFirst({
        where,
        orderBy: { createdAt: "desc" },
        select: { name: true, createdAt: true },
      }),
      prisma.client.count({
        where: { ...where, createdAt: { gte: new Date(Date.now() - 30 * 86400000) } },
      }),
    ])

    if (total === 0) {
      return [
        "No clients yet — add your first one to start tracking projects per customer.",
        "Empty client directory. Once you add clients you'll see relationship insights here.",
      ]
    }

    messages.push(`You're managing ${total} client${total === 1 ? "" : "s"} — ${active} active.`)
    if (recent30 > 0) {
      messages.push(`${recent30} new client${recent30 === 1 ? "" : "s"} added in the last 30 days. Great momentum.`)
    }
    if (inactive > 0) {
      messages.push(`${inactive} client${inactive === 1 ? " is" : "s are"} inactive — re-engage or archive?`)
    }
    if (newest && recent30 > 0) {
      const days = Math.floor((Date.now() - new Date(newest.createdAt).getTime()) / 86400000)
      messages.push(`Newest client: ${newest.name} (added ${days === 0 ? "today" : `${days} day${days === 1 ? "" : "s"} ago`}).`)
    }

    messages.push("Tip: click the folder icon next to a client to jump straight to their projects.")
    messages.push("Did you know? Linking enquiries to a client tracks the full lifecycle from lead to recurring work.")
    return pickRandom(messages, Math.min(8, messages.length))
  },
}
