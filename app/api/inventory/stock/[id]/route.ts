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

    // Get serial number filter from query params (active, sold, all)
    // Default is "active" to show only non-sold-out items
    // Removed server-side filtering - all filtering is now done client-side

    // First, try to find by inventoryItemId (for grouped items)
    // If not found, try by inventory record id (for backward compatibility)
    let allInventoryRecords = await prisma.inventory.findMany({
      where: {
        OR: [
          { inventoryItemId: id, companyId: user.companyId },
          { id: id, companyId: user.companyId },
        ],
      },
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
            description: true,
            sku: true,
            category: true,
            unit: true,
            brand: true,
            model: true,
            specifications: true,
            status: true,
            minStock: true,
            capacity: true,
            location: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    })

    if (!allInventoryRecords || allInventoryRecords.length === 0) {
      return NextResponse.json(
        { success: false, error: "Inventory record not found" },
        { status: 404 }
      )
    }

    // Use the first record as the base (it has the inventoryItem info)
    const baseRecord = allInventoryRecords[0]

    // Aggregate data from all records
    let totalQuantity = 0
    let totalBlockQty = 0
    let allSerialNumbers: any[] = [] // Filtered serial numbers based on serialFilter
    let allSerialNumbersTotal: any[] = [] // All serial numbers for stats
    const suppliers: any[] = []
    let latestPrice = baseRecord.unitPrice || 0
    let latestPriceDate = baseRecord.updatedAt
    let latestTaxRate: number | null = (baseRecord as any).taxRate ? Number((baseRecord as any).taxRate) : null

    allInventoryRecords.forEach((record: any) => {
      const recordQuantity = record.quantity || 0
      const recordBlockQty = record.blockQty || 0
      
      // Only count quantity and blockQty for non-sold-out items
      // Sold out items should not be included in available stock calculations
      // They will be shown separately in the serial numbers list
      if (!record.isSoldOut) {
        totalQuantity += recordQuantity
        totalBlockQty += recordBlockQty
      }
      
      // Add serial number if present
      if (record.serialNumber) {
        const isSoldOut = record.isSoldOut || false
        
        // Always add to total list for stats
        const serialNumberData = {
          id: record.id, // Use inventory record id as serial number id
          serialNumber: record.serialNumber,
        supplier: record.supplier ? {
          id: record.supplier.id,
          name: record.supplier.name,
        } : null,
        price: record.unitPrice || null,
        inventoryId: record.id, // Keep reference to the inventory record
          isBlocked: isSoldOut, // Use isSoldOut to determine if serial number is sold
        }
        
        allSerialNumbersTotal.push(serialNumberData)
        
        // Always add to serialNumbers array - filtering is done client-side
        allSerialNumbers.push(serialNumberData)
      }
      
      // Add supplier information (only for non-sold-out items)
      if (record.supplier && !record.isSoldOut) {
        const existingSupplier = suppliers.find(s => s.id === record.supplier.id)
        if (existingSupplier) {
          existingSupplier.quantity += recordQuantity
          existingSupplier.blockQty = (existingSupplier.blockQty || 0) + recordBlockQty
        } else {
          suppliers.push({
            id: record.supplier.id,
            name: record.supplier.name,
            quantity: recordQuantity,
            blockQty: recordBlockQty,
            inventoryId: record.id,
          })
        }
      }

      // Check for latest price
      const recordPrice = record.unitPrice
      const recordPriceDate = record.updatedAt
      if (recordPriceDate && new Date(recordPriceDate) > new Date(latestPriceDate)) {
        latestPrice = recordPrice
        latestPriceDate = recordPriceDate
        latestTaxRate = (record as any).taxRate ? Number((record as any).taxRate) : null
      }
    })

    // Get inventoryItem details from the first record
    const inventoryItem = baseRecord.inventoryItem
    const inventoryItemId = baseRecord.inventoryItemId || baseRecord.id

    // Fetch procurement items with blockedQuantity > 0 for this inventoryItemId
    const procurementItems = await prisma.procurementItem.findMany({
      where: {
        companyId: user.companyId as string,
        inventoryItemId: inventoryItemId,
        blockedQuantity: { gt: 0 },
      },
      select: {
        inventoryItemId: true,
        blockedQuantity: true,
      },
    })

    // Calculate total procurement blocked quantity
    const procurementBlockedQty = procurementItems.reduce(
      (sum, item) => sum + (item.blockedQuantity || 0),
      0
    )

    // blockQty = procurement blockedQuantity (inventory blockQty not included as per user requirement)
    const blockQty = procurementBlockedQty

    // Calculate availableQuantity = quantity - blockQty
    const availableQuantity = Math.max(0, totalQuantity - blockQty)

    // Transform to match the frontend interface
    const transformedItem = {
      id: inventoryItemId, // Use inventoryItemId as the main id
      // InventoryItem fields
      name: inventoryItem?.name || '',
      description: inventoryItem?.description || null,
      sku: inventoryItem?.sku || null,
      category: inventoryItem?.category || '',
      unit: inventoryItem?.unit || '',
      brand: inventoryItem?.brand || null,
      model: inventoryItem?.model || null,
      specifications: inventoryItem?.specifications || null,
      status: inventoryItem?.status || 'active',
      minStock: inventoryItem?.minStock || 0,
      capacity: inventoryItem?.capacity || null,
      location: inventoryItem?.location || null,
      // Aggregated inventory fields
      quantity: totalQuantity,
      blockQty: blockQty, // Use procurement blockedQuantity instead of inventory blockQty
      availableQuantity: availableQuantity, // Calculate availableQuantity = quantity - blockQty
      unitPrice: latestPrice,
      // Serial numbers (all serial numbers - filtering done client-side)
      serialNumbersCount: allSerialNumbersTotal.length, // Total count for stats
      serialNumbers: allSerialNumbersTotal, // All serial numbers (client-side filtering)
      serialNumbersTotal: allSerialNumbersTotal, // All serial numbers for stats calculation
      // Price info
      latestPrice: latestPrice,
      latestTaxRate: latestTaxRate,
      latestPriceDate: latestPriceDate,
      // Supplier info
      suppliers: suppliers, // Include all suppliers
      supplier: suppliers.length > 0 ? suppliers[0] : null, // Keep first supplier for backward compatibility
      // InventoryItem relation for reference
      inventoryItem: inventoryItem,
      // Timestamps
      createdAt: baseRecord.createdAt,
      updatedAt: baseRecord.updatedAt,
      // All inventory records for reference
      allInventoryRecords: allInventoryRecords.map((r: any) => ({
        id: r.id,
        quantity: r.quantity,
        blockQty: r.blockQty,
        supplier: r.supplier,
        unitPrice: r.unitPrice,
        serialNumber: r.serialNumber,
        isSoldOut: r.isSoldOut,
        createdAt: r.createdAt,
      })),
    }

    return NextResponse.json({
      success: true,
      data: transformedItem,
    })
  } catch (error) {
    console.error("Get inventory stock error:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch inventory record" },
      { status: 500 }
    )
  }
}

