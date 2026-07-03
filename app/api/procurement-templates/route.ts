import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"

const createTemplateSchema = z.object({
  name: z.string().min(1, "Template name is required"),
  description: z.string().optional(),
  items: z.array(
    z.object({
      inventoryId: z.string().optional().nullable(),
      itemCategory: z.string(),
      itemName: z.string().min(1, "Item name is required"),
      defaultQuantity: z.number().int().min(0),
      unit: z.string(),
      notes: z.string().optional(),
      order: z.number().int().default(0),
    })
  ),
})

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const templates = await prisma.procurementTemplate.findMany({
      where: {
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
      orderBy: {
        createdAt: "desc",
      },
    })

    return NextResponse.json({
      success: true,
      data: templates,
    })
  } catch (error) {
    console.error("Error fetching procurement templates:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch procurement templates" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = createTemplateSchema.parse(body)

    const template = await prisma.procurementTemplate.create({
      data: {
        name: validatedData.name,
        description: validatedData.description,
        companyId: user.companyId,
        createdById: user.id,
        items: {
          create: validatedData.items.map((item, index) => ({
            inventoryId: item.inventoryId || null,
            itemCategory: item.itemCategory,
            itemName: item.itemName,
            defaultQuantity: item.defaultQuantity,
            unit: item.unit,
            notes: item.notes,
            order: item.order || index,
          })),
        },
      },
      include: {
        items: true,
      },
    })

    return NextResponse.json({
      success: true,
      data: template,
      message: "Procurement template created successfully",
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: "Validation error", details: error.errors },
        { status: 400 }
      )
    }
    console.error("Error creating procurement template:", error)
    return NextResponse.json(
      { success: false, error: "Failed to create procurement template" },
      { status: 500 }
    )
  }
}

