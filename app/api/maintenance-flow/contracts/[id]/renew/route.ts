import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { addDays } from "date-fns"
import { logMaintenanceHistory } from "@/lib/services/maintenance-history.service"

function generateNewVisits(
  startDate: Date,
  endDate: Date,
  visitsPerYear: number,
): any[] {
  const totalYears = Math.max(1, Math.ceil(
    (endDate.getTime() - startDate.getTime()) / (365 * 24 * 60 * 60 * 1000)
  ))
  const totalVisits = visitsPerYear * totalYears
  const intervalDays = Math.round(365 / visitsPerYear)

  return Array.from({ length: totalVisits }, (_, i) => ({
    visitNo:      i + 1,
    date:         addDays(startDate, intervalDays * (i + 1)).toISOString().split("T")[0],
    assignedTo:   null,
    assignedName: null,
    status:       null,
  }))
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { id } = await params
    const { newEndDate, newInstallationDate, templateId, visitsPerYear, serviceType, cost, invoiceCurrency } = await request.json()

    if (!newEndDate) return NextResponse.json({ success: false, error: "newEndDate is required" }, { status: 400 })
    if (!newInstallationDate) return NextResponse.json({ success: false, error: "newInstallationDate is required" }, { status: 400 })

    const contract = await prisma.machineContract.findFirst({
      where: { id, companyId: user.companyId },
    })
    if (!contract) return NextResponse.json({ success: false, error: "Contract not found" }, { status: 404 })

    // Resolve visits per year: from template → from param → default 4
    let vpy = Math.max(1, parseInt(visitsPerYear) || 4)
    let resolvedTemplateName: string | null = null
    if (templateId) {
      const template = await prisma.maintenanceTemplate.findUnique({ where: { id: templateId } })
      if (template) {
        resolvedTemplateName = template.name
        if ((template as any).visitsPerYear && (template as any).visitsPerYear > 0) {
          vpy = (template as any).visitsPerYear
        } else {
          const freqMap: Record<string, number> = {
            daily: 365, weekly: 52, monthly: 12, quarterly: 4, yearly: 1, custom: 4,
          }
          vpy = freqMap[template.frequency] ?? 4
        }
      }
    }

    const pc = (contract.paidConfig as any) || {}
    const previousVisits: any[] = Array.isArray(pc.scheduledVisits) ? pc.scheduledVisits : []

    const startDate = new Date(newInstallationDate)
    const endDate   = new Date(newEndDate)

    // Fresh visits starting from S1
    const newVisits = generateNewVisits(startDate, endDate, vpy)

    // Count prior renewals to track renewal number
    const priorRenewals = await prisma.maintenanceHistory.count({
      where: { machineContractId: id, event: "renewed" },
    })

    const performedByName = `${user.firstName} ${user.lastName}`.trim()

    // Log history: save previous period + all old visits before overwriting
    await logMaintenanceHistory({
      machineContractId: id,
      companyId: user.companyId,
      event: "renewed",
      performedById: user.id,
      performedByName,
      metadata: {
        renewalNumber:       priorRenewals + 1,
        previousInstallationDate: contract.installationDate,
        previousEndDate:     contract.warrantyEndDate,
        newInstallationDate: startDate,
        newEndDate:          endDate,
        templateId:          templateId || pc.templateId || null,
        templateName:        resolvedTemplateName || pc.templateName || null,
        newVisitsPerYear:    vpy,
        newVisitsAdded:      newVisits.length,
        // Full snapshot of previous visits for history
        previousVisits:      previousVisits,
        previousVisitsDone:  previousVisits.filter((v: any) => v.status === "done").length,
        previousVisitsTotal: previousVisits.length,
      },
      note: `Renewed (renewal #${priorRenewals + 1}). Previous period had ${previousVisits.length} visits (${previousVisits.filter((v: any) => v.status === "done").length} done). New period: ${newVisits.length} visits from ${newInstallationDate} to ${newEndDate}${resolvedTemplateName ? ` using template "${resolvedTemplateName}"` : ""}.`,
    })

    // Replace scheduledVisits with fresh ones (old visits preserved in history above)
    await prisma.machineContract.update({
      where: { id },
      data: {
        installationDate: startDate,
        warrantyEndDate:  endDate,
        status:           "active",
        paidConfig: {
          ...pc,
          ...(templateId ? { templateId, templateName: resolvedTemplateName } : {}),
          ...(serviceType !== undefined ? { serviceType } : {}),
          ...(cost !== undefined ? { cost } : {}),
          ...(invoiceCurrency !== undefined ? { invoiceCurrency } : {}),
          scheduledVisits: newVisits,
        },
      },
    })

    return NextResponse.json({ success: true, message: "Service renewed successfully" })
  } catch (error: any) {
    console.error("Renew contract error:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
