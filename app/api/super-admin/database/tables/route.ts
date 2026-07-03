import type { NextRequest } from "next/server"
import { requireSuperAdmin } from "@/lib/auth"
import { prisma } from "@/lib/db"

export async function GET(request: NextRequest) {
  const authResult = await requireSuperAdmin(request)
  if (authResult instanceof Response) return authResult

  try {
    const tables = await getTableStatistics()
    return Response.json({ success: true, data: tables })
  } catch (error) {
    console.error("Table stats error:", error)
    return Response.json({ success: false, error: "Failed to retrieve table statistics" }, { status: 500 })
  }
}

async function getTableStatistics() {
  // MySQL information_schema: size + approximate row count + last updated
  const rows = await prisma.$queryRawUnsafe<
    { name: string; approx_rows: bigint; size_mb: number; last_updated: Date | null }[]
  >(
    `SELECT TABLE_NAME AS name,
       COALESCE(TABLE_ROWS, 0) AS approx_rows,
       ROUND((DATA_LENGTH + INDEX_LENGTH) / 1024 / 1024, 3) AS size_mb,
       UPDATE_TIME AS last_updated
     FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'
     ORDER BY (DATA_LENGTH + INDEX_LENGTH) DESC
     LIMIT 50`
  )

  // Override approximate counts for key tables with exact Prisma counts
  const exactCounts: Record<string, number> = {}
  const [companies, users, projects, invoices, invoiceItems, inventoryItems, inventory,
    purchaseOrders, stockOuts, maintenanceRecords, payments, subscriptionPayments,
    notifications, userActivityLogs, activityLogs, clients, supportTickets] = await Promise.all([
    prisma.company.count(),
    prisma.user.count(),
    prisma.project.count(),
    prisma.invoice.count(),
    prisma.invoiceItem.count(),
    prisma.inventoryItem.count(),
    prisma.inventory.count(),
    prisma.purchaseOrder.count(),
    prisma.stockOut.count(),
    prisma.maintenanceRecord.count(),
    prisma.payment.count(),
    prisma.subscriptionPayment.count(),
    prisma.notification.count(),
    prisma.userActivityLog.count(),
    prisma.activityLog.count(),
    prisma.client.count(),
    prisma.supportTicket.count(),
  ])
  exactCounts["companies"] = companies
  exactCounts["users"] = users
  exactCounts["projects"] = projects
  exactCounts["invoices"] = invoices
  exactCounts["invoice_items"] = invoiceItems
  exactCounts["inventory_items"] = inventoryItems
  exactCounts["inventory"] = inventory
  exactCounts["purchase_orders"] = purchaseOrders
  exactCounts["stock_outs"] = stockOuts
  exactCounts["maintenance_records"] = maintenanceRecords
  exactCounts["payments"] = payments
  exactCounts["subscription_payments"] = subscriptionPayments
  exactCounts["notifications"] = notifications
  exactCounts["user_activity_logs"] = userActivityLogs
  exactCounts["activity_logs"] = activityLogs
  exactCounts["clients"] = clients
  exactCounts["support_tickets"] = supportTickets

  const now = new Date()
  return rows.map((r) => {
    const sizeMb = Number(r.size_mb || 0)
    const sizeDisplay = sizeMb >= 1 ? `${sizeMb.toFixed(2)} MB` : `${Math.round(sizeMb * 1024)} KB`
    const records = exactCounts[r.name] ?? Number(r.approx_rows)

    let lastUpdated = "Never"
    if (r.last_updated) {
      const diffMs = now.getTime() - new Date(r.last_updated).getTime()
      const diffMin = Math.floor(diffMs / 60000)
      const diffHr = Math.floor(diffMs / 3600000)
      const diffDay = Math.floor(diffMs / 86400000)
      if (diffMin < 60) lastUpdated = `${diffMin}m ago`
      else if (diffHr < 24) lastUpdated = `${diffHr}h ago`
      else lastUpdated = `${diffDay}d ago`
    }

    return { name: r.name, records, size: sizeDisplay, lastUpdated }
  })
}
