import type { InsightGenerator } from "./types"
import { maxUpdatedAt, pickRandom } from "./utils"

// Dashboard insights are a cross-cut of everything — combine signals from
// projects + invoices + enquiries.
export const dashboardInsights: InsightGenerator = {
  async signature({ prisma, companyId }) {
    const [p, e, i] = await Promise.all([
      maxUpdatedAt(prisma, "projects", companyId),
      maxUpdatedAt(prisma, "enquiries", companyId),
      maxUpdatedAt(prisma, "invoices", companyId),
    ])
    return `dashboard:${p}:${e}:${i}`
  },

  async compute({ prisma, companyId }) {
    const messages: string[] = []
    const where = { companyId } as any
    const now = new Date()
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)

    const [
      activeProjects,
      overdueInvoices,
      newEnquiries30,
      paidThisMonth,
      lowMaintenance,
      pendingProjects,
    ] = await Promise.all([
      prisma.project.count({ where: { ...where, status: { in: ["in progress", "In Progress"] } } }),
      prisma.invoice.count({
        where: { ...where, dueDate: { lt: now }, status: { notIn: ["paid", "cancelled"] } },
      }),
      prisma.enquiry.count({
        where: { ...where, createdAt: { gte: new Date(Date.now() - 30 * 86400000) } },
      }),
      prisma.invoice.aggregate({
        where: { ...where, status: "paid", updatedAt: { gte: startOfMonth } },
        _sum: { total: true },
        _count: true,
      }),
      prisma.maintenanceRecord.count({
        where: {
          ...where,
          scheduledDate: { lt: now },
          status: { notIn: ["completed", "cancelled"] },
        },
      }),
      prisma.project.count({ where: { ...where, status: { in: ["pending", "Pending"] } } }),
    ])

    messages.push("Welcome to your command center — here's what's pulsing today.")

    if (activeProjects > 0) {
      messages.push(`${activeProjects} project${activeProjects === 1 ? "" : "s"} actively in progress right now.`)
    }
    if (overdueInvoices > 0) {
      messages.push(`${overdueInvoices} invoice${overdueInvoices === 1 ? " is" : "s are"} overdue — collecting these is the highest-impact task today.`)
    } else {
      messages.push("Zero overdue invoices — your collections are tight. Nice.")
    }
    if (newEnquiries30 > 0) {
      messages.push(`${newEnquiries30} new enquir${newEnquiries30 === 1 ? "y" : "ies"} in the last 30 days. Follow up on the warmest ones.`)
    }
    if (paidThisMonth._count > 0 && paidThisMonth._sum.total) {
      messages.push(`Already collected ₹${Number(paidThisMonth._sum.total).toLocaleString()} this month from ${paidThisMonth._count} paid invoices.`)
    }
    if (lowMaintenance > 0) {
      messages.push(`${lowMaintenance} maintenance task${lowMaintenance === 1 ? " is" : "s are"} overdue — quick wins for customer trust.`)
    }
    if (pendingProjects > 5) {
      messages.push(`${pendingProjects} projects still pending — pick a few to start this week.`)
    }

    // Filler positives / nudges
    messages.push("Tip: the search box at the top of every list page accepts client names too.")
    messages.push("Did you know? You can filter projects by date range from the advanced filter panel.")
    messages.push("Pro tip: pin your most-used pages — the sidebar remembers preferences per user.")

    return pickRandom(messages, Math.min(8, messages.length))
  },
}
