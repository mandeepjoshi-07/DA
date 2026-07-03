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

const addItemsSchema = z.object({
  items: z.array(
    z.object({
      inventoryItemId: z.string().optional().nullable(),
      itemCategory: z.string(),
      itemName: z.string().min(1, "Item name is required"),
      requiredQuantity: z.number().int().min(0),
      blockedQuantity: z.number().int().min(0).optional(),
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
    const validatedData = addItemsSchema.parse(body)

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

    // Get existing procurement items
    const existingItems = await (prisma as any).procurementItem.findMany({
      where: {
        procurementId: id,
        companyId: user.companyId,
      },
    })

    // Check for duplicate inventoryItemId in the incoming items array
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

    // Check for duplicate inventoryItemId with existing items in this procurement
    const existingInventoryItemIds = existingItems
      .map((item: any) => item.inventoryItemId)
      .filter((id:any): id is string => id !== null && id !== undefined)
    
    const newItemsInventoryItemIds = validatedData.items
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
    const existingProcurementItemsInProject = await prisma.procurementItem.findMany({
      where: {
        procurement: {
          projectId: procurement.projectId,
          companyId: user.companyId,
        },
        inventoryItemId: {
          in: newItemsInventoryItemIds,
        },
        procurementId: {
          not: id, // Exclude current procurement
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

    // Process items to create
    const itemsToCreate: any[] = []

    for (const item of validatedData.items) {
      let availableQuantity = 0
      let inventoryItemId: string | null = item.inventoryItemId || null

      // Try to find matching inventoryItem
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

      // Get blockedQuantity from request, default to 0
      // Validate: blockedQuantity cannot exceed requiredQuantity
      const requestedBlockedQuantity = item.blockedQuantity || 0
      const blockedQuantity = Math.min(requestedBlockedQuantity, item.requiredQuantity)
      
      // Calculate available quantity considering blocked and issued quantities
      const calculatedAvailableQuantity = await calculateAvailableQuantity(
        inventoryItemId,
        user.companyId as string
      )
      
      // Update availableQuantity with calculated value
      availableQuantity = calculatedAvailableQuantity
      
      // Calculate remaining quantity: requiredQuantity - (blockedQuantity + quantityIssued)
      // Note: quantityIssued will be 0 for new items, so remainingQuantity = requiredQuantity - blockedQuantity
      // But we still use the formula to be consistent
      const quantityIssued = 0 // New items have no issued quantity
      const remainingQuantity = item.requiredQuantity - (blockedQuantity + quantityIssued)
      
      // Set item status: completed when remainingQuantity <= 0
      const itemStatus = remainingQuantity <= 0 ? "completed" : "pending"

      // Don't update blockQty in inventory when adding new items (as per current pattern)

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

    // Create all items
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
      message: "Procurement items added successfully",
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: "Validation error", details: error.errors },
        { status: 400 }
      )
    }
    console.error("Error adding procurement items:", error)
    return NextResponse.json(
      { success: false, error: "Failed to add procurement items" },
      { status: 500 }
    )
  }
}

