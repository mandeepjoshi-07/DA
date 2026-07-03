import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { emailService } from "@/lib/services/email.service"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { logAmcHistory } from "@/lib/services/amc-history.service"
import { getCompanyDateFormat, formatDateServer } from "@/lib/utils/server-date-format"

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const { quarter, status, timeTaken, completionNotes, parts, beforePhotos, afterPhotos } = await request.json()

    if (!["q1", "q2", "q3", "q4"].includes(quarter)) {
      return NextResponse.json({ success: false, error: "Invalid quarter" }, { status: 400 })
    }
    if (status !== "done") {
      return NextResponse.json({ success: false, error: "Once marked done, a quarter cannot be reverted" }, { status: 400 })
    }

    const existing = await prisma.amc.findFirst({ where: { id, companyId: user.companyId } })
    if (!existing) {
      return NextResponse.json({ success: false, error: "AMC not found" }, { status: 404 })
    }

    // Prevent marking done if already done
    const currentStatus = (existing as any)[`${quarter}Status`]
    if (currentStatus === "done") {
      return NextResponse.json({ success: false, error: "Quarter is already marked as done" }, { status: 400 })
    }

    const quarterData: Record<string, any> = {
      q1: {
        q1Status: "done", q1CompletedAt: new Date(),
        q1TimeTaken: timeTaken ? Number(timeTaken) : null,
        q1CompletionNotes: completionNotes || null,
        q1Parts: parts?.length ? JSON.stringify(parts) : null,
        q1BeforePhotos: beforePhotos?.length ? JSON.stringify(beforePhotos) : null,
        q1AfterPhotos: afterPhotos?.length ? JSON.stringify(afterPhotos) : null,
      },
      q2: {
        q2Status: "done", q2CompletedAt: new Date(),
        q2TimeTaken: timeTaken ? Number(timeTaken) : null,
        q2CompletionNotes: completionNotes || null,
        q2Parts: parts?.length ? JSON.stringify(parts) : null,
        q2BeforePhotos: beforePhotos?.length ? JSON.stringify(beforePhotos) : null,
        q2AfterPhotos: afterPhotos?.length ? JSON.stringify(afterPhotos) : null,
      },
      q3: {
        q3Status: "done", q3CompletedAt: new Date(),
        q3TimeTaken: timeTaken ? Number(timeTaken) : null,
        q3CompletionNotes: completionNotes || null,
        q3Parts: parts?.length ? JSON.stringify(parts) : null,
        q3BeforePhotos: beforePhotos?.length ? JSON.stringify(beforePhotos) : null,
        q3AfterPhotos: afterPhotos?.length ? JSON.stringify(afterPhotos) : null,
      },
      q4: {
        q4Status: "done", q4CompletedAt: new Date(),
        q4TimeTaken: timeTaken ? Number(timeTaken) : null,
        q4CompletionNotes: completionNotes || null,
        q4Parts: parts?.length ? JSON.stringify(parts) : null,
        q4BeforePhotos: beforePhotos?.length ? JSON.stringify(beforePhotos) : null,
        q4AfterPhotos: afterPhotos?.length ? JSON.stringify(afterPhotos) : null,
      },
    }

    const amc = await prisma.amc.update({
      where: { id },
      data: quarterData[quarter],
      include: {
        client: { select: { id: true, name: true, phone: true, email: true } },
        machines: { select: { id: true, inventoryItemId: true, serialNumber: true, inventoryItem: { select: { name: true, brand: true, model: true, capacity: true, unit: true } } } },
      },
    })

    // ── Notifications on quarter completion ────────────────────────────────
    try {
      const company = await prisma.company.findUnique({ where: { id: user.companyId }, select: { name: true } })
      const companyName = company?.name || "Your service provider"
      const companyDateFormat = await getCompanyDateFormat(user.companyId)
      const clientName = (amc as any).client?.name || amc.contactPerson || "Customer"
      const clientEmail = (amc as any).client?.email || amc.contactEmail
      const qLabel = quarter.toUpperCase()
      const completedDateStr = formatDateServer(new Date(), companyDateFormat)
      const assignedUserId = (amc as any)[`${quarter}AssignedTo`] as string | null

      // Fetch assigned associate name + email
      let assignedUser: { firstName: string; lastName: string; email: string | null } | null = null
      if (assignedUserId) {
        assignedUser = await prisma.user.findUnique({
          where: { id: assignedUserId },
          select: { firstName: true, lastName: true, email: true },
        })
      }
      const assignedName = assignedUser ? `${assignedUser.firstName} ${assignedUser.lastName}`.trim() : null

      // Parts billing summary
      const partsHtml = parts?.length
        ? `<br/><b>Parts Replaced:</b><ul style="margin:4px 0">${parts.map((p: any) => `<li>${p.name} × ${p.qty} @ ₹${Number(p.price).toLocaleString("en-IN")}</li>`).join("")}</ul>`
        : ""
      const partsTotal = parts?.length
        ? parts.reduce((s: number, p: any) => s + (p.qty * Number(p.price)), 0)
        : 0

      // Email to client
      if (clientEmail && emailService) {
        await emailService.sendEmail({
          to: clientEmail,
          subject: `AMC Service Completed — ${qLabel} (${amc.contractNo})`,
          html: `
            <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
              <h2 style="color:#0d9488">AMC Service Completion Report</h2>
              <p>Dear <b>${clientName}</b>,</p>
              <p>We are pleased to inform you that your <b>${qLabel} quarterly servicing</b> has been completed.</p>
              <table style="width:100%;border-collapse:collapse;margin:16px 0">
                <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold;width:40%">Contract No.</td><td style="padding:8px">${amc.contractNo}</td></tr>
                <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Quarter</td><td style="padding:8px">${qLabel}</td></tr>
                <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Completed On</td><td style="padding:8px">${completedDateStr}</td></tr>
                ${assignedName ? `<tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Associate</td><td style="padding:8px">${assignedName}</td></tr>` : ""}
                ${timeTaken ? `<tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Time Taken</td><td style="padding:8px">${timeTaken >= 60 ? `${Math.floor(timeTaken / 60)}h ${timeTaken % 60}m` : `${timeTaken} min`}</td></tr>` : ""}
                ${completionNotes ? `<tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Work Done</td><td style="padding:8px">${completionNotes}</td></tr>` : ""}
                ${partsTotal > 0 ? `<tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Parts Cost</td><td style="padding:8px">₹${partsTotal.toLocaleString("en-IN")}</td></tr>` : ""}
              </table>
              ${partsHtml}
              <p style="color:#6b7280;font-size:14px">Thank you for choosing <b>${companyName}</b>. Please contact us if you have any questions.</p>
            </div>
          `,
        })
      }

      // Email to assigned associate on completion
      if (assignedUser?.email && emailService) {
        await emailService.sendEmail({
          to: assignedUser.email,
          subject: `AMC Service Completed — ${qLabel} (${amc.contractNo})`,
          html: `
            <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
              <h2 style="color:#0d9488">Service Completion Confirmed</h2>
              <p>Dear <b>${assignedName}</b>,</p>
              <p>The <b>${qLabel} quarterly servicing</b> you performed has been marked as completed.</p>
              <table style="width:100%;border-collapse:collapse;margin:16px 0">
                <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold;width:40%">Contract No.</td><td style="padding:8px">${amc.contractNo}</td></tr>
                <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Client</td><td style="padding:8px">${clientName}</td></tr>
                <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Quarter</td><td style="padding:8px">${qLabel}</td></tr>
                <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Completed On</td><td style="padding:8px">${completedDateStr}</td></tr>
                ${timeTaken ? `<tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Time Taken</td><td style="padding:8px">${timeTaken >= 60 ? `${Math.floor(timeTaken / 60)}h ${timeTaken % 60}m` : `${timeTaken} min`}</td></tr>` : ""}
              </table>
              <p style="color:#6b7280;font-size:14px">Thank you for your work. — <b>${companyName}</b></p>
            </div>
          `,
        })
      }

      // In-app notification to admins
      const admins = await prisma.user.findMany({
        where: { companyId: user.companyId, role: { in: ["owner", "admin", "manager"] }, isActive: true },
        select: { id: true },
      })
      const adminIds = admins.map((a: any) => a.id)
      for (const adminId of adminIds) {
        await NotificationHelper.notifyUser(
          user.companyId,
          adminId,
          `AMC ${qLabel} Completed — ${clientName}`,
          `${qLabel} servicing for "${clientName}" (${amc.contractNo}) has been marked as done on ${completedDateStr}.`,
          "success",
          "/amc/register",
          { amcId: amc.id, quarter, contractNo: amc.contractNo }
        )
      }

      // In-app notification to assigned worker (if not admin)
      if (assignedUserId && !adminIds.includes(assignedUserId)) {
        await NotificationHelper.notifyUser(
          user.companyId,
          assignedUserId,
          `AMC ${qLabel} Marked Done — ${clientName}`,
          `The ${qLabel} servicing for "${clientName}" (${amc.contractNo}) has been marked as completed.`,
          "success",
          "/amc/register",
          { amcId: amc.id, quarter, contractNo: amc.contractNo }
        )
      }
    } catch (err) {
      console.error("Error sending AMC completion notifications:", err)
    }

    // Log history: quarter_done
    const clientLabel = (amc as any).client?.name || amc.contactPerson || amc.contractNo
    await logAmcHistory({
      amcId: id, companyId: user.companyId,
      event: "quarter_done", quarter,
      fromStatus: "pending", toStatus: "done",
      performedById: user.id,
      performedByName: `${user.firstName} ${user.lastName}`.trim(),
      metadata: {
        contractNo: amc.contractNo,
        clientName: clientLabel,
        timeTaken: timeTaken ?? null,
        partsCount: parts?.length ?? 0,
        partsTotal: parts?.length
          ? parts.reduce((s: number, p: any) => s + (p.qty * Number(p.price)), 0)
          : 0,
        hasBeforePhotos: (beforePhotos?.length ?? 0) > 0,
        hasAfterPhotos: (afterPhotos?.length ?? 0) > 0,
      },
      note: completionNotes || `${quarter.toUpperCase()} servicing completed`,
    })

    return NextResponse.json({ success: true, data: amc })
  } catch (error) {
    console.error("Error updating quarter status:", error)
    return NextResponse.json({ success: false, error: "Failed to update quarter status" }, { status: 500 })
  }
}
