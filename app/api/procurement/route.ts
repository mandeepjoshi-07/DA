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
  excludeProcurementItemId?: string,
  excludeProjectId?: string // Add projectId parameter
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
      // If excludeProjectId is provided, exclude that project's procurement items
      ...(excludeProjectId ? {
        procurement: {
          projectId: { not: excludeProjectId },
        },
      } : {}),
    },
    select: {
      id: true,
      blockedQuantity: true,
      blockedAt: true, // When this project blocked
      procurement: {
        select: {
          projectId: true,
        },
      },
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
      // No blockedAt timestamp or item not found, use total procurement blockedQuantity
      effectiveBlockQty = allProcurementItems.reduce(
        (sum: number, item: any) => sum + (item.blockedQuantity || 0),
        0
      )
    }
  } else {
    // No excludeProcurementItemId, use total procurement blockedQuantity
    effectiveBlockQty = allProcurementItems.reduce(
      (sum: number, item: any) => sum + (item.blockedQuantity || 0),
      0
    )
  }

  // Available = Total Quantity - Effective BlockQty (from procurement items, excluding current project if provided)
  return Math.max(0, totalQuantity - effectiveBlockQty)
}

const createProcurementSchema = z.object({
  projectId: z.string(),
  stageId: z.string(),
  items: z.array(
    z.object({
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

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const projectId = searchParams.get("projectId")
    const stageId = searchParams.get("stageId")
    const status = searchParams.get("status")

    const where: any = {
      companyId: user.companyId,
    }

    if (projectId) {
      where.projectId = projectId
    }

    if (stageId) {
      where.stageId = stageId
    }

    if (status) {
      where.status = status
    }

    const procurements = await prisma.procurement.findMany({
      where,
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
            inventoryItem: {
              select: {
                id: true,
                name: true,
                category: true,
                unit: true,
              },
            },
          } as any,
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

    // Get all procurement item IDs to fetch quantityIssued in batch
    const allProcurementItemIds = procurements.flatMap((procurement: any) => 
      procurement.items.map((item: any) => item.id)
    )
    
    // Calculate quantityIssued for all procurement items from stock outs
    const stockOutItemsMap = new Map<string, number>() // Map of procurementItemId to quantityIssued
    
    if (allProcurementItemIds.length > 0) {
      const stockOutItems = await (prisma as any).stockOutItem.findMany({
        where: {
          procurementItemId: { in: allProcurementItemIds },
          companyId: user.companyId,
        },
        select: {
          procurementItemId: true,
          quantity: true,
        },
      })
      
      // Sum up quantityIssued for each procurement item
      stockOutItems.forEach((stockItem: any) => {
        const currentQuantity = stockOutItemsMap.get(stockItem.procurementItemId) || 0
        stockOutItemsMap.set(stockItem.procurementItemId, currentQuantity + stockItem.quantity)
      })
    }

    // Recalculate availableQuantity and remainingQuantity for each item based on actual inventory data
    const procurementsWithRecalculatedQuantities = await Promise.all(
      procurements.map(async (procurement: any) => {
        const itemsWithRecalculatedQuantities = await Promise.all(
          procurement.items.map(async (item: any) => {
            const quantityIssued = stockOutItemsMap.get(item.id) || 0

            // Calculate available quantity considering blocked and issued quantities
            // Pass projectId to exclude current project's blocked quantities
            const availableQuantity = await calculateAvailableQuantity(
              item.inventoryItemId,
              user.companyId as string,
              item.id, // Exclude current item from blocked calculation
              projectId || undefined // Exclude current project's blocked quantities
            )

            // Recalculate remainingQuantity: requiredQuantity - (blockedQuantity + quantityIssued)
            // This accounts for both blocked and issued quantities
            const remainingQuantity = item.requiredQuantity - ((item.blockedQuantity || 0) + quantityIssued)

            // Recalculate status based on remainingQuantity
            // If remainingQuantity <= 0, status is "completed", otherwise "pending"
            const status = remainingQuantity <= 0 ? "completed" : "pending"

            // Get supplier name from Inventory records if available
            let supplierName = null
            if (item.inventoryItemId) {
              const inventoryRecord = await prisma.inventory.findFirst({
                where: {
                  inventoryItemId: item.inventoryItemId,
                  companyId: user.companyId as string,
                  isSoldOut: false,
                },
                include: {
                  supplier: {
                    select: {
                      id: true,
                      name: true,
                    },
                  },
                },
              })
              supplierName = inventoryRecord?.supplier?.name || null
            }

            return {
              ...item,
              supplierName,
              availableQuantity, // Calculated considering blocked and issued quantities
              remainingQuantity, // Recalculated as requiredQuantity - blockedQuantity
              status, // Recalculated based on remainingQuantity
              quantityIssued, // Total issued from stock outs
            }
          })
        )

        // Recalculate procurement status based on items
        // If all items are completed (remainingQuantity <= 0), procurement status is "completed", otherwise "pending"
        const allItemsCompleted = itemsWithRecalculatedQuantities.every(
          (item: any) => item.remainingQuantity <= 0
        )
        const procurementStatus = allItemsCompleted ? "completed" : "pending"

        return {
          ...procurement,
          status: procurementStatus, // Recalculated based on items
          items: itemsWithRecalculatedQuantities,
        }
      })
    )

    return NextResponse.json({
      success: true,
      data: procurementsWithRecalculatedQuantities,
    })
  } catch (error) {
    console.error("Error fetching procurements:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch procurements" },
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
    const validatedData = createProcurementSchema.parse(body)

    // Verify project and stage belong to company
    const project = await prisma.project.findFirst({
      where: {
        id: validatedData.projectId,
        companyId: user.companyId,
      },
    })

    if (!project) {
      return NextResponse.json(
        { success: false, error: "Project not found" },
        { status: 404 }
      )
    }

    // Check if procurement already exists
    const existingProcurement = await prisma.procurement.findFirst({
      where: {
        projectId: validatedData.projectId,
        stageId: validatedData.stageId,
        companyId: user.companyId,
      },
    })

    if (existingProcurement) {
      return NextResponse.json(
        { success: false, error: "Procurement already exists for this project and stage" },
        { status: 400 }
      )
    }

    // Check for duplicate inventoryItemId in the items (within same request)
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

    // Check for duplicate inventoryItemId across all procurements in the same project
    const existingProcurementItems = await prisma.procurementItem.findMany({
      where: {
        procurement: {
          projectId: validatedData.projectId,
          companyId: user.companyId,
        },
        inventoryItemId: {
          in: inventoryItemIds,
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

    if (existingProcurementItems.length > 0) {
      const conflictingInventoryItemIds = existingProcurementItems.map((item: any) => item.inventoryItemId)
      const conflictingItems = validatedData.items.filter(item => 
        item.inventoryItemId && conflictingInventoryItemIds.includes(item.inventoryItemId)
      )
      const itemNames = [...new Set(conflictingItems.map(item => item.itemName))]
      
      // Get stage names for better error message
      const stageNames = existingProcurementItems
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

    // Create procurement with items
    const procurement = await prisma.procurement.create({
      data: {
        projectId: validatedData.projectId,
        stageId: validatedData.stageId,
        companyId: user.companyId,
        createdById: user.id,
        status: "pending",
        items: {
          create: await Promise.all(
            validatedData.items.map(async (item) => {
              let availableQuantity = 0
              let inventoryItemId = item.inventoryItemId || null

              // Try to find matching inventoryItem
              if (!inventoryItemId && item.itemName) {
                // Find by inventoryItem name and category
                const inventoryItem = await prisma.inventoryItem.findFirst({
                  where: {
                    companyId: user.companyId as string,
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
              // This shows how many more items are still needed
              // Note: quantityIssued will be 0 for new items
              const quantityIssued = 0
              const remainingQuantity = item.requiredQuantity - (blockedQuantity + quantityIssued)
              
              // Set item status: completed when remainingQuantity <= 0
              const itemStatus = remainingQuantity <= 0 ? "completed" : "pending"

              // Update blockQty in inventory records when creating procurement item
              // Distribute blockedQuantity across all inventory records for this inventoryItem
              if (inventoryItemId && blockedQuantity > 0) {
                try {
                  // Get all inventory records for this inventoryItem (non-sold-out)
                  const inventoryRecords = await prisma.inventory.findMany({
                    where: {
                      inventoryItemId: inventoryItemId,
                      companyId: user.companyId as string,
                      isSoldOut: false,
                    },
                    orderBy: {
                      quantity: 'desc', // Prioritize records with more quantity
                    },
                  })

                  if (inventoryRecords.length > 0) {
                    let remainingBlockQty = blockedQuantity
                    // Distribute blockQty across inventory records
                    for (const invRecord of inventoryRecords) {
                      if (remainingBlockQty <= 0) break
                      
                      const availableToBlock = invRecord.quantity - invRecord.blockQty
                      const toBlock = Math.min(remainingBlockQty, availableToBlock)
                      
                      if (toBlock > 0) {
                        await prisma.inventory.update({
                          where: { id: invRecord.id },
                          data: { blockQty: { increment: toBlock } },
                        })
                        remainingBlockQty -= toBlock
                      }
                    }
                  }
                } catch (blockQtyError) {
                  console.error("Error updating blockQty in inventory:", blockQtyError)
                }
              }

              const procurementItemData = {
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
                notes: item.notes,
                status: itemStatus,
                companyId: user.companyId,
              }

              return procurementItemData
            })
          ) as any,
        },
      },
      include: {
        items: {
          include: {
            inventoryItem: {
              select: {
                id: true,
                name: true,
                category: true,
                unit: true,
              },
            },
          } as any,
        },
      },
    })

    // Check if all items are completed (remaining quantity = 0) and update procurement status
    const allItemsCompleted = procurement.items.every(
      (item) => item.remainingQuantity === 0
    )

    let finalProcurement:any = procurement
    if (allItemsCompleted) {
      finalProcurement = await prisma.procurement.update({
        where: { id: procurement.id },
        data: { status: "completed" },
        include: {
          items: {
            include: {
              inventoryItem: {
                select: {
                  id: true,
                  name: true,
                  category: true,
                  unit: true,
                },
              },
            } as any,
          },
          project: {
            select: {
              id: true,
              name: true,
              clientName: true,
            },
          },
        },
      })

    }

    return NextResponse.json({
      success: true,
      data: finalProcurement,
      message: "Procurement created successfully",
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: "Validation error", details: error.errors },
        { status: 400 }
      )
    }
    console.error("Error creating procurement:", error)
    return NextResponse.json(
      { success: false, error: "Failed to create procurement" },
      { status: 500 }
    )
  }
}

