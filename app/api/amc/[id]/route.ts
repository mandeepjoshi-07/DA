import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { z } from "zod"
import { logAmcHistory } from "@/lib/services/amc-history.service"
import { emailService } from "@/lib/services/email.service"
import { getCompanyDateFormat, formatDateServer } from "@/lib/utils/server-date-format"

const updateAmcSchema = z.object({
  clientId: z.string().optional().nullable(),
  projectId: z.string().optional().nullable(),
  contractNo: z.string().min(1).optional(),
  description: z.string().optional().nullable(),
  amount: z.number().optional().nullable(),
  currency: z.string().optional().nullable(),
  amcType: z.enum(["Comprehensive", "Non-Comprehensive"]).optional().nullable(),
  status: z.enum(["active", "inactive", "expired"]).optional().nullable(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  contactPerson: z.string().optional().nullable(),
  contactPhone: z.string().optional().nullable(),
  contactEmail: z.string().optional().nullable(),
  clientCompanyName: z.string().optional().nullable(),
  siteAddress: z.string().optional().nullable(),
  latitude: z.number().optional().nullable(),
  longitude: z.number().optional().nullable(),
  machines: z.array(z.object({
    inventoryItemId: z.string(),
    serialNumber: z.string().optional().nullable(),
    notes: z.string().optional().nullable(),
  })).optional(),
  q1StartDate: z.string().optional().nullable(), q1EndDate: z.string().optional().nullable(),
  q1ServicingDate: z.string().optional().nullable(), q1Billing: z.string().optional().nullable(),
  q1BillingNotes: z.string().optional().nullable(), q1AssignedTo: z.string().optional().nullable(),
  q2StartDate: z.string().optional().nullable(), q2EndDate: z.string().optional().nullable(),
  q2ServicingDate: z.string().optional().nullable(), q2Billing: z.string().optional().nullable(),
  q2BillingNotes: z.string().optional().nullable(), q2AssignedTo: z.string().optional().nullable(),
  q3StartDate: z.string().optional().nullable(), q3EndDate: z.string().optional().nullable(),
  q3ServicingDate: z.string().optional().nullable(), q3Billing: z.string().optional().nullable(),
  q3BillingNotes: z.string().optional().nullable(), q3AssignedTo: z.string().optional().nullable(),
  q4StartDate: z.string().optional().nullable(), q4EndDate: z.string().optional().nullable(),
  q4ServicingDate: z.string().optional().nullable(), q4Billing: z.string().optional().nullable(),
  q4BillingNotes: z.string().optional().nullable(), q4AssignedTo: z.string().optional().nullable(),
  q1Status: z.string().optional().nullable(),
  q2Status: z.string().optional().nullable(),
  q3Status: z.string().optional().nullable(),
  q4Status: z.string().optional().nullable(),
})

function parseDate(val: string | null | undefined): Date | null {
  if (!val) return null
  const d = new Date(val)
  return isNaN(d.getTime()) ? null : d
}

async function enrichWithUsers(amc: any, companyId: string) {
  const userIds = new Set<string>()
  for (const q of ["q1", "q2", "q3", "q4"]) {
    const uid = amc[`${q}AssignedTo`]
    if (uid) userIds.add(uid)
  }
  if (userIds.size === 0) return amc

  const users = await prisma.user.findMany({
    where: { id: { in: Array.from(userIds) }, companyId },
    select: { id: true, firstName: true, lastName: true, email: true },
  })
  const userMap = Object.fromEntries(users.map(u => [u.id, u]))

  return {
    ...amc,
    q1AssignedUser: amc.q1AssignedTo ? userMap[amc.q1AssignedTo] ?? null : null,
    q2AssignedUser: amc.q2AssignedTo ? userMap[amc.q2AssignedTo] ?? null : null,
    q3AssignedUser: amc.q3AssignedTo ? userMap[amc.q3AssignedTo] ?? null : null,
    q4AssignedUser: amc.q4AssignedTo ? userMap[amc.q4AssignedTo] ?? null : null,
  }
}

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params

    const amc = await prisma.amc.findFirst({
      where: { id, companyId: user.companyId },
      include: {
        client: { select: { id: true, name: true, phone: true, email: true } },
        project: { select: { id: true, name: true } },
        machines: { select: { id: true, inventoryItemId: true, serialNumber: true, notes: true, inventoryItem: { select: { name: true, brand: true, model: true, capacity: true, unit: true } } } },
      },
    })

    if (!amc) {
      return NextResponse.json({ success: false, error: "AMC not found" }, { status: 404 })
    }

    const enriched = await enrichWithUsers(amc, user.companyId)
    return NextResponse.json({ success: true, data: enriched })
  } catch (error) {
    console.error("Error fetching AMC:", error)
    return NextResponse.json({ success: false, error: "Failed to fetch AMC" }, { status: 500 })
  }
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params

    const existing = await prisma.amc.findFirst({ where: { id, companyId: user.companyId } })
    if (!existing) {
      return NextResponse.json({ success: false, error: "AMC not found" }, { status: 404 })
    }

    const body = await request.json()
    const v = updateAmcSchema.parse(body)

    // Determine which quarters are already done — lock their fields
    const doneQuarters = new Set<string>()
    for (const q of ["q1", "q2", "q3", "q4"]) {
      if ((existing as any)[`${q}Status`] === "done") doneQuarters.add(q)
    }

    // Track assignment changes and servicing date changes for notifications
    const assignmentChanges: { quarter: string; newUserId: string; servicingDate: Date | null }[] = []
    const servicingDateChanges: { quarter: string; newDate: Date; assignedTo: string | null }[] = []

    const updateData: any = {}
    if (v.clientId !== undefined) updateData.clientId = v.clientId
    if (v.projectId !== undefined) updateData.projectId = v.projectId
    if (v.contractNo !== undefined) updateData.contractNo = v.contractNo
    if (v.description !== undefined) updateData.description = v.description
    if (v.amount !== undefined) updateData.amount = v.amount
    if (v.currency !== undefined) updateData.currency = v.currency
    if (v.amcType !== undefined) updateData.amcType = v.amcType
    if (v.status !== undefined) updateData.status = v.status
    if (v.startDate) updateData.startDate = new Date(v.startDate)
    if (v.endDate) updateData.endDate = new Date(v.endDate)
    if (v.contactPerson !== undefined) updateData.contactPerson = v.contactPerson
    if (v.contactPhone !== undefined) updateData.contactPhone = v.contactPhone
    if (v.contactEmail !== undefined) updateData.contactEmail = v.contactEmail
    if (v.clientCompanyName !== undefined) updateData.clientCompanyName = v.clientCompanyName
    if (v.siteAddress !== undefined) updateData.siteAddress = v.siteAddress
    if (v.latitude !== undefined) updateData.latitude = v.latitude
    if (v.longitude !== undefined) updateData.longitude = v.longitude
    if (v.machines !== undefined) {
      updateData.machines = {
        deleteMany: {},
        create: v.machines.map(m => ({
          inventoryItemId: m.inventoryItemId,
          serialNumber: m.serialNumber || null,
          notes: m.notes || null,
        })),
      }
    }

    const dateFields = [
      "q1StartDate", "q1EndDate", "q1ServicingDate",
      "q2StartDate", "q2EndDate", "q2ServicingDate",
      "q3StartDate", "q3EndDate", "q3ServicingDate",
      "q4StartDate", "q4EndDate", "q4ServicingDate",
    ] as const
    for (const f of dateFields) {
      const quarter = f.slice(0, 2)
      if (doneQuarters.has(quarter)) continue
      if (v[f] !== undefined) updateData[f] = parseDate(v[f])
    }

    const textFields = [
      "q1Billing", "q1BillingNotes",
      "q2Billing", "q2BillingNotes",
      "q3Billing", "q3BillingNotes",
      "q4Billing", "q4BillingNotes",
    ] as const
    for (const f of textFields) {
      const quarter = f.slice(0, 2)
      if (doneQuarters.has(quarter)) continue
      if (v[f] !== undefined) updateData[f] = v[f]
    }

    // Handle assignment fields + detect changes
    for (const q of ["q1", "q2", "q3", "q4"]) {
      if (doneQuarters.has(q)) continue
      const assignField = `${q}AssignedTo` as keyof typeof v
      if (v[assignField] !== undefined) {
        const prevUserId = (existing as any)[assignField]
        const newUserId = v[assignField]
        updateData[assignField] = newUserId

        // Queue notification for each newly assigned user (supports comma-separated multiple)
        if (newUserId && newUserId !== prevUserId) {
          const svcDateField = `${q}ServicingDate`
          const svcDate = v[svcDateField] ? parseDate(v[svcDateField] as string) : (existing as any)[svcDateField]
          const prevIds = prevUserId ? prevUserId.split(",").map((s: string) => s.trim()) : []
          const newIds = newUserId.split(",").map((s: string) => s.trim()).filter(Boolean)
          for (const uid of newIds) {
            if (!prevIds.includes(uid)) {
              assignmentChanges.push({ quarter: q, newUserId: uid, servicingDate: svcDate })
            }
          }
        }
      }

      // Detect servicing date changes
      const svcField = `${q}ServicingDate` as keyof typeof v
      if (v[svcField] !== undefined) {
        const prevDate = (existing as any)[svcField]
        const newDate = parseDate(v[svcField] as string)
        const prevStr = prevDate ? new Date(prevDate).toISOString().split('T')[0] : null
        const newStr = newDate ? newDate.toISOString().split('T')[0] : null
        if (newStr && newStr !== prevStr) {
          const assignedTo = v[`${q}AssignedTo` as keyof typeof v] as string | null
            ?? (existing as any)[`${q}AssignedTo`] ?? null
          servicingDateChanges.push({ quarter: q, newDate, assignedTo })
        }
      }

      // Status (non-done to non-done transitions only)
      const statusField = `${q}Status` as keyof typeof v
      if (v[statusField] !== undefined) updateData[statusField] = v[statusField]
    }

    const amc = await prisma.amc.update({
      where: { id },
      data: updateData,
      include: {
        client: { select: { id: true, name: true, phone: true, email: true } },
        project: { select: { id: true, name: true } },
        machines: { select: { id: true, inventoryItemId: true, serialNumber: true, notes: true, inventoryItem: { select: { name: true, brand: true, model: true, capacity: true, unit: true } } } },
      },
    })

    // Send assignment notifications
    try {
      const clientName = (amc as any).client?.name || amc.contractNo

      // Fetch assigned users for email
      const assignedUserIds = assignmentChanges.map(c => c.newUserId)
      const assignedUsers = assignedUserIds.length
        ? await prisma.user.findMany({ where: { id: { in: assignedUserIds } }, select: { id: true, firstName: true, lastName: true, email: true } })
        : []
      const assignedUserMap = Object.fromEntries(assignedUsers.map(u => [u.id, u]))

      const company = await prisma.company.findUnique({ where: { id: user.companyId! }, select: { name: true } })
      const companyName = company?.name || "Your service provider"
      const companyDateFormat = await getCompanyDateFormat(user.companyId!)

      for (const change of assignmentChanges) {
        const dateStr = change.servicingDate
          ? formatDateServer(change.servicingDate, companyDateFormat)
          : "date not set"
        const qLabel = change.quarter.toUpperCase()

        // In-app notification
        await NotificationHelper.notifyUser(
          user.companyId!,
          change.newUserId,
          `AMC Servicing Assigned — ${qLabel}`,
          `You have been assigned the ${qLabel} servicing for "${clientName}" (${amc.contractNo}). Servicing date: ${dateStr}.`,
          "info",
          "/amc/register",
          { amcId: amc.id, quarter: change.quarter, contractNo: amc.contractNo }
        )

        // Email to assigned associate
        const assignedUser = assignedUserMap[change.newUserId]
        if (assignedUser?.email && emailService) {
          const associateName = `${assignedUser.firstName} ${assignedUser.lastName}`.trim()
          await emailService.sendEmail({
            to: assignedUser.email,
            subject: `AMC Servicing Assigned — ${qLabel} (${amc.contractNo})`,
            html: `
              <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
                <h2 style="color:#0d9488">AMC Servicing Assignment</h2>
                <p>Dear <b>${associateName}</b>,</p>
                <p>You have been assigned the <b>${qLabel} quarterly servicing</b>. Here are the details:</p>
                <table style="width:100%;border-collapse:collapse;margin:16px 0">
                  <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold;width:40%">Contract No.</td><td style="padding:8px">${amc.contractNo}</td></tr>
                  <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Client</td><td style="padding:8px">${clientName}</td></tr>
                  <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Quarter</td><td style="padding:8px">${qLabel}</td></tr>
                  <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Servicing Date</td><td style="padding:8px">${dateStr}</td></tr>
                  ${amc.contactPhone ? `<tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Contact Phone</td><td style="padding:8px">${amc.contactPhone}</td></tr>` : ""}
                  ${(amc as any).siteAddress ? `<tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Site Address</td><td style="padding:8px">${(amc as any).siteAddress}</td></tr>` : ""}
                </table>
                <p style="color:#6b7280;font-size:14px">Please be ready on the scheduled date. — <b>${companyName}</b></p>
              </div>
            `,
          })
        }
      }

      // Send servicing date change notifications to admins + assigned worker
      if (servicingDateChanges.length > 0) {
        const admins = await (prisma as any).user.findMany({
          where: { companyId: user.companyId, role: { in: ["owner", "admin", "manager"] }, isActive: true },
          select: { id: true },
        })
        const adminIds: string[] = admins.map((a: any) => a.id)

        for (const change of servicingDateChanges) {
          const dateStr = formatDateServer(change.newDate, companyDateFormat)
          const qLabel = change.quarter.toUpperCase()
          const title = `AMC Servicing Date Set — ${qLabel}`
          const message = `${clientName} (${amc.contractNo}) — ${qLabel} servicing date has been set to ${dateStr}.`

          for (const adminId of adminIds) {
            await NotificationHelper.notifyUser(
              user.companyId!,
              adminId,
              title,
              message,
              "info",
              "/amc/register",
              { amcId: amc.id, quarter: change.quarter, contractNo: amc.contractNo }
            )
          }

          // Also notify the assigned worker if not already an admin
          if (change.assignedTo && !adminIds.includes(change.assignedTo)) {
            await NotificationHelper.notifyUser(
              user.companyId!,
              change.assignedTo,
              title,
              `Your ${qLabel} servicing for "${clientName}" (${amc.contractNo}) has been scheduled for ${dateStr}.`,
              "info",
              "/amc/register",
              { amcId: amc.id, quarter: change.quarter, contractNo: amc.contractNo }
            )
          }
        }
      }
    } catch (err) {
      console.error("Error sending AMC notifications:", err)
    }

    // ── Log history ────────────────────────────────────────────────────────
    const performedByName = `${user.firstName} ${user.lastName}`.trim()
    const clientLabel = (amc as any).client?.name || amc.contactPerson || amc.contractNo

    // Status change
    if (v.status !== undefined && v.status !== existing.status) {
      await logAmcHistory({
        amcId: id, companyId: user.companyId, event: "status_changed",
        fromStatus: existing.status ?? undefined, toStatus: v.status ?? undefined,
        performedById: user.id, performedByName,
        metadata: { contractNo: amc.contractNo, clientName: clientLabel },
      })
    }

    // Assignment changes per quarter
    for (const q of ["q1", "q2", "q3", "q4"]) {
      const field = `${q}AssignedTo` as keyof typeof v
      if (v[field] !== undefined && v[field] !== (existing as any)[field]) {
        await logAmcHistory({
          amcId: id, companyId: user.companyId, event: "assigned", quarter: q,
          performedById: user.id, performedByName,
          metadata: {
            contractNo: amc.contractNo, clientName: clientLabel,
            oldAssigneeId: (existing as any)[field] ?? null,
            newAssigneeId: v[field] ?? null,
          },
        })
      }
    }

    // General update (if no specific event above, still log updated)
    const specificEvents = ["status", "q1AssignedTo", "q2AssignedTo", "q3AssignedTo", "q4AssignedTo"]
    const hasSpecific = specificEvents.some(f => v[f as keyof typeof v] !== undefined && v[f as keyof typeof v] !== (existing as any)[f])
    if (!hasSpecific) {
      await logAmcHistory({
        amcId: id, companyId: user.companyId, event: "updated",
        performedById: user.id, performedByName,
        metadata: { contractNo: amc.contractNo, clientName: clientLabel },
        note: "AMC details updated",
      })
    }

    const enriched = await enrichWithUsers(amc, user.companyId)
    return NextResponse.json({ success: true, data: enriched })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: "Validation error", details: error.issues }, { status: 400 })
    }
    console.error("Error updating AMC:", error)
    return NextResponse.json({ success: false, error: "Failed to update AMC" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params

    const existing = await prisma.amc.findFirst({ where: { id, companyId: user.companyId } })
    if (!existing) {
      return NextResponse.json({ success: false, error: "AMC not found" }, { status: 404 })
    }

    // Log BEFORE delete — amcId will become null via SetNull cascade, preserving the log
    await logAmcHistory({
      amcId: id, companyId: user.companyId, event: "deleted",
      performedById: user.id,
      performedByName: `${user.firstName} ${user.lastName}`.trim(),
      metadata: {
        contractNo: existing.contractNo,
        clientName: existing.contactPerson || existing.contractNo,
        status: existing.status,
      },
      note: `AMC ${existing.contractNo} deleted`,
    })

    await prisma.amc.delete({ where: { id } })
    return NextResponse.json({ success: true, message: "AMC deleted successfully" })
  } catch (error) {
    console.error("Error deleting AMC:", error)
    return NextResponse.json({ success: false, error: "Failed to delete AMC" }, { status: 500 })
  }
}
