import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"
import { itemMaintenanceSchema } from "@/lib/validations/maintenance.validation"

// GET: Fetch all ItemMaintenances for a maintenance record
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params

    // Verify maintenance record belongs to company
    const maintenance = await prisma.maintenanceRecord.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!maintenance) {
      return NextResponse.json({ success: false, error: "Maintenance record not found" }, { status: 404 })
    }

    // Fetch all ItemMaintenances for this maintenance record
    const itemMaintenances = await prisma.itemMaintenance.findMany({
      where: {
        maintenanceRecordId: id,
        companyId: user.companyId,
      },
      orderBy: {
        startDate: "asc",
      },
    })

    return NextResponse.json({
      success: true,
      data: itemMaintenances,
    })
  } catch (error) {
    console.error("Error fetching item maintenances:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch item maintenances" },
      { status: 500 }
    )
  }
}

// POST: Create new ItemMaintenance
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const validatedData = itemMaintenanceSchema.parse(body)

    // Verify maintenance record belongs to company
    const maintenance = await prisma.maintenanceRecord.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!maintenance) {
      return NextResponse.json({ success: false, error: "Maintenance record not found" }, { status: 404 })
    }

    // Create ItemMaintenance
    const itemMaintenance = await prisma.itemMaintenance.create({
      data: {
        name: validatedData.name,
        startDate: new Date(validatedData.startDate),
        endDate: validatedData.endDate ? new Date(validatedData.endDate) : null,
        noEndDate: validatedData.noEndDate,
        tasks: validatedData.tasks ? JSON.parse(JSON.stringify(validatedData.tasks)) : null,
        status: validatedData.status,
        priority: validatedData.priority || null,
        notes: validatedData.notes || null,
        maintenanceRecordId: id,
        companyId: user.companyId,
      },
    })

    return NextResponse.json({
      success: true,
      data: itemMaintenance,
      message: "Item maintenance created successfully",
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: "Validation error", details: error.issues },
        { status: 400 }
      )
    }
    console.error("Error creating item maintenance:", error)
    return NextResponse.json(
      { success: false, error: "Failed to create item maintenance" },
      { status: 500 }
    )
  }
}

