import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { updateMaintenanceTemplateSchema } from "@/lib/validations/maintenance-template.validation"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params

    const template = await prisma.maintenanceTemplate.findFirst({
      where: {
        id,
        OR: [
          { companyId: user.companyId }, // Company-specific templates
          { companyId: null }, // Master templates (shared across all companies)
        ],
      },
      include: {
        creator: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        _count: {
          select: {
            inventoryItems: true,
            maintenanceRecords: true,
          },
        },
      },
    })

    if (!template) {
      return NextResponse.json({ success: false, error: "Maintenance template not found" }, { status: 404 })
    }

    return NextResponse.json({
      success: true,
      data: template,
    })
  } catch (error) {
    console.error("Get maintenance template error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  return handleUpdate(request, id)
}

// POST: Update Maintenance Template (alternative to PUT)
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  return handleUpdate(request, id)
}

async function handleUpdate(
  request: NextRequest,
  id: string
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }
    const body = await request.json()
    const validatedData = updateMaintenanceTemplateSchema.parse(body)

    // Check if template exists and belongs to company (cannot edit master templates)
    const existingTemplate = await prisma.maintenanceTemplate.findFirst({
      where: {
        id,
        companyId: user.companyId, // Only allow editing company-specific templates, not master templates
      },
    })

    if (!existingTemplate) {
      return NextResponse.json({ success: false, error: "Maintenance template not found or you cannot edit master templates" }, { status: 404 })
    }

    // Validate frequencyDays for custom frequency
    if (validatedData.frequency === "custom" && (!validatedData.frequencyDays || validatedData.frequencyDays <= 0)) {
      return NextResponse.json(
        { success: false, error: "Frequency days is required when frequency is 'custom'" },
        { status: 400 }
      )
    }

    const template = await prisma.maintenanceTemplate.update({
      where: { id },
      data: validatedData,
      include: {
        creator: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    })

    return NextResponse.json({
      success: true,
      data: template,
      message: "Maintenance template updated successfully",
    })
  } catch (error: any) {
    console.error("Update maintenance template error:", error)

    if (error.name === "ZodError") {
      return NextResponse.json({ success: false, error: error.issues[0].message }, { status: 400 })
    }

    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params

    // Check if template exists and belongs to company (cannot delete master templates)
    const existingTemplate = await prisma.maintenanceTemplate.findFirst({
      where: {
        id,
        companyId: user.companyId, // Only allow deleting company-specific templates, not master templates
      },
      include: {
        _count: {
          select: {
            inventoryItems: true,
          },
        },
      },
    })

    if (!existingTemplate) {
      return NextResponse.json({ success: false, error: "Maintenance template not found" }, { status: 404 })
    }

    // Check if template is being used by any inventory items
    if (existingTemplate._count.inventoryItems > 0) {
      return NextResponse.json(
        {
          success: false,
          error: `Cannot delete template. It is being used by ${existingTemplate._count.inventoryItems} inventory item(s)`,
        },
        { status: 400 }
      )
    }

    await prisma.maintenanceTemplate.delete({
      where: { id },
    })

    return NextResponse.json({
      success: true,
      message: "Maintenance template deleted successfully",
    })
  } catch (error) {
    console.error("Delete maintenance template error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

