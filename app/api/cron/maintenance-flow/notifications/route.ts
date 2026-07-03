import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { computeMachineStatus } from "@/lib/maintenance-flow/machine-status"
import { getCompanyDateFormat, formatDateServer } from "@/lib/utils/server-date-format"

function verifyCronKey(request: NextRequest): boolean {
  const cronKey = request.headers.get("x-cron-key")
  const expectedKey = process.env.CRON_SECRET
  if (!expectedKey || !cronKey) return false
  return cronKey === expectedKey
}

async function alreadySentToday(companyId: string, userId: string, contractId: string, tag: string): Promise<boolean> {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const tomorrow = new Date(today)
  tomorrow.setDate(tomorrow.getDate() + 1)

  const existing = await prisma.notification.findFirst({
    where: {
      companyId,
      userId,
      createdAt: { gte: today, lt: tomorrow },
      metadata: { contains: `"contractId":"${contractId}"` },
    },
  })
  if (!existing) return false
  try {
    const meta = existing.metadata ? JSON.parse(existing.metadata) : null
    return meta?.tag === tag
  } catch {
    return existing.metadata?.includes(contractId) ?? false
  }
}

async function getAdminIds(companyId: string): Promise<string[]> {
  const admins = await prisma.user.findMany({
    where: { companyId, role: { in: ["owner", "admin", "manager"] }, isActive: true },
    select: { id: true },
  })
  return admins.map((a) => a.id)
}

export async function GET(request: NextRequest) {
  if (!verifyCronKey(request)) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 })
  }

  // Fetch all active machine contracts with service entry counts and latest assignment
  const contracts = await prisma.machineContract.findMany({
    where: { status: { not: "inactive" } },
    include: {
      _count: { select: { serviceEntries: true } },
      assignments: {
        where: { status: { in: ["pending", "in_progress"] } },
        select: { technicianId: true },
        orderBy: { scheduledDate: "asc" },
        take: 1,
      },
    },
  })

  let sent = 0

  for (const contract of contracts) {
    try {
      const result = computeMachineStatus({
        installationDate: contract.installationDate,
        warrantyEndDate: contract.warrantyEndDate,
        freeMonths: contract.freeMonths,
        freeServiceCount: contract.freeServiceCount,
        alertDays: contract.alertDays,
        paidConfig: contract.paidConfig as any,
        status: contract.status,
        serviceEntriesCount: contract._count.serviceEntries,
      })

      // Only notify for alert-worthy states
      if (!result.isInAlertWindow && result.label !== "paid-required" && result.label !== "expired") continue

      const adminIds = await getAdminIds(contract.companyId)
      if (adminIds.length === 0) continue

      const companyDateFormat = await getCompanyDateFormat(contract.companyId)
      const assignedTechId: string | null = contract.assignments[0]?.technicianId ?? null
      const machineName = `${contract.machineNo} — ${contract.machineName}`
      const clientInfo = `${contract.clientName}${contract.location ? ` (${contract.location})` : ""}`
      const expiryDateStr = formatDateServer(result.freeExpiry, companyDateFormat)

      let tag: string
      let adminTitle: string
      let adminMessage: string
      let techTitle: string
      let techMessage: string
      let severity: "error" | "warning" | "info"

      if (result.label === "expired") {
        tag = `${contract.id}_expired`
        severity = "error"
        adminTitle = `Machine Free Service Expired — ${contract.machineNo}`
        adminMessage = `${machineName} for ${clientInfo} — free service period expired on ${expiryDateStr}. ${result.servicesUsed}/${contract.freeServiceCount} visits used. Initiate a paid contract.`
        techTitle = `Machine Service Expired — ${contract.machineNo}`
        techMessage = `${machineName} (${clientInfo}) — free service has expired as of ${expiryDateStr}. Contact admin for next steps.`
      } else if (result.label === "paid-required") {
        tag = `${contract.id}_paid_required`
        severity = "warning"
        adminTitle = `Paid Contract Required — ${contract.machineNo}`
        adminMessage = `${machineName} for ${clientInfo} — free visits exhausted (${result.servicesUsed}/${contract.freeServiceCount} used). Set up a paid service contract.`
        techTitle = `Service Visits Exhausted — ${contract.machineNo}`
        techMessage = `${machineName} (${clientInfo}) — all ${contract.freeServiceCount} free visits have been used. Future visits require a paid contract.`
      } else {
        // isInAlertWindow (expiring soon)
        tag = `${contract.id}_expiring_${result.daysUntilFreeExpiry}d`
        severity = result.daysUntilFreeExpiry <= 7 ? "warning" : "info"
        adminTitle = `Free Service Expiring Soon — ${contract.machineNo}`
        adminMessage = `${machineName} for ${clientInfo} — free service expires on ${expiryDateStr} (${result.daysUntilFreeExpiry} days left). ${result.servicesRemaining} visit${result.servicesRemaining !== 1 ? "s" : ""} remaining.`
        techTitle = `Machine Service Expiring Soon — ${contract.machineNo}`
        techMessage = `${machineName} (${clientInfo}) — free service period ends on ${expiryDateStr} (${result.daysUntilFreeExpiry} days left).`
      }

      // Notify admins
      for (const userId of adminIds) {
        const skip = await alreadySentToday(contract.companyId, userId, contract.id, tag)
        if (skip) continue

        await NotificationHelper.notifyUser(
          contract.companyId,
          userId,
          adminTitle,
          adminMessage,
          severity,
          "/maintenance-flow/alerts",
          { contractId: contract.id, tag, machineNo: contract.machineNo }
        )
        sent++
      }

      // Notify assigned technician (if not already an admin)
      if (assignedTechId && !adminIds.includes(assignedTechId)) {
        const techTag = `${tag}_tech`
        const skip = await alreadySentToday(contract.companyId, assignedTechId, contract.id, techTag)
        if (!skip) {
          await NotificationHelper.notifyUser(
            contract.companyId,
            assignedTechId,
            techTitle,
            techMessage,
            severity,
            "/maintenance-flow/alerts",
            { contractId: contract.id, tag: techTag, machineNo: contract.machineNo }
          )
          sent++
        }
      }
    } catch (err) {
      console.error(`[mf-cron] Error processing contract ${contract.id}:`, err)
    }
  }

  return NextResponse.json({
    success: true,
    message: `Maintenance Flow notification cron complete. Sent ${sent} notifications.`,
    stats: { contractsChecked: contracts.length, notificationsSent: sent },
  })
}

export async function POST(request: NextRequest) {
  return GET(request)
}
