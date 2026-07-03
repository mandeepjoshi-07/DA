import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"

// Helper function to calculate available quantity considering blocked and issued quantities
// Uses LIFO (Last In First Out) priority: Projects that blocked LATER see MORE available quantity
// Excludes blockQty from projects that blocked AFTER the current project
async function calculateAvailableQuantity(
  inventoryItemId: string | null,
  companyId: string,
  excludeProcurementItemId?: string
): Promise<number> {
  if (!inventoryItemId) {
    return 0
  }

  // Get all inventory records for this inventoryItem (non-sold-out)
  const inventoryRecords = await prisma.inventory.findMany({
    where: {
      inventoryItemId: inventoryItemId,
      companyId: companyId,
      isSoldOut: false,
    },
  })

  if (!inventoryRecords || inventoryRecords.length === 0) {
    return 0
  }

  // Aggregate quantities from all inventory records
  const totalQuantity = inventoryRecords.reduce((sum, inv) => sum + (inv.quantity || 0), 0)
  
  // Get all procurement items for this inventoryItemId that have blocked quantity
  const allProcurementItems = await (prisma as any).procurementItem.findMany({
    where: {
      inventoryItemId: inventoryItemId,
      companyId: companyId,
      blockedQuantity: { gt: 0 }, // Only items with blocked quantity
    },
    select: {
      id: true,
      blockedQuantity: true,
      blockedAt: true, // When this project blocked
    },
    orderBy: {
      blockedAt: 'asc', // Oldest first for reference
    },
  })

  // If excludeProcurementItemId is provided, calculate LIFO priority
  let effectiveBlockQty = 0
  if (excludeProcurementItemId) {
    // Get the current item's blockedAt timestamp
    const currentItem = allProcurementItems.find((item: any) => item.id === excludeProcurementItemId)
    
    if (currentItem && currentItem.blockedAt) {
      // LIFO: Sum blockQty from projects that blocked AFTER this project
      // Last project to block sees 0 blockQty (most available)
      // First project to block sees all later blocks (least available)
      effectiveBlockQty = allProcurementItems
        .filter((item: any) => 
          item.id !== excludeProcurementItemId &&
          item.blockedAt && 
          item.blockedAt > currentItem.blockedAt // Blocked AFTER current project
        )
        .reduce((sum: number, item: any) => sum + (item.blockedQuantity || 0), 0)
    } else {
      // No blockedAt timestamp or item not found, use total blockQty from inventory
      const totalBlockQty = inventoryRecords.reduce((sum, inv) => sum + (inv.blockQty || 0), 0)
      effectiveBlockQty = totalBlockQty
    }
  } else {
    // No excludeProcurementItemId, use total blockQty from inventory
    const totalBlockQty = inventoryRecords.reduce((sum, inv) => sum + (inv.blockQty || 0), 0)
    effectiveBlockQty = totalBlockQty
  }

  // Available = Total Quantity - Effective BlockQty (from projects that blocked AFTER current)
  return Math.max(0, totalQuantity - effectiveBlockQty)
}

const updateItemSchema = z.object({
  inventoryItemId: z.string().optional().nullable(),
  itemCategory: z.string(),
  itemName: z.string().min(1, "Item name is required"),
  requiredQuantity: z.number().int().min(0),
  blockedQuantity: z.number().int().min(0).optional(),
  unit: z.string(),
  notes: z.string().optional(),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; itemId: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id: procurementId, itemId } = await params
    const body = await request.json()
    const validatedData = updateItemSchema.parse(body)

    // Check if procurement exists and belongs to company
    const procurement = await prisma.procurement.findFirst({
      where: {
        id: procurementId,
        companyId: user.companyId,
      },
      include: {
        project: {
          select: {
            id: true,
            name: true,
            clientName: true,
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

    // Check if procurement item exists and belongs to company
    const existingItem = await (prisma as any).procurementItem.findFirst({
      where: {
        id: itemId,
        procurementId,
        companyId: user.companyId,
      },
    })

    if (!existingItem) {
      return NextResponse.json(
        { success: false, error: "Procurement item not found" },
        { status: 404 }
      )
    }

    // Store old values for proper blockQty calculation
    const oldRequiredQuantity = existingItem.requiredQuantity || 0
    const oldBlockedQuantity = existingItem.blockedQuantity || 0
    const oldInventoryItemId = existingItem.inventoryItemId

    // Get all existing items to check for duplicates in this procurement
    const existingItems = await (prisma as any).procurementItem.findMany({
      where: {
        procurementId,
        companyId: user.companyId,
      },
    })

    // Check for duplicate inventoryItemId with other items in this procurement (excluding current item)
    if (validatedData.inventoryItemId) {
      const conflictingItem = existingItems.find(
        (item: any) => item.id !== itemId && item.inventoryItemId === validatedData.inventoryItemId
      )

      if (conflictingItem) {
        return NextResponse.json(
          {
            success: false,
            error: `Item "${validatedData.itemName}" is already in this procurement. Please edit the existing item instead.`,
          },
          { status: 400 }
        )
      }

      // Check for duplicate inventoryItemId across all procurements in the same project
      // Only check if inventoryItemId is being changed
      if (validatedData.inventoryItemId !== oldInventoryItemId) {
        const existingProcurementItemsInProject = await prisma.procurementItem.findMany({
          where: {
            procurement: {
              projectId: procurement.projectId,
              companyId: user.companyId,
            },
            inventoryItemId: validatedData.inventoryItemId,
            id: {
              not: itemId, // Exclude current item
            },
          },
          include: {
            procurement: {
              select: {
                id: true,
                stage: {
                  select: {
                    name: true,
                    title: true,
                  },
                },
              },
            },
          },
        })

        if (existingProcurementItemsInProject.length > 0) {
          const stageNames = existingProcurementItemsInProject
            .map((item: any) => item.procurement.stage?.name || item.procurement.stage?.title || 'Unknown Stage')
            .filter((name: string, index: number, arr: string[]) => arr.indexOf(name) === index)
          
          return NextResponse.json(
            {
              success: false,
              error: `Item "${validatedData.itemName}" is already added in ${stageNames.length > 1 ? 'other stages' : 'another stage'} of this project. Each inventory item can only be added once per project.`,
            },
            { status: 400 }
          )
        }
      }
    }

    // Find or match inventoryItem
    let availableQuantity = 0
    let inventoryItemId: string | null = validatedData.inventoryItemId || null

    if (!inventoryItemId && validatedData.itemName) {
      // Find by inventoryItem name and category
      const inventoryItem = await prisma.inventoryItem.findFirst({
        where: {
          companyId: user.companyId,
          name: validatedData.itemName,
          category: validatedData.itemCategory,
          status: 'active',
        },
      })

      if (inventoryItem) {
        inventoryItemId = inventoryItem.id
      }
    }

    // Use blockedQuantity from request body if provided, otherwise keep old value
    // Validate: blockedQuantity cannot exceed requiredQuantity
    const requestedBlockedQuantity = validatedData.blockedQuantity !== undefined 
      ? validatedData.blockedQuantity 
      : oldBlockedQuantity
    const blockedQuantity = Math.min(requestedBlockedQuantity, validatedData.requiredQuantity)
    
    // If inventoryItemId changed, reset blockedQuantity to 0
    let finalBlockedQuantity = blockedQuantity
    if (oldInventoryItemId !== inventoryItemId) {
      finalBlockedQuantity = 0
    }

    // Calculate available quantity considering blocked and issued quantities
    const calculatedAvailableQuantity = await calculateAvailableQuantity(
      inventoryItemId,
      user.companyId as string,
      itemId
    )

    // Update availableQuantity with calculated value
    availableQuantity = calculatedAvailableQuantity

    // Calculate quantity issued from stock outs
    const stockOutItems = await (prisma as any).stockOutItem.findMany({
      where: {
        procurementItemId: itemId,
        companyId: user.companyId,
      },
    })
    const quantityIssued = stockOutItems.reduce(
      (sum: number, stockItem: any) => sum + (stockItem.quantity || 0),
      0
    )

    // Calculate remaining quantity: requiredQuantity - (blockedQuantity + quantityIssued)
    // This accounts for both blocked and issued quantities
    const remainingQuantity = validatedData.requiredQuantity - (finalBlockedQuantity + quantityIssued)

    // Set item status: completed when remainingQuantity <= 0
    const itemStatus = remainingQuantity <= 0 ? "completed" : "pending"

    // Handle blockQty updates in inventory records
    if (inventoryItemId) {
      try {
        // Get all inventory records for this inventoryItem (non-sold-out)
        const inventoryRecords = await prisma.inventory.findMany({
          where: {
            inventoryItemId: inventoryItemId,
            companyId: user.companyId as string,
            isSoldOut: false,
          },
          orderBy: {
            quantity: 'desc', // Prioritize records with more quantity for increment
          },
        })

        if (inventoryRecords.length > 0) {
          // If inventoryItemId changed, release old blockQty from old inventory records
          if (oldInventoryItemId && oldInventoryItemId !== inventoryItemId && oldBlockedQuantity > 0) {
            const oldInventoryRecords = await prisma.inventory.findMany({
              where: {
                inventoryItemId: oldInventoryItemId,
                companyId: user.companyId as string,
                isSoldOut: false,
              },
              orderBy: {
                blockQty: 'desc', // Prioritize records with more blockQty for release
              },
            })

            // Release blockQty from old inventory records
            let remainingToRelease = oldBlockedQuantity
            for (const invRecord of oldInventoryRecords) {
              if (remainingToRelease <= 0) break
              
              const toRelease = Math.min(remainingToRelease, invRecord.blockQty)
              
              if (toRelease > 0) {
                await prisma.inventory.update({
                  where: { id: invRecord.id },
                  data: { blockQty: { decrement: toRelease } },
                })
                remainingToRelease -= toRelease
              }
            }
          }

          // Calculate the difference between new and old blockedQuantity
          const qtyDifference = finalBlockedQuantity - oldBlockedQuantity

          if (qtyDifference !== 0) {
            if (qtyDifference > 0) {
              // Increase blockQty - distribute across inventory records
              let remainingToBlock = qtyDifference
              for (const invRecord of inventoryRecords) {
                if (remainingToBlock <= 0) break
                
                const availableToBlock = invRecord.quantity - invRecord.blockQty
                const toBlock = Math.min(remainingToBlock, availableToBlock)
                
                if (toBlock > 0) {
                  await prisma.inventory.update({
                    where: { id: invRecord.id },
                    data: { blockQty: { increment: toBlock } },
                  })
                  remainingToBlock -= toBlock
                }
              }
            } else {
              // Decrease blockQty - release from inventory records
              // Reorder by blockQty desc for better release distribution
              const recordsForRelease = [...inventoryRecords].sort((a, b) => (b.blockQty || 0) - (a.blockQty || 0))
              
              let remainingToRelease = Math.abs(qtyDifference)
              for (const invRecord of recordsForRelease) {
                if (remainingToRelease <= 0) break
                
                const toRelease = Math.min(remainingToRelease, invRecord.blockQty)
                
                if (toRelease > 0) {
                  await prisma.inventory.update({
                    where: { id: invRecord.id },
                    data: { blockQty: { decrement: toRelease } },
                  })
                  remainingToRelease -= toRelease
                }
              }
            }
          }
        }
      } catch (blockQtyError) {
        console.error("Error updating blockQty in inventory records:", blockQtyError)
        // Continue with update even if blockQty update fails
      }
    } else if (oldInventoryItemId && oldBlockedQuantity > 0) {
      // If inventoryItemId is removed, release old blockQty
      try {
        const oldInventoryRecords = await prisma.inventory.findMany({
          where: {
            inventoryItemId: oldInventoryItemId,
            companyId: user.companyId as string,
            isSoldOut: false,
          },
          orderBy: {
            blockQty: 'desc',
          },
        })

        let remainingToRelease = oldBlockedQuantity
        for (const invRecord of oldInventoryRecords) {
          if (remainingToRelease <= 0) break
          
          const toRelease = Math.min(remainingToRelease, invRecord.blockQty)
          
          if (toRelease > 0) {
            await prisma.inventory.update({
              where: { id: invRecord.id },
              data: { blockQty: { decrement: toRelease } },
            })
            remainingToRelease -= toRelease
          }
        }
      } catch (releaseError) {
        console.error("Error releasing blockQty:", releaseError)
      }
    }

    // Update the procurement item
    await (prisma as any).procurementItem.update({
      where: { id: itemId },
      data: {
        inventoryItemId,
        itemCategory: validatedData.itemCategory,
        itemName: validatedData.itemName,
        requiredQuantity: validatedData.requiredQuantity,
        availableQuantity,
        remainingQuantity,
        blockedQuantity: finalBlockedQuantity,
        blockedAt: finalBlockedQuantity > 0 ? new Date() : null, // Update timestamp when blocking
        unit: validatedData.unit,
        notes: validatedData.notes || "",
        status: itemStatus,
      },
    })

    // Get updated procurement with all items
    const updatedProcurement = await (prisma as any).procurement.findUnique({
      where: { id: procurementId },
      include: {
        items: true,
        project: {
          select: {
            id: true,
            name: true,
            clientName: true,
          },
        },
        stage: {
          select: {
            id: true,
            title: true,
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

    return NextResponse.json({
      success: true,
      data: updatedProcurement,
      message: "Procurement item updated successfully",
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: "Validation error", details: error.errors },
        { status: 400 }
      )
    }
    console.error("Error updating procurement item:", error)
    return NextResponse.json(
      { success: false, error: "Failed to update procurement item" },
      { status: 500 }
    )
  }
}

