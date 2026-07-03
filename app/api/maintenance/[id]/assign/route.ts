import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { z } from "zod"
import { logMaintenanceHistory } from "@/lib/services/maintenance-history.service"

const assignWorkerSchema = z.object({
  assignedTo: z.union([z.string().min(1), z.array(z.string().min(1))]).optional(),
  userIds: z.array(z.string().min(1)).optional(),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    const { id } = await params
    
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = assignWorkerSchema.parse(body)

    // Resolve userIds — support both single assignedTo and multiple userIds
    const rawIds: string[] = validatedData.userIds?.length
      ? validatedData.userIds
      : validatedData.assignedTo
        ? (Array.isArray(validatedData.assignedTo) ? validatedData.assignedTo : [validatedData.assignedTo])
        : []

    if (rawIds.length === 0) {
      return NextResponse.json({ success: false, error: "At least one associate ID is required" }, { status: 400 })
    }

    // Check if maintenance record exists and belongs to user's company
    const existingMaintenance = await prisma.maintenanceRecord.findFirst({
      where: { id, companyId: user.companyId! },
      include: { project: { select: { name: true, projectManagerId: true } } },
    })

    if (!existingMaintenance) {
      return NextResponse.json({ success: false, error: "Maintenance record not found" }, { status: 404 })
    }

    // Verify all users belong to this company
    const workers = await prisma.user.findMany({
      where: { id: { in: rawIds }, companyId: user.companyId! },
      select: { id: true, firstName: true, lastName: true, email: true },
    })

    if (workers.length === 0) {
      return NextResponse.json({ success: false, error: "No valid associates found" }, { status: 404 })
    }

    const validIds = workers.map(w => w.id)
    const assignedToValue = validIds.join(",")

    // Update maintenance record with assigned workers
    const updatedMaintenance = await prisma.maintenanceRecord.update({
      where: { id },
      data: { assignedTo: assignedToValue },
      include: {
        project: { select: { name: true, clientName: true } },
        assignedUser: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    })

    // Log history
    await logMaintenanceHistory({
      maintenanceRecordId: id,
      companyId: user.companyId!,
      event: "assigned",
      performedById: user.id,
      performedByName: `${user.firstName} ${user.lastName}`.trim(),
      metadata: {
        oldAssigneeId: existingMaintenance.assignedTo,
        newAssigneeIds: assignedToValue,
        newAssigneeNames: workers.map(w => `${w.firstName} ${w.lastName}`.trim()).join(", "),
      },
    })

    // Send notification to each newly assigned worker
    const prevIds = existingMaintenance.assignedTo
      ? existingMaintenance.assignedTo.split(",").map(s => s.trim())
      : []

    try {
      await Promise.all(
        workers
          .filter(w => !prevIds.includes(w.id))
          .map(w =>
            NotificationHelper.notifyMaintenanceAction(
              { companyId: user.companyId!, userId: user.id, userRole: user.role },
              updatedMaintenance.id,
              updatedMaintenance.equipmentName,
              "scheduled",
              updatedMaintenance.scheduledDate ?? undefined,
              w.id
            )
          )
      )
    } catch (notificationError) {
      console.error("Error sending assignment notification:", notificationError)
    }

    return NextResponse.json({
      success: true,
      data: updatedMaintenance,
      message: `${workers.length} associate${workers.length !== 1 ? "s" : ""} assigned successfully`,
    })
  } catch (error) {
    console.error("Assign associate error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: error.issues[0].message },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}


