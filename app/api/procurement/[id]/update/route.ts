import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"

const updateProcurementSchema = z.object({
  items: z.array(
    z.object({
      id: z.string().optional(), // Item ID for existing items
      inventoryItemId: z.string().optional().nullable(),
      itemCategory: z.string(),
      itemName: z.string().min(1, "Item name is required"),
      requiredQuantity: z.number().int().min(0),
      blockedQuantity: z.number().int().min(0).optional(), // User can specify, defaults to requiredQuantity, max = requiredQuantity
      unit: z.string(),
      notes: z.string().optional(),
    })
  ),
})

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
    const validatedData = updateProcurementSchema.parse(body)

    // Check if procurement exists and belongs to company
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

    // Store original status to check if it changed to completed
    const originalStatus = procurement.status

    // Get existing procurement items
    const existingItems = await (prisma as any).procurementItem.findMany({
      where: {
        procurementId: id,
        companyId: user.companyId,
      },
    })

    // Separate incoming items into: items with IDs (updates) and items without IDs (new)
    const itemsToUpdateById = new Map<string, typeof validatedData.items[0]>()
    const newItemsWithoutId: typeof validatedData.items = []

    for (const item of validatedData.items) {
      if (item.id) {
        itemsToUpdateById.set(item.id, item)
      } else {
        newItemsWithoutId.push(item)
      }
    }

    // Check for duplicate inventoryItemId in the incoming items (within same request)
    const inventoryItemIds = validatedData.items
      .map(item => item.inventoryItemId)
      .filter((id): id is string => id !== null && id !== undefined)
    
    const duplicateInventoryItemIds = inventoryItemIds.filter((id, index) => inventoryItemIds.indexOf(id) !== index)
    
    if (duplicateInventoryItemIds.length > 0) {
      // Find the item names for better error message
      const duplicateItems = validatedData.items.filter(item => 
        item.inventoryItemId && duplicateInventoryItemIds.includes(item.inventoryItemId)
      )
      const itemNames = [...new Set(duplicateItems.map(item => item.itemName))]
      
      return NextResponse.json(
        { 
          success: false, 
          error: `The following item${itemNames.length > 1 ? 's are' : ' is'} already added: ${itemNames.join(', ')}. Please remove the duplicate${itemNames.length > 1 ? 's' : ''} and try again.` 
        },
        { status: 400 }
      )
    }

    // Check for duplicate inventoryItemId with existing items in this procurement (excluding items being updated)
    const existingInventoryItemIds = existingItems
      .filter((item: any) => item.inventoryItemId && !itemsToUpdateById.has(item.id))
      .map((item: any) => item.inventoryItemId)
    
    const newItemsInventoryItemIds = newItemsWithoutId
      .map(item => item.inventoryItemId)
      .filter((id): id is string => id !== null && id !== undefined)
    
    const conflictingItems = newItemsInventoryItemIds.filter(id => existingInventoryItemIds.includes(id))
    
    if (conflictingItems.length > 0) {
      // Find the item names for better error message
      const conflictingItemNames = validatedData.items
        .filter(item => item.inventoryItemId && conflictingItems.includes(item.inventoryItemId))
        .map(item => item.itemName)
      const uniqueNames = [...new Set(conflictingItemNames)]
      
      return NextResponse.json(
        { 
          success: false, 
          error: `The following item${uniqueNames.length > 1 ? 's are' : ' is'} already in this procurement: ${uniqueNames.join(', ')}. Please edit the existing item instead of adding a duplicate.` 
        },
        { status: 400 }
      )
    }

    // Check for duplicate inventoryItemId across all procurements in the same project
    const allInventoryItemIdsToCheck = [
      ...inventoryItemIds,
      ...newItemsInventoryItemIds,
    ]
    
    if (allInventoryItemIdsToCheck.length > 0) {
      const existingProcurementItemsInProject = await prisma.procurementItem.findMany({
        where: {
          procurement: {
            projectId: procurement.projectId,
            companyId: user.companyId,
          },
          inventoryItemId: {
            in: allInventoryItemIdsToCheck,
          },
          procurementId: {
            not: id, // Exclude current procurement
          },
          // Exclude items being updated in current procurement
          id: {
            notIn: Array.from(itemsToUpdateById.keys()),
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
        const conflictingInventoryItemIds = existingProcurementItemsInProject.map((item: any) => item.inventoryItemId)
        const conflictingItemsInProject = validatedData.items.filter(item => 
          item.inventoryItemId && conflictingInventoryItemIds.includes(item.inventoryItemId)
        )
        const itemNames = [...new Set(conflictingItemsInProject.map(item => item.itemName))]
        
        // Get stage names for better error message
        const stageNames = existingProcurementItemsInProject
          .map((item: any) => item.procurement.stage?.name || item.procurement.stage?.title || 'Unknown Stage')
          .filter((name: string, index: number, arr: string[]) => arr.indexOf(name) === index)
        
        return NextResponse.json(
          { 
            success: false, 
            error: `The following item${itemNames.length > 1 ? 's are' : ' is'} already added in ${stageNames.length > 1 ? 'other stages' : 'another stage'} of this project: ${itemNames.join(', ')}. Each inventory item can only be added once per project.` 
          },
          { status: 400 }
        )
      }
    }

    // Find items that will be deleted (exist in DB but not in incoming list)
    // Only delete if explicitly removed - for now, we'll keep all existing items
    // unless they're being replaced by an update
    const itemsToDelete: any[] = []
    
    // If an existing item is not in the update list and not being replaced, keep it
    // Only delete if the user explicitly wants to remove it (not in this update)
    // For now, we preserve all existing items unless they're being updated

    // Restore inventory for deleted items (only if no stock-outs exist)
    for (const itemToDelete of itemsToDelete) {
      // Check if there are any stock-out items linked to this procurement item
      const stockOutItems = await (prisma as any).stockOutItem.findMany({
        where: {
          procurementItemId: itemToDelete.id,
          companyId: user.companyId,
        },
      })

      // Only restore inventory if:
      // 1. No stock-out items exist (meaning usedQuantity is from old procurement creation logic)
      // 2. usedQuantity > 0 (there's something to restore)
      // Release blockQty when deleting procurement item
      if (itemToDelete.inventoryItemId) {
        const blockedQtyToRelease = itemToDelete.blockedQuantity || itemToDelete.requiredQuantity || 0
        if (blockedQtyToRelease > 0) {
          try {
            // Get all inventory records for this inventoryItem
            const inventoryRecords = await prisma.inventory.findMany({
              where: {
                inventoryItemId: itemToDelete.inventoryItemId,
                companyId: user.companyId,
                isSoldOut: false,
              },
              orderBy: {
                blockQty: 'desc', // Prioritize records with more blockQty
              },
            })

            // Release blockQty from inventory records
            let remainingToRelease = blockedQtyToRelease
            for (const invRecord of inventoryRecords) {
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
          } catch (blockQtyError) {
            console.error("Error releasing blockQty for deleted item:", blockQtyError)
            // Continue with deletion even if blockQty update fails
          }
        }
      }
    }

    // Delete items that are not in the incoming list
    if (itemsToDelete.length > 0) {
      await (prisma as any).procurementItem.deleteMany({
        where: {
          id: { in: itemsToDelete.map((item: any) => item.id) },
        },
      })
    }

    // Process items: update existing or create new
    const itemsToCreate: any[] = []
    const itemsToUpdate: any[] = []

    // First, process items with IDs (updates)
    for (const [itemId, item] of itemsToUpdateById.entries()) {
      const existingItem = existingItems.find((existing: any) => existing.id === itemId)

      if (!existingItem) {
        // Item ID provided but not found - treat as new item
        console.warn(`Item with ID ${itemId} not found, creating as new item`)
        // Add to new items list
        newItemsWithoutId.push(item)
      } else {
        // Check if stock out exists for this procurement item
        // Calculate new values
        let availableQuantity = 0
        let inventoryItemId = item.inventoryItemId || null

        if (!inventoryItemId && item.itemName) {
          // Find by inventoryItem name and category
          const inventoryItem = await prisma.inventoryItem.findFirst({
            where: {
              companyId: user.companyId,
              name: item.itemName,
              category: item.itemCategory,
              status: 'active',
            },
          })

          if (inventoryItem) {
            inventoryItemId = inventoryItem.id
          }
        }

        // Calculate available quantity from inventory records (aggregated by inventoryItemId)
        if (inventoryItemId) {
          const inventoryRecords = await prisma.inventory.findMany({
            where: {
              inventoryItemId: inventoryItemId,
              companyId: user.companyId,
              isSoldOut: false,
            },
          })
          
          const totalQuantity = inventoryRecords.reduce((sum, inv) => sum + (inv.quantity || 0), 0)
          const totalBlockQty = inventoryRecords.reduce((sum, inv) => sum + (inv.blockQty || 0), 0)
          availableQuantity = Math.max(0, totalQuantity - totalBlockQty)
        }

        // blockedQuantity: Preserve existing blockedQuantity
        const blockedQuantity = existingItem.blockedQuantity || 0
        
        // Calculate quantity issued from stock outs
        const stockOutItems = await (prisma as any).stockOutItem.findMany({
          where: {
            procurementItemId: existingItem.id,
            companyId: user.companyId,
          },
        })
        const quantityIssued = stockOutItems.reduce(
          (sum: number, stockItem: any) => sum + (stockItem.quantity || 0),
          0
        )
     
        // Calculate remainingQuantity: requiredQuantity - (blockedQuantity + quantityIssued)
        // This accounts for both blocked and issued quantities
        const remainingQuantity = item.requiredQuantity - (blockedQuantity + quantityIssued)
        // Set item status: completed when we have enough (remainingQuantity = 0)
        const itemStatus = remainingQuantity <= 0 ? "completed" : "pending"

        // Don't update blockQty in inventory when updating existing items

        // Inventory is NOT deducted here - it will be deducted during stock-out creation

          itemsToUpdate.push({
            id: existingItem.id,
            data: {
              inventoryItemId,
              itemCategory: item.itemCategory,
              itemName: item.itemName,
              requiredQuantity: item.requiredQuantity,
              availableQuantity,
              remainingQuantity,
              blockedQuantity,
              // Only update blockedAt if blockedQuantity is being changed (for now, preserve existing or set if > 0)
              blockedAt: blockedQuantity > 0 ? (existingItem.blockedAt || new Date()) : null,
              unit: item.unit,
              notes: item.notes || "",
              status: itemStatus,
            },
          })
      }
    }

    // Then, process new items (without IDs)
    for (const item of newItemsWithoutId) {
      // New item - calculate values
      let availableQuantity = 0
      let inventoryItemId: string | null = item.inventoryItemId || null

      if (!inventoryItemId && item.itemName) {
        // Find by inventoryItem name and category
        const inventoryItem = await prisma.inventoryItem.findFirst({
          where: {
            companyId: user.companyId,
            name: item.itemName,
            category: item.itemCategory,
            status: 'active',
          },
        })

        if (inventoryItem) {
          inventoryItemId = inventoryItem.id
        }
      }

      // Calculate available quantity from inventory records (aggregated by inventoryItemId)
      if (inventoryItemId) {
        const inventoryRecords = await prisma.inventory.findMany({
          where: {
            inventoryItemId: inventoryItemId,
            companyId: user.companyId,
            isSoldOut: false,
          },
        })
        
        const totalQuantity = inventoryRecords.reduce((sum, inv) => sum + (inv.quantity || 0), 0)
        const totalBlockQty = inventoryRecords.reduce((sum, inv) => sum + (inv.blockQty || 0), 0)
        availableQuantity = Math.max(0, totalQuantity - totalBlockQty)
      }

      // blockedQuantity: Always set to 0 for new items
      const blockedQuantity = 0
      // New items have no issued quantity
      const quantityIssued = 0
      // Calculate remainingQuantity: requiredQuantity - (blockedQuantity + quantityIssued)
      // This accounts for both blocked and issued quantities
      const remainingQuantity = item.requiredQuantity - (blockedQuantity + quantityIssued)
      // Set item status: completed when we have enough (remainingQuantity = 0)
      const itemStatus = remainingQuantity <= 0 ? "completed" : "pending"

      // Don't update blockQty in inventory when adding new items during update

      itemsToCreate.push({
        inventoryItemId,
        itemCategory: item.itemCategory,
        itemName: item.itemName,
        requiredQuantity: item.requiredQuantity,
        availableQuantity,
        usedQuantity: 0, // Keep for backward compatibility but not used
        remainingQuantity,
        blockedQuantity,
        blockedAt: blockedQuantity > 0 ? new Date() : null, // Set timestamp when blocking
        unit: item.unit,
        notes: item.notes || "",
        status: itemStatus,
        companyId: user.companyId,
      })
    }

    // Update existing items
    await Promise.all(
      itemsToUpdate.map((item) =>
        (prisma as any).procurementItem.update({
          where: { id: item.id },
          data: item.data,
        })
      )
    )

    // Create new items
    if (itemsToCreate.length > 0) {
      await (prisma as any).procurementItem.createMany({
        data: itemsToCreate.map((item) => ({
          ...item,
          procurementId: id,
        })),
      })
    }

    // Get updated procurement with all items
    const updatedProcurement = await (prisma as any).procurement.findUnique({
      where: { id },
      include: {
        items: true,
        project: {
          select: {
            id: true,
            name: true,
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

    // Check if all items are completed (remaining quantity = 0) and update procurement status
    const allItemsCompleted = updatedProcurement?.items?.every(
      (item: any) => item.remainingQuantity === 0
    ) || false

    let finalProcurement = updatedProcurement
    if (allItemsCompleted) {
      finalProcurement = await (prisma as any).procurement.update({
        where: { id },
        data: { status: "completed" },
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

    } else {
      // If not all items are completed, ensure status is pending
      finalProcurement = await (prisma as any).procurement.update({
        where: { id },
        data: { status: "pending" },
        include: {
          items: true,
          project: {
            select: {
              id: true,
              name: true,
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
    }

    return NextResponse.json({
      success: true,
      data: finalProcurement,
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

