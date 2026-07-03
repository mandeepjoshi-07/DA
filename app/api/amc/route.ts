import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"
import { emailService } from "@/lib/services/email.service"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { logAmcHistory } from "@/lib/services/amc-history.service"
import { getCompanyDateFormat, formatDateServer } from "@/lib/utils/server-date-format"

const amcSchema = z.object({
  clientId: z.string().optional().nullable(),
  projectId: z.string().optional().nullable(),
  contractNo: z.string().optional().default(""),
  description: z.string().optional().nullable(),
  amount: z.number().optional().nullable(),
  currency: z.string().optional().nullable(),
  amcType: z.enum(["Comprehensive", "Non-Comprehensive"]).optional().nullable(),
  status: z.enum(["active", "inactive", "expired"]).optional().nullable(),
  startDate: z.string().min(1, "Start date is required"),
  endDate: z.string().min(1, "End date is required"),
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
  q1StartDate: z.string().optional().nullable(),
  q1EndDate: z.string().optional().nullable(),
  q1ServicingDate: z.string().optional().nullable(),
  q1Billing: z.string().optional().nullable(),
  q1BillingNotes: z.string().optional().nullable(),
  q1AssignedTo: z.string().optional().nullable(),
  q2StartDate: z.string().optional().nullable(),
  q2EndDate: z.string().optional().nullable(),
  q2ServicingDate: z.string().optional().nullable(),
  q2Billing: z.string().optional().nullable(),
  q2BillingNotes: z.string().optional().nullable(),
  q2AssignedTo: z.string().optional().nullable(),
  q3StartDate: z.string().optional().nullable(),
  q3EndDate: z.string().optional().nullable(),
  q3ServicingDate: z.string().optional().nullable(),
  q3Billing: z.string().optional().nullable(),
  q3BillingNotes: z.string().optional().nullable(),
  q3AssignedTo: z.string().optional().nullable(),
  q4StartDate: z.string().optional().nullable(),
  q4EndDate: z.string().optional().nullable(),
  q4ServicingDate: z.string().optional().nullable(),
  q4Billing: z.string().optional().nullable(),
  q4BillingNotes: z.string().optional().nullable(),
  q4AssignedTo: z.string().optional().nullable(),
})

function parseDate(val: string | null | undefined): Date | null {
  if (!val) return null
  const d = new Date(val)
  return isNaN(d.getTime()) ? null : d
}

async function enrichWithUsers(amcs: any[], companyId: string) {
  const userIds = new Set<string>()
  for (const amc of amcs) {
    for (const q of ["q1", "q2", "q3", "q4"]) {
      const uid = amc[`${q}AssignedTo`]
      if (uid) userIds.add(uid)
    }
  }
  if (userIds.size === 0) return amcs

  const users = await prisma.user.findMany({
    where: { id: { in: Array.from(userIds) }, companyId },
    select: { id: true, firstName: true, lastName: true, email: true, phone: true },
  })
  const userMap = Object.fromEntries(users.map(u => [u.id, u]))

  return amcs.map(amc => ({
    ...amc,
    q1AssignedUser: amc.q1AssignedTo ? userMap[amc.q1AssignedTo] ?? null : null,
    q2AssignedUser: amc.q2AssignedTo ? userMap[amc.q2AssignedTo] ?? null : null,
    q3AssignedUser: amc.q3AssignedTo ? userMap[amc.q3AssignedTo] ?? null : null,
    q4AssignedUser: amc.q4AssignedTo ? userMap[amc.q4AssignedTo] ?? null : null,
  }))
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const search = searchParams.get("search") || undefined
    const clientId = searchParams.get("clientId") || undefined
    const activeOnly = searchParams.get("activeOnly") === "true"
    const statusFilter = searchParams.get("status") || undefined
    const typeFilter = searchParams.get("amcType") || undefined
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10))
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "10", 10)))
    const skip = (page - 1) * limit

    const where: any = { companyId: user.companyId }
    if (clientId) where.clientId = clientId
    if (activeOnly) {
      const now = new Date()
      where.startDate = { lte: now }
      where.endDate = { gte: now }
    }
    if (typeFilter) where.amcType = typeFilter
    if (statusFilter) {
      const now = new Date()
      if (statusFilter === "active") {
        // active = contract period includes today (startDate <= now <= endDate)
        where.startDate = { lte: now }
        where.endDate = { gte: now }
      } else if (statusFilter === "expired") {
        // expired = endDate is in the past
        where.endDate = { lt: now }
      } else if (statusFilter === "inactive") {
        // inactive = contract hasn't started yet
        where.startDate = { gt: now }
      }
    }
    if (search) {
      where.OR = [
        { contractNo: { contains: search } },
        { client: { name: { contains: search } } },
        { description: { contains: search } },
        { contactPerson: { contains: search } },
      ]
    }

    const [total, amcs] = await Promise.all([
      prisma.amc.count({ where }),
      prisma.amc.findMany({
        where,
        include: {
          client: { select: { id: true, name: true, phone: true, email: true, address: true } },
          project: { select: { id: true, name: true } },
          machines: { select: { id: true, inventoryItemId: true, serialNumber: true, notes: true, inventoryItem: { select: { name: true, brand: true, model: true, capacity: true, unit: true } } } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
    ])

    const enriched = await enrichWithUsers(amcs as any[], user.companyId)

    return NextResponse.json({
      success: true,
      data: enriched,
      pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
    })
  } catch (error) {
    console.error("Error fetching AMCs:", error)
    return NextResponse.json({ success: false, error: "Failed to fetch AMCs" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const v = amcSchema.parse(body)

    // Auto-generate contract number if not provided
    let contractNo = v.contractNo?.trim()
    if (!contractNo) {
      const count = await prisma.amc.count({ where: { companyId: user.companyId } })
      const now = new Date()
      const yy = String(now.getFullYear()).slice(-2)
      const mm = String(now.getMonth() + 1).padStart(2, "0")
      contractNo = `AMC-${yy}${mm}-${String(count + 1).padStart(4, "0")}`
    }

    // Auto-create client if no customer selected but contact details are provided
    let resolvedClientId = v.clientId || null
    if (!resolvedClientId && v.contactPerson?.trim()) {
      const newClient = await prisma.client.create({
        data: {
          companyId: user.companyId,
          createdByUserId: user.id,
          name: v.contactPerson.trim(),
          phone: v.contactPhone || null,
          email: v.contactEmail || null,
          companyName: v.clientCompanyName || null,
          address: v.siteAddress || null,
        },
      })
      resolvedClientId = newClient.id
    }

    const amc = await prisma.amc.create({
      data: {
        companyId: user.companyId,
        clientId: resolvedClientId,
        projectId: v.projectId || null,
        contractNo,
        description: v.description || null,
        amount: v.amount != null ? v.amount : null,
        currency: v.currency || null,
        amcType: v.amcType || "Non-Comprehensive",
        status: v.status || null,
        startDate: new Date(v.startDate),
        endDate: new Date(v.endDate),
        contactPerson: v.contactPerson || null,
        contactPhone: v.contactPhone || null,
        contactEmail: v.contactEmail || null,
        clientCompanyName: v.clientCompanyName || null,
        siteAddress: v.siteAddress || null,
        latitude: v.latitude ?? null,
        longitude: v.longitude ?? null,
        machines: v.machines?.length ? {
          create: v.machines.map(m => ({
            inventoryItemId: m.inventoryItemId,
            serialNumber: m.serialNumber || null,
            notes: m.notes || null,
          }))
        } : undefined,
        q1StartDate: parseDate(v.q1StartDate), q1EndDate: parseDate(v.q1EndDate),
        q1ServicingDate: parseDate(v.q1ServicingDate), q1Billing: v.q1Billing || null,
        q1BillingNotes: v.q1BillingNotes || null, q1AssignedTo: v.q1AssignedTo || null,
        q2StartDate: parseDate(v.q2StartDate), q2EndDate: parseDate(v.q2EndDate),
        q2ServicingDate: parseDate(v.q2ServicingDate), q2Billing: v.q2Billing || null,
        q2BillingNotes: v.q2BillingNotes || null, q2AssignedTo: v.q2AssignedTo || null,
        q3StartDate: parseDate(v.q3StartDate), q3EndDate: parseDate(v.q3EndDate),
        q3ServicingDate: parseDate(v.q3ServicingDate), q3Billing: v.q3Billing || null,
        q3BillingNotes: v.q3BillingNotes || null, q3AssignedTo: v.q3AssignedTo || null,
        q4StartDate: parseDate(v.q4StartDate), q4EndDate: parseDate(v.q4EndDate),
        q4ServicingDate: parseDate(v.q4ServicingDate), q4Billing: v.q4Billing || null,
        q4BillingNotes: v.q4BillingNotes || null, q4AssignedTo: v.q4AssignedTo || null,
      },
      include: {
        client: { select: { id: true, name: true, phone: true, email: true, address: true } },
      },
    })

    // ── Notifications on AMC create ────────────────────────────────────────
    try {
      const company = await prisma.company.findUnique({ where: { id: user.companyId }, select: { name: true } })
      const companyName = company?.name || "Your service provider"
      const companyDateFormat = await getCompanyDateFormat(user.companyId)
      const clientName = (amc as any).client?.name || amc.contactPerson || "Customer"
      const clientEmail = (amc as any).client?.email || amc.contactEmail
      const startStr = formatDateServer(amc.startDate, companyDateFormat)
      const endStr = formatDateServer(amc.endDate, companyDateFormat)

      // Email to client
      if (clientEmail && emailService) {
        await emailService.sendEmail({
          to: clientEmail,
          subject: `AMC Contract Registered — ${amc.contractNo}`,
          html: `
            <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
              <h2 style="color:#0d9488">AMC Contract Registered</h2>
              <p>Dear <b>${clientName}</b>,</p>
              <p>Your Annual Maintenance Contract has been registered. Here are the details:</p>
              <table style="width:100%;border-collapse:collapse;margin:16px 0">
                <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold;width:40%">Contract No.</td><td style="padding:8px">${amc.contractNo}</td></tr>
                <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Type</td><td style="padding:8px">${amc.amcType || "AMC"}</td></tr>
                <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Valid From</td><td style="padding:8px">${startStr}</td></tr>
                <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Valid Until</td><td style="padding:8px">${endStr}</td></tr>
                ${amc.amount ? `<tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Amount</td><td style="padding:8px">₹${Number(amc.amount).toLocaleString("en-IN")}</td></tr>` : ""}
                ${(amc as any).siteAddress ? `<tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Site Address</td><td style="padding:8px">${(amc as any).siteAddress}</td></tr>` : ""}
              </table>
              <p style="color:#6b7280;font-size:14px">Our team will contact you to schedule the quarterly servicing visits. Thank you for choosing <b>${companyName}</b>.</p>
            </div>
          `,
        })
      }

      // In-app notification to admins
      const admins = await prisma.user.findMany({
        where: { companyId: user.companyId, role: { in: ["owner", "admin", "manager"] }, isActive: true },
        select: { id: true },
      })
      for (const admin of admins) {
        if (admin.id === user.id) continue
        await NotificationHelper.notifyUser(
          user.companyId,
          admin.id,
          `New AMC Registered — ${clientName}`,
          `AMC contract ${amc.contractNo} for ${clientName} has been created. Valid: ${startStr} – ${endStr}.`,
          "success",
          "/amc/register",
          { amcId: amc.id, contractNo: amc.contractNo }
        )
      }

      // Per-quarter notification to assigned workers (same pattern as assign route)
      for (const q of ["q1", "q2", "q3", "q4"] as const) {
        const val = (amc as any)[`${q}AssignedTo`] as string | null
        if (!val) continue
        const svcDate = (amc as any)[`${q}ServicingDate`] as Date | null
        const dateStr = svcDate ? formatDateServer(svcDate, companyDateFormat) : "date not set"
        const qLabel = q.toUpperCase()
        const workerIds = val.split(",").map((s: string) => s.trim()).filter(Boolean)
        for (const workerId of workerIds) {
          await NotificationHelper.notifyUser(
            user.companyId,
            workerId,
            `AMC Servicing Assigned — ${qLabel}`,
            `You have been assigned the ${qLabel} servicing for "${clientName}" (${amc.contractNo}). Servicing date: ${dateStr}.`,
            "info",
            "/amc",
            { amcId: amc.id, quarter: q, contractNo: amc.contractNo }
          ).catch(() => {})
        }
      }
    } catch (err) {
      console.error("Error sending AMC create notifications:", err)
    }

    // Log history: created
    const clientLabel = (amc as any).client?.name || amc.contactPerson || amc.contractNo
    await logAmcHistory({
      amcId: amc.id,
      companyId: user.companyId,
      event: "created",
      toStatus: amc.status ?? undefined,
      performedById: user.id,
      performedByName: `${user.firstName} ${user.lastName}`.trim(),
      metadata: {
        contractNo: amc.contractNo,
        clientName: clientLabel,
        amcType: amc.amcType,
        startDate: amc.startDate,
        endDate: amc.endDate,
      },
    })

    return NextResponse.json({ success: true, data: amc })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: "Validation error", details: error.issues }, { status: 400 })
    }
    console.error("Error creating AMC:", error)
    return NextResponse.json({ success: false, error: "Failed to create AMC" }, { status: 500 })
  }
}
