import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id: procurementId } = await params

    // Get procurement with items and project
    const procurement = await (prisma as any).procurement.findFirst({
      where: {
        id: procurementId,
        companyId: user.companyId,
      },
      include: {
        items: true,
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

    if (procurement.status === "completed") {
      return NextResponse.json(
        { success: false, error: "Cannot block quantities for completed procurement" },
        { status: 400 }
      )
    }


    // Block quantities for each item
    const updatedItems = await Promise.all(
      procurement.items.map(async (item: any) => {
        // Recalculate available quantity from inventory records (aggregated by inventoryItemId)
        let availableQuantity = item.availableQuantity

        if (item.inventoryItemId) {
          // Get all inventory records for this inventoryItem (non-sold-out)
          const inventoryRecords = await prisma.inventory.findMany({
            where: {
              inventoryItemId: item.inventoryItemId,
              companyId: user.companyId as string,
              isSoldOut: false,
            },
          })
          
          // Aggregate quantities from all inventory records
          const totalQuantity = inventoryRecords.reduce((sum, inv) => sum + (inv.quantity || 0), 0)
          const totalBlockQty = inventoryRecords.reduce((sum, inv) => sum + (inv.blockQty || 0), 0)
          availableQuantity = Math.max(0, totalQuantity - totalBlockQty)
        }

        // Preserve existing usedQuantity (it tracks stock-out quantities)
        // usedQuantity should only increase during stock-out, not during block operation
        const usedQuantity = item.usedQuantity || 0
        
        // Calculate quantity issued from stock outs
        const stockOutItems = await (prisma as any).stockOutItem.findMany({
          where: {
            procurementItemId: item.id,
            companyId: user.companyId,
          },
        })
        const quantityIssued = stockOutItems.reduce(
          (sum: number, stockItem: any) => sum + (stockItem.quantity || 0),
          0
        )
        
        // Calculate new blockedQuantity based on requiredQuantity
        // Use existing blockedQuantity as old value for difference calculation
        const oldBlockedQuantity = item.blockedQuantity || 0
        const newBlockedQuantity = item.requiredQuantity

        // Calculate remaining quantity: requiredQuantity - (blockedQuantity + quantityIssued)
        // This accounts for both blocked and issued quantities
        const remainingQuantity = item.requiredQuantity - (newBlockedQuantity + quantityIssued)
        
        // Set item status: completed only when remaining quantity is exactly 0
        const itemStatus = remainingQuantity === 0 ? "completed" : "pending"

        // Update blockQty in inventory records if blockedQuantity is being set/updated
        // Distribute blockQty across all inventory records for this inventoryItem
        if (item.inventoryItemId && newBlockedQuantity > 0) {
          // Calculate the difference between new and old blockedQuantity
          // This is what we need to add/subtract from inventory blockQty
          const qtyDifference = newBlockedQuantity - oldBlockedQuantity

          if (qtyDifference !== 0) {
            try {
              // Get all inventory records for this inventoryItem (non-sold-out)
              const inventoryRecords = await prisma.inventory.findMany({
                where: {
                  inventoryItemId: item.inventoryItemId,
                  companyId: user.companyId as string,
                  isSoldOut: false,
                },
                orderBy: {
                  quantity: 'desc', // Prioritize records with more quantity
                },
              })

              if (inventoryRecords.length > 0) {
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
                  let remainingToRelease = Math.abs(qtyDifference)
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
                }
              }
            } catch (blockQtyError) {
              console.error("Error updating blockQty in inventory:", blockQtyError)
              // Continue with update even if blockQty update fails
            }
          }
        }

        // Update procurement item
        return (prisma as any).procurementItem.update({
          where: { id: item.id },
          data: {
            usedQuantity,
            blockedAt: newBlockedQuantity > 0 ? new Date() : null, // Update timestamp when blocking
            availableQuantity,
            remainingQuantity,
            status: itemStatus,
          },
        })
      })
    )

    // Check if all items are completed (remaining quantity = 0) and update procurement status
    const allItemsCompleted = updatedItems.every(
      (item: any) => item.remainingQuantity === 0
    )

    if (allItemsCompleted) {
      await (prisma as any).procurement.update({
        where: { id: procurementId },
        data: { status: "completed" },
      })
    } else {
      // If not all items are completed, ensure status is pending
      await (prisma as any).procurement.update({
        where: { id: procurementId },
        data: { status: "pending" },
      })
    }

    const updatedProcurement = await (prisma as any).procurement.findUnique({
      where: { id: procurementId },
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

    return NextResponse.json({
      success: true,
      data: updatedProcurement,
      message: "Quantities blocked successfully",
    })
  } catch (error) {
    console.error("Error blocking quantities:", error)
    return NextResponse.json(
      { success: false, error: "Failed to block quantities" },
      { status: 500 }
    )
  }
}

