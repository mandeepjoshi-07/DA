import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { computeMachineStatus } from "@/lib/maintenance-flow/machine-status"
import { emailService } from "@/lib/services/email.service"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { getCompanyDateFormat, formatDateServer } from "@/lib/utils/server-date-format"

// Computed status labels that require post-filtering (not stored in DB)
const COMPUTED_STATUSES = new Set(["expired", "free-active", "free-upcoming", "paid-required", "paid-active"])

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const search = searchParams.get("search") || ""
    const status = searchParams.get("status") || ""
    const page = Math.max(1, parseInt(searchParams.get("page") || "1"))
    const limit = Math.min(100, parseInt(searchParams.get("limit") || "50"))
    const skip = (page - 1) * limit

    const where: any = { companyId: user.companyId }

    // Only use DB status filter for simple states; computed states handled below
    if (status && !COMPUTED_STATUSES.has(status)) {
      where.status = status
    } else if (!status) {
      // no filter
    }
    // For computed statuses, fetch all active and filter in Node

    if (search) {
      where.OR = [
        { machineNo: { contains: search } },
        { machineName: { contains: search } },
        { clientName: { contains: search } },
      ]
    }

    // For computed status filters, fetch all active contracts then filter
    if (status && COMPUTED_STATUSES.has(status)) {
      // Computed statuses apply to active records (including any previously mis-labeled as paid-active in DB)
      where.status = { in: ["active", "paid-active"] }

      const all = await prisma.machineContract.findMany({
        where,
        orderBy: { createdAt: "desc" },
        include: {
          _count: { select: { serviceEntries: true, breakdowns: true } },
          createdBy: { select: { id: true, firstName: true, lastName: true } },
        },
      })

      const filtered = all.filter((c) => {
        const result = computeMachineStatus({
          installationDate: new Date(c.installationDate),
          warrantyEndDate: c.warrantyEndDate ? new Date(c.warrantyEndDate) : null,
          freeMonths: c.freeMonths,
          freeServiceCount: c.freeServiceCount,
          alertDays: c.alertDays,
          paidConfig: c.paidConfig as any,
          status: c.status,
          serviceEntriesCount: c._count.serviceEntries,
        })
        return result.label === status
      })

      const paginated = filtered.slice(skip, skip + limit)
      return NextResponse.json({ success: true, data: paginated, total: filtered.length, page, limit })
    }

    const [contracts, total] = await Promise.all([
      prisma.machineContract.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: {
          _count: { select: { serviceEntries: true, breakdowns: true } },
          createdBy: { select: { id: true, firstName: true, lastName: true } },
        },
      }),
      prisma.machineContract.count({ where }),
    ])

    return NextResponse.json({ success: true, data: contracts, total, page, limit })
  } catch (error: any) {
    console.error("MF contracts GET error:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const body = await request.json()
    const {
      machineNo, machineName, machineType, clientId, clientName, clientPhone, clientEmail,
      serialNumber, stockOutDate, source, projectName,
      location, latitude, longitude, installationDate, warrantyEndDate, freeMonths, freeServiceCount,
      alertDays, notes, paidConfig,
    } = body

    if (!machineNo || !machineName || !clientName || !installationDate)
      return NextResponse.json({ success: false, error: "machineNo, machineName, clientName, installationDate are required" }, { status: 400 })

    const contract = await prisma.machineContract.create({
      data: {
        companyId: user.companyId,
        machineNo,
        machineName,
        machineType: machineType || null,
        clientId: clientId || null,
        clientName,
        clientPhone: clientPhone || null,
        clientEmail: clientEmail || null,
        serialNumber: serialNumber || null,
        stockOutDate: stockOutDate ? new Date(stockOutDate) : null,
        source: source || "Individual Client",
        projectName: projectName || null,
        location: location || null,
        latitude: latitude != null ? Number(latitude) : null,
        longitude: longitude != null ? Number(longitude) : null,
        installationDate: new Date(installationDate),
        warrantyEndDate: warrantyEndDate ? new Date(warrantyEndDate) : null,
        freeMonths: freeMonths ?? 12,
        freeServiceCount: freeServiceCount ?? 4,
        alertDays: alertDays ?? 7,
        notes: notes || null,
        paidConfig: paidConfig || null,
        createdById: user.id,
      },
    })

    // ── Notifications ────────────────────────────────────────────────────────
    try {
      const pc = paidConfig as any
      const company = await prisma.company.findUnique({ where: { id: user.companyId }, select: { name: true } })
      const companyName = company?.name || "Your service provider"
      const companyDateFormat = await getCompanyDateFormat(user.companyId)
      const installStr = formatDateServer(installationDate, companyDateFormat)
      const endStr = warrantyEndDate ? formatDateServer(warrantyEndDate, companyDateFormat) : null
      const serviceTypeLabel = pc?.serviceType === "paid" ? "Paid" : "Free"

      if (clientEmail && emailService) {
        await emailService.sendEmail({
          to: clientEmail,
          subject: `Service Record Created — ${machineNo}`,
          html: `
            <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
              <h2 style="color:#3b82f6">Service Record Created</h2>
              <p>Dear <b>${clientName}</b>,</p>
              <p>A new service record has been created for you. Here are the details:</p>
              <table style="width:100%;border-collapse:collapse;margin:16px 0">
                <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold;width:40%">Service No.</td><td style="padding:8px">${machineNo}</td></tr>
                <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Service Type</td><td style="padding:8px;text-transform:capitalize">${serviceTypeLabel}</td></tr>
                <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Installation Date</td><td style="padding:8px">${installStr}</td></tr>
                ${endStr ? `<tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Service Period Until</td><td style="padding:8px">${endStr}</td></tr>` : ""}
                ${pc?.cost ? `<tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Amount</td><td style="padding:8px">₹${Number(pc.cost).toLocaleString("en-IN")}</td></tr>` : ""}
              </table>
              <p style="color:#6b7280;font-size:14px">Our team will be in touch to schedule your service visits. Thank you for choosing <b>${companyName}</b>.</p>
            </div>
          `,
        })
      }

      const admins = await prisma.user.findMany({
        where: { companyId: user.companyId, role: { in: ["owner", "admin", "manager"] }, isActive: true },
        select: { id: true },
      })
      for (const admin of admins) {
        await NotificationHelper.notifyUser(
          user.companyId, admin.id,
          `New Service Created — ${clientName}`,
          `Service ${machineNo} for ${clientName} has been created (${serviceTypeLabel}).`,
          "success", "/maintenance-flow/register",
          { contractId: contract.id }
        )
      }

      const scheduledVisits: any[] = Array.isArray(pc?.scheduledVisits) ? pc.scheduledVisits : []

      // Create machine_assignments — one row per technician per visit
      const assignedVisits = scheduledVisits.filter((v: any) => v.assignedTo && v.date)
      if (assignedVisits.length > 0) {
        const assignmentRows: any[] = []
        for (const v of assignedVisits) {
          const techIds = String(v.assignedTo).split(",").map((s: string) => s.trim()).filter(Boolean)
          for (const techId of techIds) {
            assignmentRows.push({
              companyId: user.companyId!,
              machineContractId: contract.id,
              technicianId: techId,
              assignedById: user.id,
              scheduledDate: new Date(v.date),
              dueDate: new Date(v.date),
              status: "pending",
              purpose: "scheduled_visit",
            })
          }
        }
        if (assignmentRows.length > 0) {
          await prisma.machineAssignment.createMany({ data: assignmentRows })
        }
      }

      // Per-visit, per-worker notification
      for (const v of assignedVisits) {
        const techIds = String(v.assignedTo).split(",").map((s: string) => s.trim()).filter(Boolean)
        const visitLabel = v.visitNo || v.label || "Visit"
        const dateStr = v.date ? new Date(v.date).toLocaleDateString("en-IN") : "date not set"
        for (const workerId of techIds) {
          await NotificationHelper.notifyUser(
            user.companyId, workerId,
            `Service Visit Assigned — ${visitLabel}`,
            `You have been assigned to ${visitLabel} for "${clientName}" (${machineNo}). Scheduled date: ${dateStr}.`,
            "info", "/maintenance-flow/register",
            { contractId: contract.id, visitNo: v.visitNo }
          ).catch(() => {})
        }
      }
    } catch (err) {
      console.error("Error sending service create notifications:", err)
    }

    return NextResponse.json({ success: true, data: contract }, { status: 201 })
  } catch (error: any) {
    console.error("MF contracts POST error:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
