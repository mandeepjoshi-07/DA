import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { emailService } from "@/lib/services/email.service"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { logMaintenanceHistory } from "@/lib/services/maintenance-history.service"
import { getCompanyDateFormat, formatDateServer } from "@/lib/utils/server-date-format"

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const contract = await prisma.machineContract.findFirst({
      where: { id, companyId: user.companyId },
      include: {
        serviceEntries: {
          orderBy: { serviceDate: "desc" },
          include: { technician: { select: { id: true, firstName: true, lastName: true } } },
        },
        assignments: {
          orderBy: { scheduledDate: "desc" },
          include: {
            technician: { select: { id: true, firstName: true, lastName: true } },
            assignedBy: { select: { id: true, firstName: true, lastName: true } },
          },
        },
        breakdowns: { orderBy: { reportedAt: "desc" } },
        createdBy: { select: { id: true, firstName: true, lastName: true } },
      },
    })

    if (!contract) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })
    return NextResponse.json({ success: true, data: contract })
  } catch (error: any) {
    console.error("MF contract GET[id] error:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const existing = await prisma.machineContract.findFirst({ where: { id, companyId: user.companyId } })
    if (!existing) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

    const body = await request.json()
    const updated = await prisma.machineContract.update({
      where: { id },
      data: {
        machineNo: body.machineNo ?? existing.machineNo,
        machineName: body.machineName ?? existing.machineName,
        machineType: body.machineType !== undefined ? body.machineType : existing.machineType,
        clientId: body.clientId !== undefined ? (body.clientId || null) : existing.clientId,
        clientName: body.clientName ?? existing.clientName,
        clientPhone: body.clientPhone !== undefined ? body.clientPhone : existing.clientPhone,
        clientEmail: body.clientEmail !== undefined ? body.clientEmail : existing.clientEmail,
        serialNumber: body.serialNumber !== undefined ? (body.serialNumber || null) : existing.serialNumber,
        stockOutDate: body.stockOutDate !== undefined ? (body.stockOutDate ? new Date(body.stockOutDate) : null) : existing.stockOutDate,
        source: body.source ?? existing.source,
        projectName: body.projectName !== undefined ? (body.projectName || null) : existing.projectName,
        location: body.location !== undefined ? body.location : existing.location,
        latitude: body.latitude !== undefined ? (body.latitude != null ? Number(body.latitude) : null) : existing.latitude,
        longitude: body.longitude !== undefined ? (body.longitude != null ? Number(body.longitude) : null) : existing.longitude,
        installationDate: body.installationDate ? new Date(body.installationDate) : existing.installationDate,
        warrantyEndDate: body.warrantyEndDate !== undefined ? (body.warrantyEndDate ? new Date(body.warrantyEndDate) : null) : existing.warrantyEndDate,
        freeMonths: body.freeMonths ?? existing.freeMonths,
        freeServiceCount: body.freeServiceCount ?? existing.freeServiceCount,
        alertDays: body.alertDays ?? existing.alertDays,
        notes: body.notes !== undefined ? body.notes : existing.notes,
        paidConfig: body.paidConfig !== undefined ? body.paidConfig : existing.paidConfig,
        status: body.status ?? existing.status,
      },
    })

    // ── Sync machine_assignments when paidConfig updated ────────────────────
    if (body.paidConfig !== undefined) {
      try {
        const pc = (updated.paidConfig as any) || {}
        const scheduledVisits: any[] = Array.isArray(pc?.scheduledVisits) ? pc.scheduledVisits : []

        // Delete all pending assignments for this contract (don't touch completed/in_progress)
        await prisma.machineAssignment.deleteMany({
          where: { machineContractId: id, companyId: user.companyId, status: "pending" },
        })

        // Re-insert one row per technician per visit that has an assignedTo
        const assignmentRows: any[] = []
        for (const v of scheduledVisits) {
          if (!v.assignedTo || !v.date) continue
          const techIds = String(v.assignedTo).split(",").map((s: string) => s.trim()).filter(Boolean)
          for (const techId of techIds) {
            assignmentRows.push({
              companyId: user.companyId!,
              machineContractId: id,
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
      } catch (syncErr) {
        console.error("Error syncing machine_assignments on contract update:", syncErr)
      }
    }

    // ── Notifications ────────────────────────────────────────────────────────
    try {
      const pc = (updated.paidConfig as any) || {}
      const serviceTypeLabel = pc?.serviceType === "paid" ? "Paid" : "Free"
      const company = await prisma.company.findUnique({ where: { id: user.companyId }, select: { name: true } })
      const companyName = company?.name || "Your service provider"
      const companyDateFormat = await getCompanyDateFormat(user.companyId)
      const installStr = formatDateServer(updated.installationDate, companyDateFormat)
      const endStr = updated.warrantyEndDate ? formatDateServer(updated.warrantyEndDate, companyDateFormat) : null

      if (updated.clientEmail && emailService) {
        await emailService.sendEmail({
          to: updated.clientEmail,
          subject: `Service Record Updated — ${updated.machineNo}`,
          html: `
            <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
              <h2 style="color:#3b82f6">Service Record Updated</h2>
              <p>Dear <b>${updated.clientName}</b>,</p>
              <p>Your service record has been updated. Here are the current details:</p>
              <table style="width:100%;border-collapse:collapse;margin:16px 0">
                <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold;width:40%">Service No.</td><td style="padding:8px">${updated.machineNo}</td></tr>
                <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Service Type</td><td style="padding:8px;text-transform:capitalize">${serviceTypeLabel}</td></tr>
                <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Installation Date</td><td style="padding:8px">${installStr}</td></tr>
                ${endStr ? `<tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Service Period Until</td><td style="padding:8px">${endStr}</td></tr>` : ""}
                ${pc?.cost ? `<tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Amount</td><td style="padding:8px">₹${Number(pc.cost).toLocaleString("en-IN")}</td></tr>` : ""}
              </table>
              <p style="color:#6b7280;font-size:14px">If you have any questions, please contact <b>${companyName}</b>.</p>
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
          `Service Updated — ${updated.clientName}`,
          `Service ${updated.machineNo} for ${updated.clientName} has been updated.`,
          "info", "/maintenance-flow/register",
          { contractId: id }
        )
      }

      // Per-visit, per-worker notification — only newly assigned workers
      const oldVisits: any[] = Array.isArray((existing.paidConfig as any)?.scheduledVisits) ? (existing.paidConfig as any).scheduledVisits : []
      const oldVisitMap: Record<string, string[]> = {}
      for (const v of oldVisits) {
        if (v.visitNo && v.assignedTo) {
          oldVisitMap[v.visitNo] = String(v.assignedTo).split(",").map((s: string) => s.trim()).filter(Boolean)
        }
      }
      const newVisits: any[] = Array.isArray((updated.paidConfig as any)?.scheduledVisits) ? (updated.paidConfig as any).scheduledVisits : []
      for (const v of newVisits) {
        if (!v.assignedTo) continue
        const newIds = String(v.assignedTo).split(",").map((s: string) => s.trim()).filter(Boolean)
        const oldIds = oldVisitMap[v.visitNo] || []
        const brandNew = newIds.filter((tid: string) => !oldIds.includes(tid))
        if (brandNew.length === 0) continue
        const visitLabel = v.visitNo || v.label || "Visit"
        const dateStr = v.date ? new Date(v.date).toLocaleDateString("en-IN") : "date not set"
        for (const workerId of brandNew) {
          await NotificationHelper.notifyUser(
            user.companyId, workerId,
            `Service Visit Assigned — ${visitLabel}`,
            `You have been assigned to ${visitLabel} for "${updated.clientName}" (${updated.machineNo}). Scheduled date: ${dateStr}.`,
            "info", "/maintenance-flow/register",
            { contractId: id, visitNo: v.visitNo }
          ).catch(() => {})
        }
      }
    } catch (err) {
      console.error("Error sending service update notifications:", err)
    }

    // Log history: detect what changed
    const changedFields: string[] = []
    if (body.status !== undefined && body.status !== existing.status) changedFields.push(`status: ${existing.status} → ${body.status}`)
    if (body.warrantyEndDate !== undefined && String(body.warrantyEndDate) !== String(existing.warrantyEndDate)) changedFields.push("warranty end date updated")
    if (body.clientName !== undefined && body.clientName !== existing.clientName) changedFields.push("client name updated")
    if (body.paidConfig !== undefined) changedFields.push("service config updated")

    await logMaintenanceHistory({
      machineContractId: id,
      companyId: user.companyId,
      event: body.status !== undefined && body.status !== existing.status ? "status_changed" : "notes_updated",
      fromStatus: existing.status,
      toStatus: updated.status,
      performedById: user.id,
      performedByName: `${user.firstName} ${user.lastName}`.trim(),
      metadata: { changes: changedFields },
      note: changedFields.length > 0 ? changedFields.join(", ") : "Contract details updated",
    })

    return NextResponse.json({ success: true, data: updated })
  } catch (error: any) {
    console.error("MF contract POST error:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const existing = await prisma.machineContract.findFirst({ where: { id, companyId: user.companyId } })
    if (!existing) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

    const body = await request.json()
    const updated = await prisma.machineContract.update({
      where: { id },
      data: {
        machineNo: body.machineNo ?? existing.machineNo,
        machineName: body.machineName ?? existing.machineName,
        machineType: body.machineType !== undefined ? body.machineType : existing.machineType,
        clientId: body.clientId !== undefined ? (body.clientId || null) : existing.clientId,
        clientName: body.clientName ?? existing.clientName,
        clientPhone: body.clientPhone !== undefined ? body.clientPhone : existing.clientPhone,
        clientEmail: body.clientEmail !== undefined ? body.clientEmail : existing.clientEmail,
        serialNumber: body.serialNumber !== undefined ? (body.serialNumber || null) : existing.serialNumber,
        stockOutDate: body.stockOutDate !== undefined ? (body.stockOutDate ? new Date(body.stockOutDate) : null) : existing.stockOutDate,
        source: body.source ?? existing.source,
        projectName: body.projectName !== undefined ? (body.projectName || null) : existing.projectName,
        location: body.location !== undefined ? body.location : existing.location,
        latitude: body.latitude !== undefined ? (body.latitude != null ? Number(body.latitude) : null) : existing.latitude,
        longitude: body.longitude !== undefined ? (body.longitude != null ? Number(body.longitude) : null) : existing.longitude,
        installationDate: body.installationDate ? new Date(body.installationDate) : existing.installationDate,
        warrantyEndDate: body.warrantyEndDate !== undefined ? (body.warrantyEndDate ? new Date(body.warrantyEndDate) : null) : existing.warrantyEndDate,
        freeMonths: body.freeMonths ?? existing.freeMonths,
        freeServiceCount: body.freeServiceCount ?? existing.freeServiceCount,
        alertDays: body.alertDays ?? existing.alertDays,
        notes: body.notes !== undefined ? body.notes : existing.notes,
        paidConfig: body.paidConfig !== undefined ? body.paidConfig : existing.paidConfig,
        status: body.status ?? existing.status,
      },
    })

    // ── Sync machine_assignments when paidConfig updated ────────────────────
    if (body.paidConfig !== undefined) {
      try {
        const pc = (updated.paidConfig as any) || {}
        const scheduledVisits: any[] = Array.isArray(pc?.scheduledVisits) ? pc.scheduledVisits : []

        // Delete all pending assignments for this contract (don't touch completed/in_progress)
        await prisma.machineAssignment.deleteMany({
          where: { machineContractId: id, companyId: user.companyId, status: "pending" },
        })

        // Re-insert one row per technician per visit that has an assignedTo
        const assignmentRows: any[] = []
        for (const v of scheduledVisits) {
          if (!v.assignedTo || !v.date) continue
          const techIds = String(v.assignedTo).split(",").map((s: string) => s.trim()).filter(Boolean)
          for (const techId of techIds) {
            assignmentRows.push({
              companyId: user.companyId!,
              machineContractId: id,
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
      } catch (syncErr) {
        console.error("Error syncing machine_assignments on contract update:", syncErr)
      }
    }

    // ── Notifications ────────────────────────────────────────────────────────
    try {
      const pc = (updated.paidConfig as any) || {}
      const serviceTypeLabel = pc?.serviceType === "paid" ? "Paid" : "Free"
      const company = await prisma.company.findUnique({ where: { id: user.companyId }, select: { name: true } })
      const companyName = company?.name || "Your service provider"
      const companyDateFormat = await getCompanyDateFormat(user.companyId)
      const installStr = formatDateServer(updated.installationDate, companyDateFormat)
      const endStr = updated.warrantyEndDate ? formatDateServer(updated.warrantyEndDate, companyDateFormat) : null

      if (updated.clientEmail && emailService) {
        await emailService.sendEmail({
          to: updated.clientEmail,
          subject: `Service Record Updated — ${updated.machineNo}`,
          html: `
            <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
              <h2 style="color:#3b82f6">Service Record Updated</h2>
              <p>Dear <b>${updated.clientName}</b>,</p>
              <p>Your service record has been updated. Here are the current details:</p>
              <table style="width:100%;border-collapse:collapse;margin:16px 0">
                <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold;width:40%">Service No.</td><td style="padding:8px">${updated.machineNo}</td></tr>
                <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Service Type</td><td style="padding:8px;text-transform:capitalize">${serviceTypeLabel}</td></tr>
                <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Installation Date</td><td style="padding:8px">${installStr}</td></tr>
                ${endStr ? `<tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Service Period Until</td><td style="padding:8px">${endStr}</td></tr>` : ""}
                ${pc?.cost ? `<tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Amount</td><td style="padding:8px">₹${Number(pc.cost).toLocaleString("en-IN")}</td></tr>` : ""}
              </table>
              <p style="color:#6b7280;font-size:14px">If you have any questions, please contact <b>${companyName}</b>.</p>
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
          `Service Updated — ${updated.clientName}`,
          `Service ${updated.machineNo} for ${updated.clientName} has been updated.`,
          "info", "/maintenance-flow/register",
          { contractId: id }
        )
      }

      // Per-visit, per-worker notification — only newly assigned workers
      const oldVisits: any[] = Array.isArray((existing.paidConfig as any)?.scheduledVisits) ? (existing.paidConfig as any).scheduledVisits : []
      const oldVisitMap: Record<string, string[]> = {}
      for (const v of oldVisits) {
        if (v.visitNo && v.assignedTo) {
          oldVisitMap[v.visitNo] = String(v.assignedTo).split(",").map((s: string) => s.trim()).filter(Boolean)
        }
      }
      const newVisits: any[] = Array.isArray((updated.paidConfig as any)?.scheduledVisits) ? (updated.paidConfig as any).scheduledVisits : []
      for (const v of newVisits) {
        if (!v.assignedTo) continue
        const newIds = String(v.assignedTo).split(",").map((s: string) => s.trim()).filter(Boolean)
        const oldIds = oldVisitMap[v.visitNo] || []
        const brandNew = newIds.filter((tid: string) => !oldIds.includes(tid))
        if (brandNew.length === 0) continue
        const visitLabel = v.visitNo || v.label || "Visit"
        const dateStr = v.date ? new Date(v.date).toLocaleDateString("en-IN") : "date not set"
        for (const workerId of brandNew) {
          await NotificationHelper.notifyUser(
            user.companyId, workerId,
            `Service Visit Assigned — ${visitLabel}`,
            `You have been assigned to ${visitLabel} for "${updated.clientName}" (${updated.machineNo}). Scheduled date: ${dateStr}.`,
            "info", "/maintenance-flow/register",
            { contractId: id, visitNo: v.visitNo }
          ).catch(() => {})
        }
      }
    } catch (err) {
      console.error("Error sending service update notifications:", err)
    }

    // Log history: detect what changed
    const changedFields: string[] = []
    if (body.status !== undefined && body.status !== existing.status) changedFields.push(`status: ${existing.status} → ${body.status}`)
    if (body.warrantyEndDate !== undefined && String(body.warrantyEndDate) !== String(existing.warrantyEndDate)) changedFields.push("warranty end date updated")
    if (body.clientName !== undefined && body.clientName !== existing.clientName) changedFields.push("client name updated")
    if (body.paidConfig !== undefined) changedFields.push("service config updated")

    await logMaintenanceHistory({
      machineContractId: id,
      companyId: user.companyId,
      event: body.status !== undefined && body.status !== existing.status ? "status_changed" : "notes_updated",
      fromStatus: existing.status,
      toStatus: updated.status,
      performedById: user.id,
      performedByName: `${user.firstName} ${user.lastName}`.trim(),
      metadata: { changes: changedFields },
      note: changedFields.length > 0 ? changedFields.join(", ") : "Contract details updated",
    })

    return NextResponse.json({ success: true, data: updated })
  } catch (error: any) {
    console.error("MF contract PATCH error:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const existing = await prisma.machineContract.findFirst({ where: { id, companyId: user.companyId } })
    if (!existing) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

    await logMaintenanceHistory({
      machineContractId: id,
      companyId: user.companyId,
      event: "cancelled",
      fromStatus: existing.status,
      performedById: user.id,
      performedByName: `${user.firstName} ${user.lastName}`.trim(),
      note: `Contract ${existing.machineNo} deleted`,
    })

    await prisma.machineContract.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("MF contract DELETE error:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
