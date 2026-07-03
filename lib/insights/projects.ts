import type { InsightGenerator } from "./types"
import { maxUpdatedAt, rowCount, pickRandom } from "./utils"

export const projectsInsights: InsightGenerator = {
  async signature({ prisma, companyId }) {
    const m = await maxUpdatedAt(prisma, "projects", companyId)
    const c = await rowCount(prisma, "projects", companyId)
    return `projects:${m}:${c}`
  },

  async compute({ prisma, companyId }) {
    const messages: string[] = []

    // Pull a small set of rollups in one go.
    const where = { companyId } as any
    const [total, counts, overdue, completedThisMonth, biggest, oldestPending] = await Promise.all([
      prisma.project.count({ where }),
      prisma.project.groupBy({ by: ["status"], where, _count: true }),
      // Projects with endDate in the past and not yet completed.
      prisma.project.count({
        where: {
          ...where,
          endDate: { lt: new Date() },
          status: { notIn: ["completed", "Completed", "cancelled", "Cancelled"] },
        },
      }),
      prisma.project.count({
        where: {
          ...where,
          status: { in: ["completed", "Completed"] },
          updatedAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) },
        },
      }),
      // Don't select `currency` here — the column is missing on older
      // databases and would throw on SELECT, killing the whole compute.
      prisma.project.findFirst({
        where: { ...where, budget: { not: null } },
        orderBy: { budget: "desc" },
        select: { name: true, budget: true, clientName: true },
      }),
      prisma.project.findFirst({
        where: { ...where, status: { in: ["pending", "Pending"] } },
        orderBy: { createdAt: "asc" },
        select: { name: true, createdAt: true },
      }),
    ])

    if (total === 0) {
      return [
        "No projects yet — create your first one to start tracking progress.",
        "Your project workspace is empty. Add a project to see insights here.",
      ]
    }

    const statusMap = new Map<string, number>()
    for (const c of counts) statusMap.set(String(c.status).toLowerCase(), (c as any)._count)
    const inProgress = statusMap.get("in progress") || statusMap.get("in_progress") || 0
    const completed = statusMap.get("completed") || 0
    const onHold = statusMap.get("on hold") || statusMap.get("on_hold") || 0
    const pending = statusMap.get("pending") || 0

    messages.push(`You're managing ${total} project${total === 1 ? "" : "s"} — ${inProgress} actively in progress.`)

    if (overdue > 0) {
      messages.push(`${overdue} project${overdue === 1 ? " is" : "s are"} past the planned end date — worth a quick review.`)
      messages.push(`Heads up: ${overdue} overdue project${overdue === 1 ? "" : "s"} need${overdue === 1 ? "s" : ""} attention.`)
    }
    if (overdue === 0 && inProgress > 0) {
      messages.push(`Every active project is on schedule — clean slate ✨`)
    }

    if (completedThisMonth > 0) {
      messages.push(`${completedThisMonth} project${completedThisMonth === 1 ? "" : "s"} wrapped up this month. Nice cadence.`)
    }

    if (onHold > 0) {
      messages.push(`${onHold} project${onHold === 1 ? " is" : "s are"} on hold — anything you can unblock?`)
    }

    if (pending > 5) {
      messages.push(`${pending} projects are still in pending — pick a few to kick off this week.`)
    }

    if (biggest && biggest.budget) {
      const budget = Number(biggest.budget).toLocaleString()
      messages.push(`Your biggest project right now: ${biggest.name} (₹${budget}) for ${biggest.clientName}.`)
    }

    if (oldestPending) {
      const days = Math.floor((Date.now() - new Date(oldestPending.createdAt).getTime()) / (1000 * 60 * 60 * 24))
      if (days > 14) {
        messages.push(`"${oldestPending.name}" has been pending for ${days} days — time to start or close it?`)
      }
    }

    if (completed > 0 && total > 0) {
      const rate = Math.round((completed / total) * 100)
      messages.push(`Lifetime completion rate: ${rate}%. Steady progress.`)
    }

    // Curiosity / variety filler — always-safe nudges.
    messages.push("Tip: tag your projects with priority to surface what matters first.")
    messages.push("Pro tip: use the date filter to scope this view to recent activity.")

    // Trim to a reasonable size and shuffle so different visits show different sets.
    return pickRandom(messages, Math.min(8, messages.length))
  },
}
