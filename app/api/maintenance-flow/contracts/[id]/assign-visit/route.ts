import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { NotificationHelper } from "@/lib/utils/notification-helper"

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { id } = await params
    const { visitNo, technicianId, technicianName, technicianIds, technicianNames } = await request.json()

    // Support both single (legacy) and multiple technicians
    const resolvedIds   = technicianIds?.length ? technicianIds.join(",") : (technicianId || "")
    const resolvedNames = technicianNames?.length ? technicianNames.join(", ") : (technicianName || "")

    if (!visitNo || !resolvedIds) {
      return NextResponse.json({ success: false, error: "visitNo and technicianId(s) are required" }, { status: 400 })
    }

    const contract = await prisma.machineContract.findFirst({
      where: { id, companyId: user.companyId },
    })
    if (!contract) return NextResponse.json({ success: false, error: "Contract not found" }, { status: 404 })

    const pc = (contract.paidConfig as any) || {}
    const visits: any[] = Array.isArray(pc.scheduledVisits) ? [...pc.scheduledVisits] : []

    const idx = visits.findIndex((v: any) => v.visitNo === visitNo)
    if (idx === -1) return NextResponse.json({ success: false, error: "Visit not found" }, { status: 404 })

    const visitDate = visits[idx].date ? new Date(visits[idx].date) : null
    visits[idx] = { ...visits[idx], assignedTo: resolvedIds, assignedName: resolvedNames || null }

    await prisma.machineContract.update({
      where: { id },
      data: { paidConfig: { ...pc, scheduledVisits: visits } },
    })

    // Sync machine_assignments — one row per technician for this visit
    if (visitDate) {
      const techIds = resolvedIds.split(",").map((s: string) => s.trim()).filter(Boolean)
      const dateStr = visits[idx].date // "YYYY-MM-DD" string — use for exact DATE match

      // Remove old assignments for this visit date on this contract using DATE() to avoid timezone mismatch
      await prisma.$executeRawUnsafe(
        `DELETE FROM machine_assignments WHERE machineContractId = ? AND companyId = ? AND DATE(scheduledDate) = ?`,
        id, user.companyId, dateStr
      )

      if (techIds.length > 0) {
        await prisma.machineAssignment.createMany({
          data: techIds.map((tid: string) => ({
            companyId: user.companyId!,
            machineContractId: id,
            technicianId: tid,
            assignedById: user.id,
            scheduledDate: visitDate,
            dueDate: visitDate,
            status: "pending",
            purpose: "scheduled_visit",
          })),
        })
      }
    }

    // Notify only newly assigned workers
    try {
      const prevIds = (contract as any).paidConfig?.scheduledVisits
        ?.find((v: any) => v.visitNo === visitNo)?.assignedTo
        ? String((contract as any).paidConfig.scheduledVisits.find((v: any) => v.visitNo === visitNo).assignedTo)
            .split(",").map((s: string) => s.trim()).filter(Boolean)
        : []
      const newTechIds = resolvedIds.split(",").map((s: string) => s.trim()).filter(Boolean)
      const brandNew = newTechIds.filter((tid: string) => !prevIds.includes(tid))
      const visitLabel = visitNo || "Visit"
      const dateStr = visitDate ? visitDate.toLocaleDateString("en-IN") : "date not set"
      const clientName = (contract as any).clientName || (contract as any).machineNo
      const machineNo = (contract as any).machineNo || ""
      for (const workerId of brandNew) {
        await NotificationHelper.notifyUser(
          user.companyId!, workerId,
          `Service Visit Assigned — ${visitLabel}`,
          `You have been assigned to ${visitLabel} for "${clientName}" (${machineNo}). Scheduled date: ${dateStr}.`,
          "info", "/maintenance-flow/register",
          { contractId: id, visitNo }
        ).catch(() => {})
      }
    } catch (err) {
      console.error("Error sending assign-visit notification:", err)
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Assign visit PATCH error:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
