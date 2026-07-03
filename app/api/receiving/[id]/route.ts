import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"

const updateReceivingSchema = z.object({
  items: z
    .array(
      z.object({
        inventoryItemId: z.string().min(1, "Inventory item ID is required"),
        quantityReceived: z.number().min(0, "Quantity received must be non-negative"),
        condition: z.enum(["good", "damaged", "defective"]).default("good"),
        notes: z.string().optional(),
        serialNumbers: z.array(z.string()).optional(),
        unitPrice: z.number().optional(),
      }),
    )
    .min(1, "At least one item is required"),
  notes: z.string().optional(),
})

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = updateReceivingSchema.parse(body)

    // Verify receiving exists and belongs to user's company
    const receiving = await prisma.receiving.findFirst({
      where: {
        id: params.id,
        purchaseOrder: {
          companyId: user.companyId as any,
        },
      },
      include: {
        purchaseOrder: {
          include: {
            items: {
              include: {
                item: true,
              },
            },
            supplier: true,
          },
        },
        items: true,
      },
    })

    if (!receiving) {
      return NextResponse.json({ success: false, error: "Receiving record not found" }, { status: 404 })
    }

    // Update receiving record with items in a transaction
    const updatedReceiving = await prisma.$transaction(async (tx) => {
      // Delete existing receiving items
      await tx.receivingItem.deleteMany({
        where: { receivingId: params.id },
      })

      // Create new receiving items
      await tx.receivingItem.createMany({
        data: validatedData.items.map((item) => ({
          receivingId: params.id,
          inventoryItemId: item.inventoryItemId,
          quantityReceived: item.quantityReceived,
          condition: item.condition,
          notes: item.notes,
        })),
      })

      // Update receiving notes
      const updatedReceiving = await tx.receiving.update({
        where: { id: params.id },
        data: {
          notes: validatedData.notes,
          receivedDate: new Date(), // Update received date
        },
      })

      // Update purchase order item received quantities and create/update inventory records
      for (const item of validatedData.items) {
        const poItem = receiving.purchaseOrder.items.find((poi) => poi.itemId === item.inventoryItemId)
        if (poItem) {
          // Update purchase order item received quantity
          await tx.purchaseOrderItem.update({
            where: { id: poItem.id },
            data: {
              receivedQty: item.quantityReceived,
            },
          })

          const supplierId = receiving.purchaseOrder.supplierId
          const unitPrice = item.unitPrice ?? Number(poItem.unitPrice)
          const poId = receiving.purchaseOrderId

          // NEW LOGIC: Handle serial numbers
          if (item.serialNumbers && item.serialNumbers.length > 0) {
            // Multiple serial numbers - create one row per serial number
            for (const serialNumber of item.serialNumbers) {
              // Validate serial number is unique within company (excluding current receiving's inventory)
              const existingSerialNumber = await tx.inventory.findFirst({
                where: {
                  companyId: user.companyId as any,
                  serialNumber: serialNumber,
                  poId: { not: poId }, // Exclude inventory from this PO
                },
              })

              if (existingSerialNumber) {
                throw new Error(`Serial number already exists: ${serialNumber}`)
              }

              // Check if this serial number already exists for this PO
              const existingForPO = await tx.inventory.findFirst({
                where: {
                  companyId: user.companyId as any,
                  serialNumber: serialNumber,
                  poId: poId,
                },
              })

              if (!existingForPO) {
                // Create inventory record for each serial number
                await tx.inventory.create({
                  data: {
                    companyId: user.companyId as any,
                    inventoryItemId: item.inventoryItemId,
                    supplierId: supplierId,
                    poId: poId,
                    serialNumber: serialNumber,
                    quantity: 1, // Each serial number = 1 quantity
                    unitPrice: unitPrice,
                  },
                })
              }
            }
          } else {
            // No serial numbers - create single row with serialNumber = null
            const existingInventory = await tx.inventory.findFirst({
              where: {
                supplierId: supplierId,
                inventoryItemId: item.inventoryItemId,
                companyId: user.companyId as any,
                serialNumber: null, // Check for null serial number records
                poId: poId, // Same PO
              },
            })

            if (existingInventory) {
              // Update existing inventory quantity
              await tx.inventory.update({
                where: { id: existingInventory.id },
                data: {
                  quantity: item.quantityReceived,
                  unitPrice: unitPrice,
                  poId: poId,
                },
              })
            } else {
              // Create new inventory record
              await tx.inventory.create({
                data: {
                  companyId: user.companyId as any,
                  inventoryItemId: item.inventoryItemId,
                  supplierId: supplierId,
                  poId: poId,
                  serialNumber: null, // Explicitly set to null
                  quantity: item.quantityReceived,
                  unitPrice: unitPrice,
                },
              })
            }
          }
        }
      }

      // Update purchase order status if fully received
      const totalOrdered = receiving.purchaseOrder.items.reduce((sum, item) => sum + item.quantity, 0)
      const totalReceived = validatedData.items.reduce((sum, item) => sum + item.quantityReceived, 0)

      let newStatus = "sent"
      if (totalReceived >= totalOrdered) {
        newStatus = "delivered"
      } else if (totalReceived > 0) {
        newStatus = "partially_received"
      }

      await tx.purchaseOrder.update({
        where: { id: receiving.purchaseOrderId },
        data: { status: newStatus },
      })

      return updatedReceiving
    })

    return NextResponse.json({
      success: true,
      data: updatedReceiving,
      message: "Receiving record updated successfully",
    })
  } catch (error) {
    console.error("Update receiving error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.issues[0].message }, { status: 400 })
    }

    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

// Server-compat: alias PUT as POST for proxies that block PUT
export { PUT as POST }
