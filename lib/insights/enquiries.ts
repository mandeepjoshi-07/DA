import type { InsightGenerator } from "./types"
import { maxUpdatedAt, rowCount, pickRandom } from "./utils"

export const enquiriesInsights: InsightGenerator = {
  async signature({ prisma, companyId }) {
    const m = await maxUpdatedAt(prisma, "enquiries", companyId)
    const c = await rowCount(prisma, "enquiries", companyId)
    return `enquiries:${m}:${c}`
  },

  async compute({ prisma, companyId }) {
    const messages: string[] = []
    const where = { companyId } as any
    const sevenDaysAgo = new Date(Date.now() - 7 * 86400000)
    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000)

    const [total, statusGroups, priorityGroups, last7, last30, urgent, oldestNew] = await Promise.all([
      prisma.enquiry.count({ where }),
      prisma.enquiry.groupBy({ by: ["status"], where, _count: true }),
      prisma.enquiry.groupBy({ by: ["priority"], where, _count: true }),
      prisma.enquiry.count({ where: { ...where, createdAt: { gte: sevenDaysAgo } } }),
      prisma.enquiry.count({ where: { ...where, createdAt: { gte: thirtyDaysAgo } } }),
      prisma.enquiry.count({
        where: { ...where, priority: "urgent", status: { notIn: ["converted", "cancelled"] } },
      }),
      prisma.enquiry.findFirst({
        where: { ...where, status: "new" },
        orderBy: { createdAt: "asc" },
        select: { clientName: true, createdAt: true },
      }),
    ])

    if (total === 0) {
      return [
        "No enquiries yet. Once leads start coming in, you'll see insights here.",
        "Your CRM is fresh. Capture a few enquiries to see what's working.",
      ]
    }

    const sMap = new Map<string, number>()
    for (const s of statusGroups) sMap.set(String(s.status).toLowerCase(), (s as any)._count)
    const newCount = sMap.get("new") || 0
    const inProgress = sMap.get("in_progress") || 0
    const quoted = sMap.get("quoted") || 0
    const converted = sMap.get("converted") || 0
    const cancelled = sMap.get("cancelled") || 0

    const conversionRate = total > 0 ? Math.round((converted / total) * 100) : 0

    messages.push(`You've captured ${total} enquir${total === 1 ? "y" : "ies"} so far.`)

    if (last7 > 0) {
      messages.push(`${last7} new enquir${last7 === 1 ? "y" : "ies"} in the last 7 days. ${last7 >= 5 ? "Strong week." : "Keep them flowing."}`)
    }
    if (last30 > 0 && last7 === 0) {
      messages.push(`${last30} enquiries in the last 30 days — nothing new this week though.`)
    }

    if (newCount > 0) {
      messages.push(`${newCount} enquir${newCount === 1 ? "y is" : "ies are"} sitting in "New" — first responses move conversion.`)
    }
    if (inProgress > 0) {
      messages.push(`${inProgress} enquir${inProgress === 1 ? "y is" : "ies are"} in progress. Any close to a quote?`)
    }
    if (quoted > 0) {
      messages.push(`${quoted} quotation${quoted === 1 ? "" : "s"} pending decision — a nudge might help.`)
    }
    if (urgent > 0) {
      messages.push(`${urgent} urgent lead${urgent === 1 ? "" : "s"} still open. Don't let them cool off.`)
    }

    if (converted > 0) {
      messages.push(`Lifetime conversion: ${conversionRate}% (${converted} of ${total}).`)
    }
    if (cancelled > 0 && total > 0) {
      const lossRate = Math.round((cancelled / total) * 100)
      if (lossRate > 30) {
        messages.push(`${lossRate}% of enquiries get cancelled — worth checking why.`)
      }
    }

    if (oldestNew) {
      const days = Math.floor((Date.now() - new Date(oldestNew.createdAt).getTime()) / 86400000)
      if (days > 5) {
        messages.push(`${oldestNew.clientName}'s enquiry has been "New" for ${days} days. Reach out today?`)
      }
    }

    // Curiosity nudges
    messages.push("Tip: priority + assignee filters surface the leads that need a human now.")
    messages.push("Did you know? Enquiries can be converted directly into projects from the row menu.")

    return pickRandom(messages, Math.min(8, messages.length))
  },
}
