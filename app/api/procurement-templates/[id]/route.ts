import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"

const updateTemplateSchema = z.object({
  name: z.string().min(1, "Template name is required").optional(),
  description: z.string().optional(),
  items: z
    .array(
      z.object({
        id: z.string().optional(),
        inventoryId: z.string().optional().nullable(),
        itemCategory: z.string(),
        itemName: z.string().min(1, "Item name is required"),
        defaultQuantity: z.number().int().min(0),
        unit: z.string(),
        notes: z.string().optional(),
        order: z.number().int().default(0),
      })
    )
    .optional(),
})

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

    const template = await prisma.procurementTemplate.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
      include: {
        items: {
          include: {
            inventory: {
              select: {
                id: true,
                quantity: true,
                supplierId: true,
                inventoryItemId: true,
                inventoryItem: {
                  select: {
                    id: true,
                    name: true,
                    category: true,
                    unit: true,
                  },
                },
              },
            },
          } as any,
          orderBy: {
            order: "asc",
          },
        },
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

    if (!template) {
      return NextResponse.json(
        { success: false, error: "Template not found" },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      data: template,
    })
  } catch (error) {
    console.error("Error fetching procurement template:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch procurement template" },
      { status: 500 }
    )
  }
}

export async function PUT(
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
    const validatedData = updateTemplateSchema.parse(body)

    // Check if template exists and belongs to company
    const existingTemplate = await prisma.procurementTemplate.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!existingTemplate) {
      return NextResponse.json(
        { success: false, error: "Template not found" },
        { status: 404 }
      )
    }

    // Update template
    const updateData: any = {}
    if (validatedData.name !== undefined) updateData.name = validatedData.name
    if (validatedData.description !== undefined) updateData.description = validatedData.description

    // If items are provided, update them
    if (validatedData.items) {
      // Delete existing items
      await prisma.procurementTemplateItem.deleteMany({
        where: {
          templateId: id,
        },
      })

      // Create new items
      updateData.items = {
        create: validatedData.items.map((item, index) => ({
          inventoryId: item.inventoryId || null,
          itemCategory: item.itemCategory,
          itemName: item.itemName,
          defaultQuantity: item.defaultQuantity,
          unit: item.unit,
          notes: item.notes,
          order: item.order || index,
        })),
      }
    }

    const template = await prisma.procurementTemplate.update({
      where: { id },
      data: updateData,
      include: {
        items: {
          include: {
            inventory: {
              select: {
                id: true,
                quantity: true,
                supplierId: true,
                inventoryItemId: true,
                inventoryItem: {
                  select: {
                    id: true,
                    name: true,
                    category: true,
                    unit: true,
                  },
                },
              },
            },
          } as any,
          orderBy: {
            order: "asc",
          },
        },
      },
    })

    return NextResponse.json({
      success: true,
      data: template,
      message: "Procurement template updated successfully",
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: "Validation error", details: error.errors },
        { status: 400 }
      )
    }
    console.error("Error updating procurement template:", error)
    return NextResponse.json(
      { success: false, error: "Failed to update procurement template" },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params

    // Check if template exists and belongs to company
    const template = await prisma.procurementTemplate.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!template) {
      return NextResponse.json(
        { success: false, error: "Template not found" },
        { status: 404 }
      )
    }

    await prisma.procurementTemplate.delete({
      where: { id },
    })

    return NextResponse.json({
      success: true,
      message: "Procurement template deleted successfully",
    })
  } catch (error) {
    console.error("Error deleting procurement template:", error)
    return NextResponse.json(
      { success: false, error: "Failed to delete procurement template" },
      { status: 500 }
    )
  }
}


// Server-compat: alias PUT as POST for proxies that block PUT
export { PUT as POST }
