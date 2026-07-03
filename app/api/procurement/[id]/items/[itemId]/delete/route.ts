import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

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

    // Check if procurement item exists and belongs to company
    const procurementItem = await (prisma as any).procurementItem.findFirst({
      where: {
        id: itemId,
        procurementId,
        companyId: user.companyId,
      },
    })

    if (!procurementItem) {
      return NextResponse.json(
        { success: false, error: "Procurement item not found" },
        { status: 404 }
      )
    }

    // Check if there are any stock-out items linked to this procurement item
    // If stock-outs exist, inventory was already deducted during stock-out creation
    // Only restore inventory if no stock-outs have occurred (legacy case from old logic)
    const stockOutItems = await (prisma as any).stockOutItem.findMany({
      where: {
        procurementItemId: itemId,
        companyId: user.companyId,
      },
    })
    if (stockOutItems.length === 0 && procurementItem.usedQuantity > 0 && procurementItem.inventoryId) {
      try {
        await prisma.inventory.update({
          where: {
            id: procurementItem.inventoryId,
            companyId: user.companyId,
          },
          data: { quantity: { increment: procurementItem.usedQuantity } },
        })
      } catch (inventoryError) {
        console.error("Error restoring inventory:", inventoryError)
        // Continue with deletion even if inventory restoration fails
      }
    }

    // Release blockQty when deleting procurement item
    // Only update if inventory has blockQty > 0 to prevent negative values
    if (procurementItem.inventoryId) {
      const blockedQtyToRelease = procurementItem.blockedQuantity || procurementItem.requiredQuantity || 0
      if (blockedQtyToRelease > 0) {
        try {
          // Fetch current inventory to check blockQty
          const inventory = await prisma.inventory.findFirst({
            where: {
              id: procurementItem.inventoryId,
              companyId: user.companyId,
            },
          })

          if (inventory) {
            const currentBlockQty = inventory.blockQty || 0
            // Only decrement if it won't result in negative value
            if (currentBlockQty > 0 && currentBlockQty >= blockedQtyToRelease) {
              await prisma.inventory.update({
                where: {
                  id: procurementItem.inventoryId,
                  companyId: user.companyId,
                },
                data: {
                  blockQty: { decrement: blockedQtyToRelease as any } as any,
                } as any,
              })
            } else if (currentBlockQty > 0) {
              // If current blockQty is less than what we want to release, set to 0
              await prisma.inventory.update({
                where: {
                  id: procurementItem.inventoryId,
                  companyId: user.companyId,
                },
                data: {
                  blockQty: 0,
                } as any,
              })
            }
            // If currentBlockQty is 0, don't update (prevent negative)
          }
        } catch (blockQtyError) {
          console.error("Error releasing blockQty for deleted item:", blockQtyError)
          // Continue with deletion even if blockQty update fails
        }
      }
    }

    // Delete the procurement item
    await (prisma as any).procurementItem.delete({
      where: { id: itemId },
    })

    // Check if procurement has any items left, if not, update status or delete procurement
    const remainingItems = await (prisma as any).procurementItem.count({
      where: {
        procurementId,
      },
    })

    if (remainingItems === 0) {
      // Optionally delete the procurement if no items left
      // Or just leave it empty - user's choice
    }

    return NextResponse.json({
      success: true,
      message: "Procurement item deleted successfully",
    })
  } catch (error) {
    console.error("Error deleting procurement item:", error)
    return NextResponse.json(
      { success: false, error: "Failed to delete procurement item" },
      { status: 500 }
    )
  }
}

