import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { emailService } from "@/lib/services/email.service"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { logMaintenanceHistory } from "@/lib/services/maintenance-history.service"
import { getCompanyDateFormat, formatDateServer } from "@/lib/utils/server-date-format"

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const contract = await prisma.machineContract.findFirst({ where: { id, companyId: user.companyId } })
    if (!contract) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

    const body = await request.json()
    const { visitNo, timeTaken, notes, parts } = body

    if (!visitNo) return NextResponse.json({ success: false, error: "visitNo is required" }, { status: 400 })

    const paidConfig: any = (contract.paidConfig as any) || {}
    const visits: any[] = Array.isArray(paidConfig.scheduledVisits) ? [...paidConfig.scheduledVisits] : []

    const idx = visits.findIndex((v: any) => v.visitNo === visitNo)
    if (idx === -1) return NextResponse.json({ success: false, error: "Visit not found" }, { status: 404 })

    if (visits[idx].status === "done") {
      return NextResponse.json({ success: false, error: "Visit already marked as done" }, { status: 400 })
    }

    const visitData = visits[idx]

    visits[idx] = {
      ...visitData,
      status:      "done",
      completedAt: new Date().toISOString(),
      timeTaken:   timeTaken != null ? Number(timeTaken) : null,
      notes:       notes || null,
      parts:       parts || null,
    }

    const updated = await prisma.machineContract.update({
      where: { id },
      data: {
        paidConfig: { ...paidConfig, scheduledVisits: visits },
      },
    })

    // ── Notifications ───────────────────────────────────────────────────────
    try {
      const company = await prisma.company.findUnique({ where: { id: user.companyId }, select: { name: true } })
      const companyName = company?.name || "Your service provider"
      const companyDateFormat = await getCompanyDateFormat(user.companyId)
      const visitLabel  = `S${visitNo}`
      const clientName  = contract.clientName
      const serviceNo   = contract.machineNo
      const completedOn = formatDateServer(new Date(), companyDateFormat)
      const timeTakenStr = timeTaken ? `${timeTaken} hour${Number(timeTaken) !== 1 ? "s" : ""}` : null

      // Email to client
      if (contract.clientEmail && emailService) {
        await emailService.sendEmail({
          to: contract.clientEmail,
          subject: `Service Visit ${visitLabel} Completed — ${serviceNo}`,
          html: `
            <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
              <h2 style="color:#16a34a">Service Visit Completed ✓</h2>
              <p>Dear <b>${clientName}</b>,</p>
              <p>Your service visit <b>${visitLabel}</b> for service record <b>${serviceNo}</b> has been successfully completed.</p>
              <table style="width:100%;border-collapse:collapse;margin:16px 0">
                <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold;width:40%">Visit</td><td style="padding:8px">${visitLabel}</td></tr>
                <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Completed On</td><td style="padding:8px">${completedOn}</td></tr>
                ${timeTakenStr ? `<tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Time Taken</td><td style="padding:8px">${timeTakenStr}</td></tr>` : ""}
                ${notes ? `<tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Work Done</td><td style="padding:8px">${notes}</td></tr>` : ""}
                ${parts?.length > 0 ? `<tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Parts Replaced</td><td style="padding:8px">${parts.length} part${parts.length !== 1 ? "s" : ""}</td></tr>` : ""}
              </table>
              <p style="color:#6b7280;font-size:14px">Thank you for choosing <b>${companyName}</b>. If you have any questions please contact us.</p>
            </div>
          `,
        })
      }

      // In-app notification to admins (all, no self-exclusion)
      const admins = await prisma.user.findMany({
        where: { companyId: user.companyId, role: { in: ["owner", "admin", "manager"] }, isActive: true },
        select: { id: true },
      })
      for (const admin of admins) {
        await NotificationHelper.notifyUser(
          user.companyId, admin.id,
          `Visit ${visitLabel} Done — ${clientName}`,
          `Service visit ${visitLabel} for ${clientName} (${serviceNo}) has been marked as done.${timeTakenStr ? ` Time taken: ${timeTakenStr}.` : ""}`,
          "success", "/maintenance-flow/register",
          { contractId: id, visitNo }
        )
      }

      // Notify assigned worker
      if (visitData.assignedTo) {
        await NotificationHelper.notifyUser(
          user.companyId, visitData.assignedTo,
          `Visit ${visitLabel} Marked as Done`,
          `Your service visit ${visitLabel} for ${clientName} (${serviceNo}) has been marked as completed.`,
          "success", "/maintenance-flow/register",
          { contractId: id, visitNo }
        )
      }
    } catch (err) {
      console.error("Error sending visit done notifications:", err)
    }

    // Log history: visit completed
    await logMaintenanceHistory({
      machineContractId: id,
      companyId: user.companyId,
      event: "completed",
      performedById: user.id,
      performedByName: `${user.firstName} ${user.lastName}`.trim(),
      metadata: {
        visitNo,
        timeTaken:    timeTaken ?? null,
        partsCount:   parts?.length ?? 0,
        partsTotal:   parts?.length ? parts.reduce((s: number, p: any) => s + ((p.qty || 0) * (p.price || 0)), 0) : 0,
        serviceCost:  (paidConfig as any).cost ?? null,
        assignedTo:   visitData.assignedTo ?? null,
        assignedName: visitData.assignedName ?? null,
      },
      note: notes || `Visit S${visitNo} marked as done`,
    })

    // Check if ALL visits are now done
    const allDone = visits.every((v: any) => v.status === "done")
    if (allDone) {
      // Log "all visits completed" history
      await logMaintenanceHistory({
        machineContractId: id,
        companyId: user.companyId,
        event: "completed",
        fromStatus: contract.status,
        toStatus: "completed",
        performedById: user.id,
        performedByName: `${user.firstName} ${user.lastName}`.trim(),
        metadata: { totalVisits: visits.length, renewalSuggested: true },
        note: `All ${visits.length} service visit${visits.length !== 1 ? "s" : ""} completed — service ready to renew`,
      })

      // If warranty period is also past, log expired
      const effectiveEnd = contract.warrantyEndDate
        || new Date(new Date(contract.installationDate).setFullYear(new Date(contract.installationDate).getFullYear() + 1))
      if (new Date() >= new Date(effectiveEnd)) {
        await logMaintenanceHistory({
          machineContractId: id,
          companyId: user.companyId,
          event: "expired",
          fromStatus: contract.status,
          toStatus: "expired",
          performedById: user.id,
          performedByName: `${user.firstName} ${user.lastName}`.trim(),
          note: `Service period ended — renewal required`,
        })
      }
    }

    return NextResponse.json({ success: true, data: updated })
  } catch (error: any) {
    console.error("MF visit POST error:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
