import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"

const updateProcurementSchema = z.object({
  status: z.enum(["pending", "completed"]).optional(),
  items: z
    .array(
      z.object({
        id: z.string().optional(),
        inventoryId: z.string().optional().nullable(),
        itemCategory: z.string(),
        itemName: z.string().min(1, "Item name is required"),
        requiredQuantity: z.number().int().min(0),
        unit: z.string(),
        notes: z.string().optional(),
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

    const procurement = await prisma.procurement.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
      include: {
        project: {
          select: {
            id: true,
            name: true,
            status: true,
          },
        },
        stage: {
          select: {
            id: true,
            name: true,
            title: true,
          },
        },
        items: {
          include: {
            inventory: {
              select: {
                id: true,
                name: true,
                category: true,
                quantity: true,
                unit: true,
              },
            },
          } as any,
          orderBy: {
            createdAt: "asc",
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

    if (!procurement) {
      return NextResponse.json(
        { success: false, error: "Procurement not found" },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      data: procurement,
    })
  } catch (error) {
    console.error("Error fetching procurement:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch procurement" },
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
    const validatedData = updateProcurementSchema.parse(body)

    // Check if procurement exists and belongs to company
    const existingProcurement = await prisma.procurement.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!existingProcurement) {
      return NextResponse.json(
        { success: false, error: "Procurement not found" },
        { status: 404 }
      )
    }

    const updateData: any = {}
    if (validatedData.status !== undefined) {
      updateData.status = validatedData.status
    }

    // If items are provided, update them
    if (validatedData.items) {
      // Note: blockedQuantity is automatically released when items are deleted
      // because blockedQuantity is calculated dynamically from ProcurementItem.blockedQuantity
      // for pending procurements. Once items are deleted, they will no longer be included
      // in the blockedQuantity calculation, effectively releasing the blocked inventory.
      
      // Delete existing items
      await prisma.procurementItem.deleteMany({
        where: {
          procurementId: id,
        },
      })

      // Create new items
      updateData.items = {
        create: await Promise.all(
          validatedData.items.map(async (item) => {
            let availableQuantity = 0
            let blockedQuantity = 0
            let inventoryId = item.inventoryId || null

            // Try to find matching inventory record
            if (!inventoryId && item.itemName) {
              const inventoryRecord = await prisma.inventory.findFirst({
                where: {
                  companyId: user.companyId as any,
                  name: item.itemName,
                  category: item.itemCategory,
                },
              })

              if (inventoryRecord) {
                inventoryId = inventoryRecord.id
                availableQuantity = inventoryRecord.quantity || 0

                // Calculate blocked quantity from other pending procurements
                const otherBlockedItems = await prisma.procurementItem.findMany({
                  where: {
                    inventoryId: inventoryRecord.id as any,
                    procurement: {
                      status: "pending",
                      id: { not: id },
                    },
                    companyId: user.companyId as any,
                  },
                })

                blockedQuantity = otherBlockedItems.reduce(
                  (sum, blockedItem) => sum + blockedItem.blockedQuantity,
                  0
                )
              }
            } else if (inventoryId) {
              const inventoryRecord = await prisma.inventory.findFirst({
                where: {
                  id: inventoryId,
                  companyId: user.companyId as any,
                },
              })

              if (inventoryRecord) {
                availableQuantity = inventoryRecord.quantity || 0

                // Calculate blocked quantity from other pending procurements
                const otherBlockedItems = await prisma.procurementItem.findMany({
                  where: {
                    inventoryId: inventoryRecord.id as any,
                    procurement: {
                      status: "pending",
                      id: { not: id },
                    },
                    companyId: user.companyId as any,
                  },
                })

                blockedQuantity = otherBlockedItems.reduce(
                  (sum, blockedItem) => sum + blockedItem.blockedQuantity,
                  0
                )
              }
            }

            const remainingQuantity = availableQuantity - blockedQuantity - item.requiredQuantity

            return {
              inventoryId,
              itemCategory: item.itemCategory,
              itemName: item.itemName,
              requiredQuantity: item.requiredQuantity,
              availableQuantity,
              usedQuantity: 0,
              remainingQuantity,
              blockedQuantity: 0, // Will be set when blocking is done
              unit: item.unit,
              notes: item.notes,
              status: "pending",
              companyId: user.companyId,
            }
          })
        ),
      }
    }

    const procurement = await prisma.procurement.update({
      where: { id },
      data: updateData,
      include: {
        items: {
          include: {
            inventory: {
              select: {
                id: true,
                name: true,
                category: true,
                quantity: true,
                unit: true,
              },
            },
          } as any,
        },
      },
    })

    return NextResponse.json({
      success: true,
      data: procurement,
      message: "Procurement updated successfully",
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: "Validation error", details: error.errors },
        { status: 400 }
      )
    }
    console.error("Error updating procurement:", error)
    return NextResponse.json(
      { success: false, error: "Failed to update procurement" },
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

    // Check if procurement exists and belongs to company
    const procurement = await prisma.procurement.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!procurement) {
      return NextResponse.json(
        { success: false, error: "Procurement not found" },
        { status: 404 }
      )
    }

    await prisma.procurement.delete({
      where: { id },
    })

    return NextResponse.json({
      success: true,
      message: "Procurement deleted successfully",
    })
  } catch (error) {
    console.error("Error deleting procurement:", error)
    return NextResponse.json(
      { success: false, error: "Failed to delete procurement" },
      { status: 500 }
    )
  }
}


// Server-compat: alias PUT as POST for proxies that block PUT
export { PUT as POST }
