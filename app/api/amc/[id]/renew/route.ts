import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { logAmcHistory } from "@/lib/services/amc-history.service"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { id } = await params

    const existing = await prisma.amc.findFirst({
      where: { id, companyId: user.companyId },
      include: { client: { select: { id: true, name: true } } },
    })
    if (!existing) return NextResponse.json({ success: false, error: "AMC not found" }, { status: 404 })

    const body = await request.json()
    const { startDate, endDate, amount, currency, ...qDates } = body

    if (!startDate || !endDate) {
      return NextResponse.json({ success: false, error: "startDate and endDate are required" }, { status: 400 })
    }

    const performedByName = `${user.firstName} ${user.lastName}`.trim()
    const clientLabel = (existing as any).client?.name || existing.contactPerson || existing.contractNo

    // Log old quarter statuses into history before resetting
    await logAmcHistory({
      amcId: id,
      companyId: user.companyId,
      event: "renewed",
      fromStatus: existing.status ?? undefined,
      toStatus: "active",
      performedById: user.id,
      performedByName,
      metadata: {
        contractNo: existing.contractNo,
        clientName: clientLabel,
        previousStartDate: existing.startDate,
        previousEndDate: existing.endDate,
        newStartDate: startDate,
        newEndDate: endDate,
        previousQ1Status: (existing as any).q1Status,
        previousQ2Status: (existing as any).q2Status,
        previousQ3Status: (existing as any).q3Status,
        previousQ4Status: (existing as any).q4Status,
      },
      note: `AMC renewed. New period: ${startDate} to ${endDate}`,
    })

    // Update AMC — forcefully reset all quarter fields regardless of done status
    const updated = await prisma.amc.update({
      where: { id },
      data: {
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        ...(amount !== undefined ? { amount } : {}),
        ...(currency !== undefined ? { currency } : {}),
        status: "active",
        // Reset all quarters
        q1Status: "pending", q1Billing: null, q1BillingNotes: null, q1AssignedTo: null,
        q1CompletedAt: null, q1Parts: null, q1BeforePhotos: null, q1AfterPhotos: null,
        q1StartDate: qDates.q1StartDate ? new Date(qDates.q1StartDate) : null,
        q1EndDate:   qDates.q1EndDate   ? new Date(qDates.q1EndDate)   : null,
        q1ServicingDate: qDates.q1ServicingDate ? new Date(qDates.q1ServicingDate) : null,
        q2Status: "pending", q2Billing: null, q2BillingNotes: null, q2AssignedTo: null,
        q2CompletedAt: null, q2Parts: null, q2BeforePhotos: null, q2AfterPhotos: null,
        q2StartDate: qDates.q2StartDate ? new Date(qDates.q2StartDate) : null,
        q2EndDate:   qDates.q2EndDate   ? new Date(qDates.q2EndDate)   : null,
        q2ServicingDate: qDates.q2ServicingDate ? new Date(qDates.q2ServicingDate) : null,
        q3Status: "pending", q3Billing: null, q3BillingNotes: null, q3AssignedTo: null,
        q3CompletedAt: null, q3Parts: null, q3BeforePhotos: null, q3AfterPhotos: null,
        q3StartDate: qDates.q3StartDate ? new Date(qDates.q3StartDate) : null,
        q3EndDate:   qDates.q3EndDate   ? new Date(qDates.q3EndDate)   : null,
        q3ServicingDate: qDates.q3ServicingDate ? new Date(qDates.q3ServicingDate) : null,
        q4Status: "pending", q4Billing: null, q4BillingNotes: null, q4AssignedTo: null,
        q4CompletedAt: null, q4Parts: null, q4BeforePhotos: null, q4AfterPhotos: null,
        q4StartDate: qDates.q4StartDate ? new Date(qDates.q4StartDate) : null,
        q4EndDate:   qDates.q4EndDate   ? new Date(qDates.q4EndDate)   : null,
        q4ServicingDate: qDates.q4ServicingDate ? new Date(qDates.q4ServicingDate) : null,
      },
      include: {
        client: { select: { id: true, name: true, phone: true, email: true, address: true } },
        project: { select: { id: true, name: true } },
        machines: { select: { id: true, inventoryItemId: true, serialNumber: true, notes: true, inventoryItem: { select: { name: true, brand: true, model: true, capacity: true, unit: true } } } },
      },
    })

    return NextResponse.json({ success: true, data: updated })
  } catch (error: any) {
    console.error("Error renewing AMC:", error)
    return NextResponse.json({ success: false, error: error.message || "Failed to renew AMC" }, { status: 500 })
  }
}
