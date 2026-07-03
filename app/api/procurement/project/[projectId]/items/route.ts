import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

// Helper function to calculate available quantity for stock-out using FIFO reservation
// Available = min(ownBlockedQty, totalQuantity - earlierBlockedQty) + unblockedQty
// where earlierBlockedQty = projects that blocked BEFORE current project
// and unblockedQty = totalQuantity - allProjectsBlockedQty (shared by all)
async function calculateAvailableQuantity(
  inventoryItemId: string | null,
  companyId: string,
  excludeProcurementItemId?: string,
  excludeProjectId?: string,
  currentItemBlockedAt?: Date | null,
  currentItemBlockedQty?: number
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

  // Get current item's blockedAt and blockedQuantity if not provided
  let currentBlockedAt: Date | null = currentItemBlockedAt || null
  let currentBlockedQty = currentItemBlockedQty || 0
  if (excludeProcurementItemId) {
    const currentItem = await (prisma as any).procurementItem.findFirst({
      where: {
        id: excludeProcurementItemId,
        companyId: companyId,
      },
      select: {
        blockedAt: true,
        blockedQuantity: true,
      },
    })
    if (currentItem) {
      currentBlockedAt = currentItem.blockedAt || currentBlockedAt
      currentBlockedQty = currentItem.blockedQuantity || currentBlockedQty
    }
  }

  // Get ALL projects' blocked quantities (for unblocked calculation)
  const allBlockedItems = await (prisma as any).procurementItem.findMany({
    where: {
      inventoryItemId: inventoryItemId,
      companyId: companyId,
      blockedQuantity: { gt: 0 },
    },
    select: {
      blockedQuantity: true,
    },
  })

  // Sum of ALL blocked quantities across all projects
  const allProjectsBlockedQty = allBlockedItems.reduce(
    (sum: number, item: any) => sum + (item.blockedQuantity || 0),
    0
  )

  // Unblocked quantity = Total - All blocked (shared by all projects)
  const unblockedQty = Math.max(0, totalQuantity - allProjectsBlockedQty)

  // FIFO Logic: Calculate available based on earlier projects' reservations
  if (currentBlockedAt) {
    // Get projects that blocked BEFORE current project
    const earlierBlockedItems = await (prisma as any).procurementItem.findMany({
      where: {
        inventoryItemId: inventoryItemId,
        companyId: companyId,
        blockedQuantity: { gt: 0 },
        blockedAt: {
          lt: currentBlockedAt, // Blocked BEFORE current project
        },
        ...(excludeProjectId ? {
          procurement: {
            projectId: { not: excludeProjectId },
          },
        } : {
          ...(excludeProcurementItemId ? {
            id: { not: excludeProcurementItemId },
          } : {}),
        }),
      },
      select: {
        blockedQuantity: true,
      },
    })

    // Sum of quantities blocked by projects that blocked BEFORE current project
    const earlierBlockedQty = earlierBlockedItems.reduce(
      (sum: number, item: any) => sum + (item.blockedQuantity || 0),
      0
    )

    // Available after earlier projects' reservations
    const availableAfterEarlier = Math.max(0, totalQuantity - earlierBlockedQty)

    // Available = min(own blocked, available after earlier) + unblocked (shared)
    const reservedAvailable = Math.min(currentBlockedQty, availableAfterEarlier)
    return Math.min(reservedAvailable + unblockedQty, totalQuantity)
  } else {
    // No blockedAt timestamp - fallback to simple calculation
    // If excludeProjectId is provided, exclude that project's blocked quantities
    let earlierBlockedQty = 0
    if (excludeProjectId) {
      const earlierBlockedItems = await (prisma as any).procurementItem.findMany({
        where: {
          inventoryItemId: inventoryItemId,
          companyId: companyId,
          blockedQuantity: { gt: 0 },
          procurement: {
            projectId: { not: excludeProjectId },
          },
          ...(excludeProcurementItemId ? {
            id: { not: excludeProcurementItemId },
          } : {}),
        },
        select: {
          blockedQuantity: true,
        },
      })
      earlierBlockedQty = earlierBlockedItems.reduce(
        (sum: number, item: any) => sum + (item.blockedQuantity || 0),
        0
      )
    }
    
    const availableAfterEarlier = Math.max(0, totalQuantity - earlierBlockedQty)
    const reservedAvailable = Math.min(currentBlockedQty, availableAfterEarlier)
    return Math.min(reservedAvailable + unblockedQty, totalQuantity)
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { projectId } = await params

    // Verify project belongs to company
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        companyId: user.companyId,
      },
    })

    if (!project) {
      return NextResponse.json(
        { success: false, error: "Project not found" },
        { status: 404 }
      )
    }

    // Fetch all procurements for this project
    const procurements = await (prisma as any).procurement.findMany({
      where: {
        projectId,
        companyId: user.companyId,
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

    // Get all procurement items
    const procurementItems = procurements.flatMap((procurement: any) => procurement.items)

    // For each procurement item, calculate:
    // 1. Available quantity from inventory table (considering blocked and issued)
    // 2. Quantity issued (sum of stock out items)
    // 3. Remaining quantity
    const itemsWithStockInfo = await Promise.all(
      procurementItems.map(async (item: any) => {
        let quantityIssued = 0

        // Calculate available quantity using FIFO reservation logic
        // Pass current item's blockedAt and blockedQuantity for FIFO calculation
        const availableQuantity = await calculateAvailableQuantity(
          item.inventoryItemId,
          user.companyId as string,
          item.id, // Exclude current item from blocked calculation
          projectId, // Exclude current project's blocked quantities
          item.blockedAt || null, // Current item's blockedAt timestamp
          item.blockedQuantity || 0 // Current item's blocked quantity
        )


        // Calculate quantity issued from stock outs
        const stockOutItems = await (prisma as any).stockOutItem.findMany({
          where: {
            procurementItemId: item.id,
            companyId: user.companyId,
          },
        })
        quantityIssued = stockOutItems.reduce((sum: any, stockItem: any) => sum + stockItem.quantity, 0)

        // Recalculate remaining quantity: requiredQuantity - (blockedQuantity + quantityIssued)
        // This accounts for both blocked and issued quantities
        const remainingQuantity = item.requiredQuantity - ((item.blockedQuantity || 0) + quantityIssued)

        // Get inventory records for this inventoryItemId to show available inventory
        const inventoryRecords = item.inventoryItemId
          ? await prisma.inventory.findMany({
            where: {
              inventoryItemId: item.inventoryItemId,
              companyId: user.companyId as any,
              isSoldOut: false, // Only non-sold-out items
            },
            select: {
              id: true,
              quantity: true,
              serialNumber: true,
              inventoryItem: {
                select: {
                  id: true,
                  name: true,
                  category: true,
                  unit: true,
                },
              },
              supplier: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          })
          : []

        // Filter out already issued serial numbers (check globally across all stock outs)
        if (inventoryRecords.length > 0) {
          // Get all serial numbers from all inventory records
          const allSerialNumbers = inventoryRecords
            .map((inv) => inv.serialNumber)
            .filter((sn): sn is string => sn !== null && sn !== undefined)

          if (allSerialNumbers.length > 0) {
            // Check if any of these serial numbers have been issued in ANY stock out
            const issuedItems = await (prisma as any).stockOutItem.findMany({
              where: {
                serialNumber: { in: allSerialNumbers },
                companyId: user.companyId,
              },
              select: {
                serialNumber: true,
              },
            })

            const issuedSerials = new Set(
              issuedItems
                .map((item: any) => item.serialNumber)
                .filter((sn: any): sn is string => sn !== null)
            )

            // Filter inventory records to show only available ones (not sold out and not already issued)
            const availableInventoryRecords = inventoryRecords.filter((inv) => {
              if (inv.serialNumber && issuedSerials.has(inv.serialNumber)) {
                return false // Exclude already issued serial numbers
              }
              return true
            })

            // Transform inventory records to include serialNumbers array format expected by frontend
            const transformedInventoryRecords = availableInventoryRecords.map((inv) => ({
              ...inv,
              serialNumbers: inv.serialNumber
                ? [{ id: inv.id, serialNumber: inv.serialNumber }]
                : [],
            }))

            // Replace inventoryRecords with transformed version
            inventoryRecords.length = 0
            inventoryRecords.push(...transformedInventoryRecords)
          } else {
            // No serial numbers, but still include the records with empty serialNumbers array
            const transformedInventoryRecords = inventoryRecords.map((inv) => ({
              ...inv,
              serialNumbers: [],
            }))
            inventoryRecords.length = 0
            inventoryRecords.push(...transformedInventoryRecords)
          }
        }

        return {
          id: item.id,
          procurementId: item.procurementId,
          inventoryItemId: item.inventoryItemId,
          itemCategory: item.itemCategory,
          itemName: item.itemName,
          requiredQuantity: item.requiredQuantity,
          availableQuantity,
          usedQuantity: item.usedQuantity,
          quantityIssued, // Total issued from stock outs
          remainingQuantity, // Recalculated as requiredQuantity - quantityIssued
          blockedQuantity: item.blockedQuantity,
          unit: item.unit,
          notes: item.notes,
          status: item.status,
          inventoryItem: item.inventoryItem, // Use inventoryItem relation
          inventoryRecords, // Available inventory records for selection
        }
      })
    )

    return NextResponse.json({
      success: true,
      data: itemsWithStockInfo,
    })
  } catch (error) {
    console.error("Error fetching procurement items:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch procurement items" },
      { status: 500 }
    )
  }
}

