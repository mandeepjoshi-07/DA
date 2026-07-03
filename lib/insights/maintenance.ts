import type { InsightGenerator } from "./types"
import { maxUpdatedAt, rowCount, pickRandom } from "./utils"

export const maintenanceInsights: InsightGenerator = {
  async signature({ prisma, companyId }) {
    const m = await maxUpdatedAt(prisma, "maintenance_records", companyId)
    const c = await rowCount(prisma, "maintenance_records", companyId)
    return `maintenance:${m}:${c}`
  },

  async compute({ prisma, companyId }) {
    const messages: string[] = []
    const where = { companyId } as any
    const now = new Date()
    const sevenDaysFromNow = new Date(Date.now() + 7 * 86400000)

    const [total, statusGroups, overdue, dueThisWeek, completedThisMonth] = await Promise.all([
      prisma.maintenanceRecord.count({ where }),
      prisma.maintenanceRecord.groupBy({ by: ["status"], where, _count: true }),
      prisma.maintenanceRecord.count({
        where: {
          ...where,
          scheduledDate: { lt: now },
          status: { notIn: ["completed", "cancelled"] },
        },
      }),
      prisma.maintenanceRecord.count({
        where: {
          ...where,
          scheduledDate: { gte: now, lte: sevenDaysFromNow },
          status: { notIn: ["completed", "cancelled"] },
        },
      }),
      prisma.maintenanceRecord.count({
        where: {
          ...where,
          status: "completed",
          updatedAt: { gte: new Date(now.getFullYear(), now.getMonth(), 1) },
        },
      }),
    ])

    if (total === 0) {
      return [
        "No maintenance records yet — schedule your first service to keep equipment healthy.",
        "Empty maintenance schedule. Add a template to auto-schedule recurring service.",
      ]
    }

    const sMap = new Map<string, number>()
    for (const s of statusGroups) sMap.set(String(s.status).toLowerCase(), (s as any)._count)
    const inProgress = sMap.get("in_progress") || 0
    const scheduled = sMap.get("scheduled") || 0

    messages.push(`Tracking ${total} maintenance record${total === 1 ? "" : "s"} across your installations.`)

    if (overdue > 0) {
      messages.push(`${overdue} maintenance task${overdue === 1 ? " is" : "s are"} overdue — schedule them before equipment suffers.`)
    }
    if (dueThisWeek > 0) {
      messages.push(`${dueThisWeek} maintenance task${dueThisWeek === 1 ? "" : "s"} due in the next 7 days. Plan the routes.`)
    }
    if (overdue === 0 && scheduled > 0) {
      messages.push("Nothing overdue — your maintenance schedule is healthy.")
    }
    if (inProgress > 0) {
      messages.push(`${inProgress} maintenance job${inProgress === 1 ? " is" : "s are"} in progress right now.`)
    }
    if (completedThisMonth > 0) {
      messages.push(`${completedThisMonth} job${completedThisMonth === 1 ? "" : "s"} completed this month — solid throughput.`)
    }

    messages.push("Tip: serviceable items get auto-scheduled if you set a maintenance template.")
    messages.push("Did you know? Use the client view to see all installations grouped by customer.")

    return pickRandom(messages, Math.min(8, messages.length))
  },
}
