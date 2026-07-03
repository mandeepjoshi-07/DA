import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params

    const stockOut = await prisma.stockOut.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
      include: {
        project: {
          select: { id: true, name: true, clientName: true, status: true, description: true },
        },
        client: { select: { id: true, name: true } },
        amc: { select: { id: true, contractNo: true, startDate: true, endDate: true } },
        invoice: { select: { id: true, invoiceNumber: true, clientName: true, status: true, total: true } },
        assignedTo: { select: { id: true, firstName: true, lastName: true, email: true } },
        issuedBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        items: {
          include: {
            procurementItem: {
              select: {
                id: true,
                itemCategory: true,
                itemName: true,
                requiredQuantity: true,
                unit: true,
              },
            },
            inventory: {
              include: {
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
            },
            supplier: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    })

    if (!stockOut) {
      return NextResponse.json(
        { success: false, error: "Stock out not found" },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      data: stockOut,
    })
  } catch (error) {
    console.error("Error fetching stock out:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch stock out" },
      { status: 500 }
    )
  }
}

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
    const action = body.action || "delete"

    if (action !== "delete") {
      return NextResponse.json(
        { success: false, error: "Invalid action" },
        { status: 400 }
      )
    }

    // Get stock out with items
    const stockOut = await prisma.stockOut.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
      include: {
        items: {
          include: {
            procurementItem: true,
          },
        },
      },
    })

    if (!stockOut) {
      return NextResponse.json(
        { success: false, error: "Stock out not found" },
        { status: 404 }
      )
    }

    // Pre-fetch inventory itemIds needed for FIFO fallback (outside transaction)
    const inventoryItemIds = await prisma.inventory.findMany({
      where: { id: { in: stockOut.items.map(i => i.inventoryId) } },
      select: { id: true, inventoryItemId: true },
    })
    const invItemIdMap = new Map(inventoryItemIds.map(inv => [inv.id, inv.inventoryItemId]))

    await prisma.$transaction(async (tx) => {
      // Process all items in parallel — restore inventory + procurement
      await Promise.all(
        stockOut.items.map(async (item) => {
          // Merge both inventory updates into one call
          await tx.inventory.update({
            where: { id: item.inventoryId },
            data: {
              quantity: { increment: item.quantity },
              isSoldOut: false,
              blockQty: { increment: item.quantity } as any,
            } as any,
          })

          // Rollback procurement item
          if (item.procurementItemId) {
            const procurementItem = item.procurementItem
            if (procurementItem && procurementItem.companyId === user.companyId) {
              const newBlockedQuantity = (procurementItem.blockedQuantity || 0) + item.quantity
              const newUsedQuantity = Math.max(0, procurementItem.usedQuantity - item.quantity)
              await tx.procurementItem.update({
                where: { id: item.procurementItemId },
                data: {
                  blockedQuantity: newBlockedQuantity,
                  usedQuantity: newUsedQuantity,
                  status: newUsedQuantity < procurementItem.requiredQuantity ? "pending" : procurementItem.status,
                },
              })
            }
          } else {
            // FIFO fallback — restore blockQty to oldest procurement item for this inventory item
            const inventoryItemId = invItemIdMap.get(item.inventoryId)
            if (inventoryItemId) {
              const oldest = await tx.procurementItem.findFirst({
                where: { inventoryItemId, companyId: user.companyId },
                orderBy: { blockedAt: "asc" },
                select: { id: true },
              })
              if (oldest) {
                await tx.procurementItem.update({
                  where: { id: oldest.id },
                  data: { blockedQuantity: { increment: item.quantity } },
                })
              }
            }
          }
        })
      )

      // Delete stock out (cascade will delete items)
      await tx.stockOut.delete({ where: { id } })
    }, { timeout: 30000 })

    return NextResponse.json({
      success: true,
      message: "Stock out deleted successfully",
    })
  } catch (error) {
    console.error("Error deleting stock out:", error)
    return NextResponse.json(
      { success: false, error: "Failed to delete stock out" },
      { status: 500 }
    )
  }
}

