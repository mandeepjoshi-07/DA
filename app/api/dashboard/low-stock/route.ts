import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

// GET method for fetching low stock items
export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const companyId = user.companyId
    const searchParams = request.nextUrl.searchParams
    const limit = parseInt(searchParams.get("limit") || "10")

    // First, fetch all inventory records (including sold out) to get items that have inventory records
    const allInventoryRecords = await prisma.inventory.findMany({
      where: {
        companyId,
      },
      include: {
        inventoryItem: {
          where: {
            status: "active",
          },
          select: {
            id: true,
            name: true,
            category: true,
            minStock: true,
            updatedAt: true,
          },
        },
        supplier: {
          select: {
            name: true,
          },
        },
      },
    })

    // Get all procurement items to calculate blocked quantities by inventoryItemId
    const procurementItems = await prisma.procurementItem.findMany({
      where: {
        companyId,
        inventoryItemId: { not: null },
        blockedQuantity: { gt: 0 },
      },
      select: {
        inventoryItemId: true,
        blockedQuantity: true,
      },
    })

    // Group procurement blocked quantities by inventoryItemId
    const procurementBlockedMap = new Map<string, number>()
    procurementItems.forEach((procItem) => {
      if (procItem.inventoryItemId) {
        const current = procurementBlockedMap.get(procItem.inventoryItemId) || 0
        procurementBlockedMap.set(procItem.inventoryItemId, current + (procItem.blockedQuantity || 0))
      }
    })

    // Group inventory records by inventoryItemId
    const inventoryItemMap = new Map<string, any>()
    
    allInventoryRecords.forEach((record: any) => {
      const inventoryItemId = record.inventoryItemId
      if (!inventoryItemId || !record.inventoryItem) return // Skip if no inventoryItemId or inactive item
      
      if (!inventoryItemMap.has(inventoryItemId)) {
        inventoryItemMap.set(inventoryItemId, {
          id: inventoryItemId,
          name: record.inventoryItem.name,
          category: record.inventoryItem.category,
          minStock: record.inventoryItem.minStock || 0,
          totalQuantity: 0, // Only non-sold-out quantity
          latestInventory: null,
        })
      }
      
      const item = inventoryItemMap.get(inventoryItemId)
      
      // Only count non-sold-out items in quantity
      if (!record.isSoldOut) {
        item.totalQuantity += record.quantity || 0
      }
      
      // Track latest inventory record (including sold out) for supplier and lastRestocked
      if (!item.latestInventory || new Date(record.updatedAt) > new Date(item.latestInventory.updatedAt)) {
        item.latestInventory = {
          supplier: record.supplier,
          updatedAt: record.updatedAt,
        }
      }
    })

    // Calculate low stock items
    const lowStockItems = Array.from(inventoryItemMap.values())
      .map((item) => {
        // Get blocked quantity from procurement items for this inventoryItemId
        const procurementBlockedQty = procurementBlockedMap.get(item.id) || 0
        
        // Available quantity = inventory quantity (non-sold-out) - procurement blockedQuantity
        const availableQty = Math.max(0, item.totalQuantity - procurementBlockedQty)
        const minStock = item.minStock || 0

        return {
          id: item.id,
          name: item.name,
          current: availableQty,
          minimum: minStock,
          category: item.category,
          supplier: item.latestInventory?.supplier?.name,
          lastRestocked: item.latestInventory?.updatedAt || item.updatedAt,
          ratio: minStock > 0 ? availableQty / minStock : 0,
          hasInventory: true, // All items in map have inventory records
        }
      })
      .filter((item) => {
        // Only alert when minStock is explicitly set (> 0) and current is at or below it
        return item.minimum > 0 && item.current <= item.minimum
      })
      .sort((a, b) => {
        // Sort by ratio (lowest first)
        return a.ratio - b.ratio
      })
      .slice(0, limit)

 
    return NextResponse.json({
      success: true,
      data: lowStockItems,
      message: "Low stock items retrieved successfully",
    })

  } catch (error) {
    console.error("Dashboard Low Stock API Error:", error)
    return NextResponse.json(
      { 
        success: false, 
        error: "Failed to fetch low stock items",
        message: "An error occurred while fetching low stock items"
      },
      { status: 500 }
    )
  }
}
