import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { logAmcHistory } from "@/lib/services/amc-history.service"
import { emailService } from "@/lib/services/email.service"
import { getCompanyDateFormat, formatDateServer } from "@/lib/utils/server-date-format"
import { z } from "zod"

const assignSchema = z.object({
  quarter: z.enum(["q1", "q2", "q3", "q4"]),
  userIds: z.array(z.string().min(1)).min(1),
})

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params

    const existing = await prisma.amc.findFirst({
      where: { id, companyId: user.companyId },
      include: { client: { select: { name: true } } },
    })
    if (!existing) {
      return NextResponse.json({ success: false, error: "AMC not found" }, { status: 404 })
    }

    const body = await request.json()
    const { quarter, userIds } = assignSchema.parse(body)

    const assignField = `${quarter}AssignedTo` as keyof typeof existing
    const statusField = `${quarter}Status` as keyof typeof existing
    const svcDateField = `${quarter}ServicingDate` as keyof typeof existing

    // Block if quarter is already done
    if ((existing as any)[statusField] === "done") {
      return NextResponse.json({ success: false, error: "Cannot reassign a completed quarter" }, { status: 400 })
    }

    // Verify all users belong to this company
    const users = await prisma.user.findMany({
      where: { id: { in: userIds }, companyId: user.companyId },
      select: { id: true, firstName: true, lastName: true, email: true },
    })
    if (users.length === 0) {
      return NextResponse.json({ success: false, error: "No valid users found" }, { status: 400 })
    }

    const validIds = users.map(u => u.id)
    const assignedToValue = validIds.join(",")
    const prevValue = (existing as any)[assignField] as string | null

    // Update the AMC — only blocking operation before responding
    await prisma.amc.update({
      where: { id },
      data: { [assignField]: assignedToValue },
    })

    // Fire history log + notifications in background — don't block the response
    Promise.resolve().then(async () => {
      try {
        await logAmcHistory({
          amcId: id,
          companyId: user.companyId,
          userId: user.id,
          event: "assigned",
          details: {
            quarter: quarter.toUpperCase(),
            oldAssigneeIds: prevValue || null,
            newAssigneeIds: assignedToValue,
            newAssigneeNames: users.map(u => `${u.firstName} ${u.lastName}`.trim()).join(", "),
          },
        })
      } catch { /* non-critical */ }

      try {
        const clientName = existing.client?.name || existing.contractNo
        const qLabel = quarter.toUpperCase()
        const svcDate = (existing as any)[svcDateField] as Date | null
        const [companyDateFormat, company] = await Promise.all([
          getCompanyDateFormat(user.companyId),
          prisma.company.findUnique({ where: { id: user.companyId }, select: { name: true } }),
        ])
        const dateStr = svcDate ? formatDateServer(svcDate, companyDateFormat) : "date not set"
        const companyName = company?.name || "Your service provider"

        const assignedNames = users.map(u => `${u.firstName} ${u.lastName}`.trim()).join(", ")

        // Notify the assigner (admin) — "Q1 assigned to Ravi Kumar"
        await NotificationHelper.notifyUser(
          user.companyId,
          user.id,
          `${qLabel} assigned to ${assignedNames}`,
          `${qLabel} servicing for "${clientName}" (${existing.contractNo}) has been assigned to ${assignedNames}.`,
          "success",
          "/amc/assignments",
          { amcId: id, quarter, contractNo: existing.contractNo }
        ).catch(() => {})

        await Promise.all(users.map(async (assignedUser) => {
          await NotificationHelper.notifyUser(
            user.companyId,
            assignedUser.id,
            `AMC Servicing Assigned — ${qLabel}`,
            `You have been assigned the ${qLabel} servicing for "${clientName}" (${existing.contractNo}). Servicing date: ${dateStr}.`,
            "info",
            "/amc/register",
            { amcId: id, quarter, contractNo: existing.contractNo }
          )

          if (assignedUser.email && emailService) {
            const associateName = `${assignedUser.firstName} ${assignedUser.lastName}`.trim()
            await emailService.sendEmail({
              to: assignedUser.email,
              subject: `AMC Servicing Assigned — ${qLabel} (${existing.contractNo})`,
              html: `
                <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
                  <h2 style="color:#0d9488">AMC Servicing Assignment</h2>
                  <p>Dear <b>${associateName}</b>,</p>
                  <p>You have been assigned the <b>${qLabel} quarterly servicing</b>. Here are the details:</p>
                  <table style="width:100%;border-collapse:collapse;margin:16px 0">
                    <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold;width:40%">Contract No.</td><td style="padding:8px">${existing.contractNo}</td></tr>
                    <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Client</td><td style="padding:8px">${clientName}</td></tr>
                    <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Quarter</td><td style="padding:8px">${qLabel}</td></tr>
                    <tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Servicing Date</td><td style="padding:8px">${dateStr}</td></tr>
                    ${existing.contactPhone ? `<tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Contact Phone</td><td style="padding:8px">${existing.contactPhone}</td></tr>` : ""}
                    ${existing.siteAddress ? `<tr><td style="padding:8px;background:#f3f4f6;font-weight:bold">Site Address</td><td style="padding:8px">${existing.siteAddress}</td></tr>` : ""}
                  </table>
                  <p style="color:#6b7280;font-size:14px">Please be ready on the scheduled date. — <b>${companyName}</b></p>
                </div>
              `,
            }).catch(() => {})
          }
        }))
      } catch { /* notification failure is non-critical */ }
    }).catch(() => {})

    return NextResponse.json({
      success: true,
      message: `${users.length} associate${users.length !== 1 ? "s" : ""} assigned to ${quarter.toUpperCase()}`,
    })
  } catch (error: any) {
    if (error?.name === "ZodError") {
      return NextResponse.json({ success: false, error: "Invalid request data" }, { status: 400 })
    }
    console.error("Error assigning AMC:", error)
    return NextResponse.json({ success: false, error: "Failed to assign associate" }, { status: 500 })
  }
}
