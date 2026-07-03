import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { getCompanyDateFormat, formatDateServer } from "@/lib/utils/server-date-format"

function verifyCronKey(request: NextRequest): boolean {
  const cronKey = request.headers.get("x-cron-key")
  const expectedKey = process.env.CRON_SECRET
  if (!expectedKey || !cronKey) return false
  return cronKey === expectedKey
}

async function alreadySentToday(companyId: string, userId: string, amcId: string, tag: string): Promise<boolean> {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const tomorrow = new Date(today)
  tomorrow.setDate(tomorrow.getDate() + 1)

  const existing = await prisma.notification.findFirst({
    where: {
      companyId,
      userId,
      createdAt: { gte: today, lt: tomorrow },
      metadata: { contains: `"amcId":"${amcId}"` },
    },
  })
  if (!existing) return false
  try {
    const meta = existing.metadata ? JSON.parse(existing.metadata) : null
    return meta?.tag === tag
  } catch {
    return existing.metadata?.includes(amcId) ?? false
  }
}

async function getAdmins(companyId: string): Promise<string[]> {
  const admins = await prisma.user.findMany({
    where: { companyId, role: { in: ["owner", "admin", "manager"] }, isActive: true },
    select: { id: true },
  })
  return admins.map(a => a.id)
}

export async function GET(request: NextRequest) {
  if (!verifyCronKey(request)) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 })
  }

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const todayEnd = new Date(today)
  todayEnd.setHours(23, 59, 59, 999)

  const oneDayLater = new Date(today)
  oneDayLater.setDate(oneDayLater.getDate() + 1)
  const oneDayLaterEnd = new Date(oneDayLater)
  oneDayLaterEnd.setHours(23, 59, 59, 999)

  const sevenDaysLater = new Date(today)
  sevenDaysLater.setDate(sevenDaysLater.getDate() + 7)
  const sevenDaysLaterEnd = new Date(sevenDaysLater)
  sevenDaysLaterEnd.setHours(23, 59, 59, 999)

  // Fetch ALL AMCs (both active and expired) that have pending quarters
  const amcs = await prisma.amc.findMany({
    include: {
      client: { select: { id: true, name: true } },
    },
  })

  let sent = 0

  for (const amc of amcs) {
    try {
      const adminIds = await getAdmins(amc.companyId)
      if (adminIds.length === 0) continue

      const companyDateFormat = await getCompanyDateFormat(amc.companyId)
      const clientName = amc.client?.name || amc.contractNo
      const isExpired = new Date(amc.endDate) < today

      // ── 1. EXPIRED AMC → notify admins ──────────────────────────────────────
      if (isExpired) {
        const expiredTag = `${amc.id}_expired`
        const expiredDateStr = formatDateServer(amc.endDate, companyDateFormat)

        for (const userId of adminIds) {
          const skip = await alreadySentToday(amc.companyId, userId, amc.id, expiredTag)
          if (skip) continue

          await NotificationHelper.notifyUser(
            amc.companyId,
            userId,
            `AMC Expired — ${clientName}`,
            `AMC contract ${amc.contractNo} for ${clientName} expired on ${expiredDateStr}. Please renew to continue servicing.`,
            "error",
            "/amc/register",
            { amcId: amc.id, tag: expiredTag, contractNo: amc.contractNo }
          )
          sent++
        }
      }

      // ── 2. QUARTER OVERDUE/DUE TODAY/UPCOMING → notify admins + assigned worker ─
      const quarters = [
        {
          key: "q1",
          status: (amc as any).q1Status,
          servicingDate: (amc as any).q1ServicingDate,
          assignedTo: (amc as any).q1AssignedTo as string | null,
        },
        {
          key: "q2",
          status: (amc as any).q2Status,
          servicingDate: (amc as any).q2ServicingDate,
          assignedTo: (amc as any).q2AssignedTo as string | null,
        },
        {
          key: "q3",
          status: (amc as any).q3Status,
          servicingDate: (amc as any).q3ServicingDate,
          assignedTo: (amc as any).q3AssignedTo as string | null,
        },
        {
          key: "q4",
          status: (amc as any).q4Status,
          servicingDate: (amc as any).q4ServicingDate,
          assignedTo: (amc as any).q4AssignedTo as string | null,
        },
      ]

      for (const q of quarters) {
        if (!q.servicingDate || q.status === "done") continue

        const svcDate = new Date(q.servicingDate)
        svcDate.setHours(0, 0, 0, 0)

        let notifType: "upcoming_7days" | "upcoming_1day" | "due_today" | "overdue" | null = null

        if (svcDate >= oneDayLater && svcDate <= oneDayLaterEnd) {
          notifType = "upcoming_1day"
        } else if (svcDate >= sevenDaysLater && svcDate <= sevenDaysLaterEnd) {
          notifType = "upcoming_7days"
        } else if (svcDate >= today && svcDate <= todayEnd) {
          notifType = "due_today"
        } else if (svcDate < today) {
          notifType = "overdue"
        }

        if (!notifType) continue

        const dateStr = formatDateServer(svcDate, companyDateFormat)
        const qLabel = q.key.toUpperCase()
        const tag = `${amc.id}_${q.key}_${notifType}`

        const adminTitle = notifType === "overdue"
          ? `AMC Servicing Overdue — ${qLabel}`
          : notifType === "due_today"
          ? `AMC Servicing Due Today — ${qLabel}`
          : notifType === "upcoming_1day"
          ? `AMC Servicing Tomorrow — ${qLabel}`
          : `AMC Servicing in 7 Days — ${qLabel}`

        const adminMessage = notifType === "overdue"
          ? `${clientName} (${amc.contractNo}) — ${qLabel} servicing was due on ${dateStr} and is still pending.`
          : notifType === "due_today"
          ? `${clientName} (${amc.contractNo}) — ${qLabel} servicing is scheduled for today (${dateStr}).`
          : notifType === "upcoming_1day"
          ? `${clientName} (${amc.contractNo}) — ${qLabel} servicing is due tomorrow (${dateStr}). Please ensure the technician is ready.`
          : `${clientName} (${amc.contractNo}) — ${qLabel} servicing is due on ${dateStr} (7 days away).`

        const severity = notifType === "overdue" ? "error" : notifType === "due_today" || notifType === "upcoming_1day" ? "warning" : "info"

        // Notify admins
        for (const userId of adminIds) {
          const skip = await alreadySentToday(amc.companyId, userId, amc.id, tag)
          if (skip) continue

          await NotificationHelper.notifyUser(
            amc.companyId,
            userId,
            adminTitle,
            adminMessage,
            severity,
            "/amc/register",
            { amcId: amc.id, quarter: q.key, tag, contractNo: amc.contractNo }
          )
          sent++
        }

        // Notify assigned worker (if set and not already an admin)
        if (q.assignedTo && !adminIds.includes(q.assignedTo)) {
          const workerTag = `${tag}_worker`
          const skip = await alreadySentToday(amc.companyId, q.assignedTo, amc.id, workerTag)
          if (!skip) {
            const workerTitle = notifType === "overdue"
              ? `Your AMC Service is Overdue — ${qLabel}`
              : notifType === "due_today"
              ? `Your AMC Service is Due Today — ${qLabel}`
              : notifType === "upcoming_1day"
              ? `Your AMC Service is Tomorrow — ${qLabel}`
              : `Upcoming AMC Service — ${qLabel}`

            const workerMessage = notifType === "overdue"
              ? `${clientName} (${amc.contractNo}) — ${qLabel} servicing assigned to you was due on ${dateStr} and is still pending.`
              : notifType === "due_today"
              ? `${clientName} (${amc.contractNo}) — ${qLabel} servicing assigned to you is due today (${dateStr}).`
              : notifType === "upcoming_1day"
              ? `${clientName} (${amc.contractNo}) — ${qLabel} servicing assigned to you is tomorrow (${dateStr}). Please be prepared.`
              : `${clientName} (${amc.contractNo}) — ${qLabel} servicing assigned to you is due on ${dateStr} (7 days away).`

            await NotificationHelper.notifyUser(
              amc.companyId,
              q.assignedTo,
              workerTitle,
              workerMessage,
              severity,
              "/amc/register",
              { amcId: amc.id, quarter: q.key, tag: workerTag, contractNo: amc.contractNo }
            )
            sent++
          }
        }
      }
    } catch (err) {
      console.error(`[amc-cron] Error processing AMC ${amc.id}:`, err)
    }
  }

  return NextResponse.json({
    success: true,
    message: `AMC notification cron complete. Sent ${sent} notifications.`,
    stats: { amcsChecked: amcs.length, notificationsSent: sent },
  })
}

export async function POST(request: NextRequest) {
  return GET(request)
}
