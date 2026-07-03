import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

// Helper function to calculate available quantity considering blocked and issued quantities
async function calculateAvailableQuantity(
  inventoryId: string | null,
  companyId: string,
  excludeProcurementItemId?: string
): Promise<number> {
  if (!inventoryId) {
    return 0
  }

  // Get inventory record
  const inventoryRecord = await prisma.inventory.findFirst({
    where: {
      id: inventoryId,
      companyId: companyId,
    },
  })

  if (!inventoryRecord) {
    return 0
  }

  // If sold out, available quantity is 0
  if (inventoryRecord.isSoldOut) {
    return 0
  }

  const totalQuantity = inventoryRecord.quantity || 0
  const blockQty = (inventoryRecord as any).blockQty || 0

  // Available = Quantity - BlockQty
  return Math.max(0, totalQuantity - blockQty)
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ inventoryId: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { inventoryId } = await params

    // First, check if this is an inventoryItemId or inventoryId
    // Try to find as inventoryItemId first
    const inventoryItem = await prisma.inventoryItem.findFirst({
      where: {
        id: inventoryId,
        companyId: user.companyId,
      },
    })

    let inventoryIds: string[] = []

    if (inventoryItem) {
      // If found as inventoryItemId, fetch all inventory records for this inventoryItemId
      const inventoryRecords = await prisma.inventory.findMany({
        where: {
          inventoryItemId: inventoryId,
          companyId: user.companyId,
        },
        select: {
          id: true,
        },
      })
      inventoryIds = inventoryRecords.map((inv) => inv.id)
    } else {
      // If not found as inventoryItemId, check if it's an inventoryId
      const inventory = await prisma.inventory.findFirst({
        where: {
          id: inventoryId,
          companyId: user.companyId,
        },
      })

      if (!inventory) {
        return NextResponse.json(
          { success: false, error: "Inventory item or inventory record not found" },
          { status: 404 }
        )
      }

      inventoryIds = [inventoryId]
    }

    if (inventoryIds.length === 0) {
      return NextResponse.json({
        success: true,
        data: [],
      })
    }

    // Fetch all procurement items for all these inventoryIds across all projects
    const procurementItems = await (prisma as any).procurementItem.findMany({
      where: {
        inventoryId: { in: inventoryIds },
        companyId: user.companyId,
      },
      include: {
        procurement: {
          include: {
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
                name: true,
                title: true,
              },
            },
          },
        },
        inventory: {
          include: {
            supplier: {
              select: {
                id: true,
                name: true,
              },
            },
            inventoryItem: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      } as any,
      orderBy: {
        createdAt: "desc",
      },
    })

    // Calculate availableQuantity and quantityIssued for each item
    const itemsWithDetails = await Promise.all(
      procurementItems.map(async (item: any) => {
        // Calculate available quantity
        const availableQuantity = await calculateAvailableQuantity(
          item.inventoryId,
          user.companyId as string,
          item.id
        )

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

        return {
          id: item.id,
          procurementId: item.procurementId,
          inventoryId: item.inventoryId,
          projectId: item.procurement.projectId,
          projectName: item.procurement.project.name,
          clientName: item.procurement.project.clientName,
          stageId: item.procurement.stageId,
          stageName: item.procurement.stage.name || item.procurement.stage.title,
          requiredQuantity: item.requiredQuantity,
          blockedQuantity: item.blockedQuantity || 0,
          availableQuantity,
          quantityIssued,
          unit: item.unit,
          status: item.status,
          inventory: item.inventory
            ? {
                id: item.inventory.id,
                name: item.inventory.inventoryItem?.name || "Unknown Item",
                supplierName: item.inventory.supplier?.name || "Unknown Supplier",
                supplierId: item.inventory.supplierId,
                quantity: item.inventory.quantity || 0,
                blockQty: (item.inventory as any).blockQty || 0,
              }
            : null,
        }
      })
    )

    return NextResponse.json({
      success: true,
      data: itemsWithDetails,
    })
  } catch (error) {
    console.error("Error fetching procurement items by inventory:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch procurement items" },
      { status: 500 }
    )
  }
}

