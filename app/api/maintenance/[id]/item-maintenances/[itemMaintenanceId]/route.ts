import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"
import { updateItemMaintenanceSchema } from "@/lib/validations/maintenance.validation"

// PUT: Update ItemMaintenance
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; itemMaintenanceId: string }> }
) {
  const { id, itemMaintenanceId } = await params
  return handleUpdate(request, id, itemMaintenanceId)
}

// POST: Update ItemMaintenance (alternative to PUT)
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; itemMaintenanceId: string }> }
) {
  const { id, itemMaintenanceId } = await params
  return handleUpdate(request, id, itemMaintenanceId)
}

async function handleUpdate(
  request: NextRequest,
  id: string,
  itemMaintenanceId: string
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }
    const body = await request.json()
    const validatedData = updateItemMaintenanceSchema.parse(body)

    // Verify maintenance record and item maintenance belong to company
    const maintenance = await prisma.maintenanceRecord.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!maintenance) {
      return NextResponse.json({ success: false, error: "Maintenance record not found" }, { status: 404 })
    }

    const itemMaintenance = await prisma.itemMaintenance.findFirst({
      where: {
        id: itemMaintenanceId,
        maintenanceRecordId: id,
        companyId: user.companyId,
      },
    })

    if (!itemMaintenance) {
      return NextResponse.json({ success: false, error: "Item maintenance not found" }, { status: 404 })
    }

    // Build update data object with only provided fields
    const updateData: any = {}
    if (validatedData.name !== undefined) updateData.name = validatedData.name
    if (validatedData.startDate !== undefined) updateData.startDate = new Date(validatedData.startDate)
    if (validatedData.endDate !== undefined) {
      updateData.endDate = validatedData.endDate ? new Date(validatedData.endDate) : null
    }
    if (validatedData.noEndDate !== undefined) updateData.noEndDate = validatedData.noEndDate
    if (validatedData.tasks !== undefined) {
      const tasksArray = typeof validatedData.tasks === 'string' 
        ? JSON.parse(validatedData.tasks) 
        : validatedData.tasks
      updateData.tasks = tasksArray ? JSON.parse(JSON.stringify(tasksArray)) : null
    }
    if (validatedData.status !== undefined) updateData.status = validatedData.status
    if (validatedData.priority !== undefined) updateData.priority = validatedData.priority || null
    if (validatedData.notes !== undefined) updateData.notes = validatedData.notes || null

    // Update ItemMaintenance
    const updated = await prisma.itemMaintenance.update({
      where: {
        id: itemMaintenanceId,
      },
      data: updateData,
    })

    return NextResponse.json({
      success: true,
      data: updated,
      message: "Item maintenance updated successfully",
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: "Validation error", details: error.issues },
        { status: 400 }
      )
    }
    console.error("Error updating item maintenance:", error)
    return NextResponse.json(
      { success: false, error: "Failed to update item maintenance" },
      { status: 500 }
    )
  }
}

// DELETE: Delete ItemMaintenance
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; itemMaintenanceId: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id, itemMaintenanceId } = await params

    // Verify maintenance record and item maintenance belong to company
    const maintenance = await prisma.maintenanceRecord.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!maintenance) {
      return NextResponse.json({ success: false, error: "Maintenance record not found" }, { status: 404 })
    }

    const itemMaintenance = await prisma.itemMaintenance.findFirst({
      where: {
        id: itemMaintenanceId,
        maintenanceRecordId: id,
        companyId: user.companyId,
      },
    })

    if (!itemMaintenance) {
      return NextResponse.json({ success: false, error: "Item maintenance not found" }, { status: 404 })
    }

    // Delete ItemMaintenance
    await prisma.itemMaintenance.delete({
      where: {
        id: itemMaintenanceId,
      },
    })

    return NextResponse.json({
      success: true,
      message: "Item maintenance deleted successfully",
    })
  } catch (error) {
    console.error("Error deleting item maintenance:", error)
    return NextResponse.json(
      { success: false, error: "Failed to delete item maintenance" },
      { status: 500 }
    )
  }
}

