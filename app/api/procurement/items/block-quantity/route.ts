import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"

const updateBlockQuantitySchema = z.object({
  updates: z.array(
    z.object({
      procurementItemId: z.string(),
      blockedQuantity: z.number().int().min(0),
    })
  ),
})

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = updateBlockQuantitySchema.parse(body)

    // Use transaction to ensure atomicity
    const result = await prisma.$transaction(async (tx) => {
      const updates = []
      const inventoryBlockQtyChanges = new Map<string, number>() // Map of inventoryId to total change

      // Validate and prepare updates
      for (const update of validatedData.updates) {
        // Fetch procurement item with inventory info
        const procurementItem = await (tx as any).procurementItem.findFirst({
          where: {
            id: update.procurementItemId,
            companyId: user.companyId,
          },
          include: {
            procurement: {
              include: {
                project: {
                  select: {
                    name: true,
                  },
                },
              },
            },
          },
        })

        if (!procurementItem) {
          throw new Error(
            `Procurement item not found: ${update.procurementItemId}`
          )
        }

        // Check if stock out exists
        const stockOutItems = await (tx as any).stockOutItem.findMany({
          where: {
            procurementItemId: update.procurementItemId,
            companyId: user.companyId,
          },
        })
        const quantityIssued = stockOutItems.reduce(
          (sum: number, item: any) => sum + (item.quantity || 0),
          0
        )

        // Validation: blockQty cannot be less than quantityIssued
        if (update.blockedQuantity < quantityIssued) {
          throw new Error(
            `Cannot set blocked quantity (${update.blockedQuantity}) less than quantity issued (${quantityIssued}) for project "${procurementItem.procurement.project.name}"`
          )
        }

        // Get inventory record to check available quantity
        // Blocked quantity is based on the specific inventory record (inventoryId)
        if (procurementItem.inventoryId) {
          const inventoryRecord = await tx.inventory.findFirst({
            where: {
              id: procurementItem.inventoryId,
              companyId: user.companyId as string,
            },
          })

          if (!inventoryRecord) {
            throw new Error(`Inventory record not found: ${procurementItem.inventoryId}`)
          }

          // Get quantities for this specific inventory record
          const totalQuantity = inventoryRecord.quantity || 0
          const currentBlockQty = (inventoryRecord as any).blockQty || 0
          const currentItemBlockQty = procurementItem.blockedQuantity || 0
          const newItemBlockQty = update.blockedQuantity

          // If sold out, available quantity is 0
          const availableQuantity = inventoryRecord.isSoldOut 
            ? 0 
            : Math.max(0, totalQuantity - currentBlockQty)

          // Validation: blocked quantity cannot exceed requiredQuantity - quantityIssued
          // User can block more than available qty, but not more than required - issued
          const quantityIssued = procurementItem.quantityIssued || 0
          const requiredQuantity = procurementItem.requiredQuantity || 0
          const maxAllowedBlockQty = Math.max(0, requiredQuantity - quantityIssued)

          if (update.blockedQuantity > maxAllowedBlockQty) {
            throw new Error(
              `Cannot set blocked quantity (${update.blockedQuantity}) greater than Required Qty - Issued Qty (${maxAllowedBlockQty}) for project "${procurementItem.procurement.project.name}". Required: ${requiredQuantity}, Issued: ${quantityIssued} ${procurementItem.unit || ""}`
            )
          }

          // Calculate the difference for this item
          const blockQtyDifference = newItemBlockQty - currentItemBlockQty

          // Track inventory blockQty changes per inventoryId
          // Each inventory record's blockQty will be updated separately
          if (procurementItem.inventoryId) {
            const currentChange = inventoryBlockQtyChanges.get(procurementItem.inventoryId) || 0
            inventoryBlockQtyChanges.set(
              procurementItem.inventoryId,
              currentChange + blockQtyDifference
            )
          }
        } else {
          throw new Error(
            `Procurement item ${update.procurementItemId} does not have an inventoryId. Cannot block quantity without inventory record.`
          )
        }

        // Prepare update
        // Recalculate remainingQuantity: requiredQuantity - (blockedQuantity + quantityIssued)
        // This accounts for both blocked and issued quantities
        const remainingQuantity = procurementItem.requiredQuantity - (update.blockedQuantity + quantityIssued)
        updates.push({
          id: update.procurementItemId,
          blockedQuantity: update.blockedQuantity,
          blockedAt: update.blockedQuantity > 0 ? new Date() : null, // Update timestamp when blocking
          remainingQuantity,
          // Update status based on remainingQuantity
          status: remainingQuantity <= 0 ? "completed" : "pending",
        })
      }

      // Update all procurement items
      await Promise.all(
        updates.map((update) =>
          (tx as any).procurementItem.update({
            where: { id: update.id },
            data: {
              blockedQuantity: update.blockedQuantity,
              blockedAt: update.blockedAt, // Set timestamp when blocking
              remainingQuantity: update.remainingQuantity,
              status: update.status,
            },
          })
        )
      )

      // Update inventory blockQty for each affected inventory record (inventoryId)
      // Each inventory record's blockQty is updated based on the changes from procurement items linked to it
      for (const [inventoryId, totalChange] of inventoryBlockQtyChanges.entries()) {
        if (totalChange !== 0) {
          if (totalChange > 0) {
            await tx.inventory.update({
              where: {
                id: inventoryId,
                companyId: user.companyId as string,
              },
              data: {
                blockQty: { increment: totalChange },
              } as any,
            })
          } else {
            await tx.inventory.update({
              where: {
                id: inventoryId,
                companyId: user.companyId as string,
              },
              data: {
                blockQty: { decrement: Math.abs(totalChange) },
              } as any,
            })
          }
        }
      }

      return { success: true, updatedCount: updates.length }
    })

    return NextResponse.json({
      success: true,
      message: `Successfully updated ${result.updatedCount} procurement item(s)`,
      data: result,
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: "Validation error", details: error.errors },
        { status: 400 }
      )
    }

    console.error("Error updating blocked quantities:", error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to update blocked quantities",
      },
      { status: 400 }
    )
  }
}

