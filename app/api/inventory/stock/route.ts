import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"

const inventoryStockQuerySchema = z.object({
  page: z.string().optional().default("1"),
  limit: z.string().optional().default("20"),
  tab: z.string().optional(),
  search: z.string().optional(),
  category: z.string().optional(),
  supplierId: z.string().optional(),
  inventoryItemId: z.string().optional(),
  status: z.string().optional(),
  priceMin: z.string().optional(),
  priceMax: z.string().optional(),
  sortBy: z.string().optional().default("name"),
  sortOrder: z.enum(["asc", "desc"]).optional().default("asc"),
})

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const queryParams = {
      page: searchParams.get("page") || "1",
      limit: searchParams.get("limit") || "20",
      tab: searchParams.get("tab") || undefined,
      search: searchParams.get("search") || undefined,
      category: searchParams.get("category") || undefined,
      supplierId: searchParams.get("supplierId") || undefined,
      inventoryItemId: searchParams.get("inventoryItemId") || undefined,
      status: searchParams.get("status") || undefined,
      priceMin: searchParams.get("priceMin") || undefined,
      priceMax: searchParams.get("priceMax") || undefined,
      sortBy: searchParams.get("sortBy") || "name",
      sortOrder: (searchParams.get("sortOrder") || "asc") as "asc" | "desc",
    }

    const validatedQuery = inventoryStockQuerySchema.parse(queryParams)

    const page = Number.parseInt(validatedQuery.page)
    const limit = Number.parseInt(validatedQuery.limit)
    const skip = (page - 1) * limit

    // Build orderBy clause for inventory records (for price/date sorting)
    const orderBy: any = {}
    if (validatedQuery.sortBy === "quantity") {
      orderBy.quantity = validatedQuery.sortOrder
    } else if (validatedQuery.sortBy === "unitPrice") {
      orderBy.unitPrice = validatedQuery.sortOrder
    } else if (validatedQuery.sortBy === "createdAt") {
      orderBy.createdAt = validatedQuery.sortOrder
    } else if (validatedQuery.sortBy === "updatedAt") {
      orderBy.updatedAt = validatedQuery.sortOrder
    }
    // Note: name sorting will be handled after grouping

    // Build inventory where clause for fetching inventory records first
    const inventoryWhere: any = {
      companyId: user.companyId,
      // Include all inventory records, including sold out items
    }

    if (validatedQuery.inventoryItemId) {
      inventoryWhere.inventoryItemId = validatedQuery.inventoryItemId
    }

    if (validatedQuery.supplierId && validatedQuery.supplierId !== "all") {
      inventoryWhere.supplierId = validatedQuery.supplierId
    }

    // Apply price range filter
    if (validatedQuery.priceMin || validatedQuery.priceMax) {
      inventoryWhere.unitPrice = {}
      if (validatedQuery.priceMin) {
        const priceMin = Number.parseFloat(validatedQuery.priceMin)
        if (!Number.isNaN(priceMin)) {
          inventoryWhere.unitPrice.gte = priceMin
        }
      }
      if (validatedQuery.priceMax) {
        const priceMax = Number.parseFloat(validatedQuery.priceMax)
        if (!Number.isNaN(priceMax)) {
          inventoryWhere.unitPrice.lte = priceMax
        }
      }
    }

    // Build inventoryItem filter for inventory records
    const inventoryItemWhere: any = {
      companyId: user.companyId,
    }

    // Handle tab-based category filtering
    if (validatedQuery.tab === "ac-systems") {
      inventoryItemWhere.category = {
        in: ["AC Systems", "VRF", "VRV", "Chiller", "Split System", "Package Unit"],
      }
    } else if (validatedQuery.tab === "other-items") {
      inventoryItemWhere.category = {
        notIn: ["AC Systems", "VRF", "VRV", "Chiller", "Split System", "Package Unit"],
      }
    }

    // Override tab-based category filter if specific category is provided
    if (validatedQuery.category && validatedQuery.category !== "all") {
      inventoryItemWhere.category = validatedQuery.category
    }

    if (validatedQuery.status && validatedQuery.status !== "all") {
      inventoryItemWhere.status = validatedQuery.status
    }

    if (validatedQuery.search) {
      inventoryItemWhere.OR = [
        { name: { contains: validatedQuery.search } },
        { description: { contains: validatedQuery.search } },
        { sku: { contains: validatedQuery.search } },
        { brand: { contains: validatedQuery.search } },
        { model: { contains: validatedQuery.search } },
      ]
    }

    // Apply inventoryItem filter to inventory where clause
    if (Object.keys(inventoryItemWhere).length > 0) {
      inventoryWhere.inventoryItem = inventoryItemWhere
    }

    // Add supplier phone number to search if search query exists
    // We use OR to match either inventoryItem fields OR supplier phone
    // For supplier phone match, we still respect category/status filters by including them
    if (validatedQuery.search) {
      if (inventoryWhere.inventoryItem) {
        // Store the original inventoryItem filter (includes category, status, and item field search)
        const originalInventoryItemFilter = { ...inventoryWhere.inventoryItem }
        
        // Create OR condition: match items where inventoryItem matches OR supplier phone matches
        // For supplier phone match, we still want to respect category/status filters
        const supplierPhoneFilter: any = {
          supplier: { phone: { contains: validatedQuery.search } },
        }
        
        // Build inventoryItem filter for supplier phone branch (respect category/status but not item field search)
        const supplierBranchInventoryItemFilter: any = {
          companyId: user.companyId,
        }
        
        // Copy category filter if it exists
        if (originalInventoryItemFilter.category) {
          supplierBranchInventoryItemFilter.category = originalInventoryItemFilter.category
        }
        
        // Copy status filter if it exists
        if (originalInventoryItemFilter.status) {
          supplierBranchInventoryItemFilter.status = originalInventoryItemFilter.status
        }
        
        // Only add inventoryItem filter if we have category or status filters
        if (Object.keys(supplierBranchInventoryItemFilter).length > 1) {
          supplierPhoneFilter.inventoryItem = supplierBranchInventoryItemFilter
        }
        
        inventoryWhere.OR = [
          { inventoryItem: originalInventoryItemFilter },
          supplierPhoneFilter,
        ]
        // Remove the direct inventoryItem filter since it's now in OR
        delete inventoryWhere.inventoryItem
      } else {
        // If no inventoryItem filter exists, just add supplier phone search
        inventoryWhere.supplier = { phone: { contains: validatedQuery.search } }
      }
    }

    // Fetch all inventory records with relations (only items that exist in inventory table)
    const allInventoryRecords = await prisma.inventory.findMany({
      where: inventoryWhere,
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
            category: true,
            sku: true,
            unit: true,
            brand: true,
            model: true,
            status: true,
            minStock: true,
            capacity: true,
            location: true,
          },
        },
      },
      orderBy,
    })

    // Group items by inventoryItemId (only items that exist in inventory table)
    const groupedMap = new Map<string, any>()
    
    allInventoryRecords.forEach((item: any) => {
      const key = item.inventoryItemId || item.id // Use inventoryItemId as key, fallback to id
      
      // Only count quantity for non-sold-out items (sold out items should not be included in available stock)
      const recordQuantity = (!item.isSoldOut) ? (item.quantity || 0) : 0
      
      if (!groupedMap.has(key)) {
        // First occurrence - use this as the base item
        const inventoryItem = item.inventoryItem || {}
        groupedMap.set(key, {
          ...item,
          id: key, // Use inventoryItemId as the grouped item id
          name: inventoryItem.name || item.name,
          description: inventoryItem.description,
          category: inventoryItem.category,
          sku: inventoryItem.sku,
          unit: inventoryItem.unit,
          brand: inventoryItem.brand,
          model: inventoryItem.model,
          status: inventoryItem.status,
          minStock: inventoryItem.minStock,
          capacity: inventoryItem.capacity ?? null,
          location: inventoryItem.location ?? null,
          quantity: recordQuantity, // Only count non-sold-out items
          blockQty: item.blockQty || 0,
          serialNumbersCount: item.serialNumber ? 1 : 0,
          serialNumbers: item.serialNumber ? [{ serialNumber: item.serialNumber }] : [],
          suppliers: item.supplier && !item.isSoldOut ? [{
            id: item.supplier.id,
            name: item.supplier.name,
            quantity: recordQuantity,
            blockQty: item.blockQty || 0,
            inventoryId: item.id, // Keep reference to original inventory record
          }] : [],
          latestPrice: item.unitPrice,
          latestPriceDate: item.updatedAt,
          allInventoryIds: [item.id], // Track all inventory record IDs
        })
      } else {
        // Merge with existing grouped item
        const grouped = groupedMap.get(key)
        grouped.quantity += recordQuantity // Only add non-sold-out quantity
        // Note: blockQty from inventory table is not used, we use procurement blockedQuantity instead
        if (item.serialNumber) {
          grouped.serialNumbersCount += 1
          grouped.serialNumbers.push({ serialNumber: item.serialNumber })
        }
        grouped.allInventoryIds.push(item.id)
        
        // Add supplier if not already present (only for non-sold-out items)
        if (item.supplier && !item.isSoldOut) {
          const existingSupplier = grouped.suppliers.find((s: any) => s.id === item.supplier.id)
          if (existingSupplier) {
            existingSupplier.quantity += recordQuantity
            existingSupplier.blockQty = (existingSupplier.blockQty || 0) + (item.blockQty || 0)
          } else {
            grouped.suppliers.push({
              id: item.supplier.id,
              name: item.supplier.name,
              quantity: recordQuantity,
              blockQty: item.blockQty || 0,
              inventoryId: item.id,
            })
          }
        }
        
        // Update latest price if this item has a more recent price
        const itemPrice = item.unitPrice
        const itemPriceDate = item.updatedAt
        if (itemPriceDate && (!grouped.latestPriceDate || new Date(itemPriceDate) > new Date(grouped.latestPriceDate))) {
          grouped.latestPrice = itemPrice
          grouped.latestPriceDate = itemPriceDate
        }
      }
    })

    // Get all procurement items to calculate blocked quantities by inventoryItemId
    const procurementItems = await prisma.procurementItem.findMany({
      where: {
        companyId: user.companyId as string,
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

    // Convert map to array and calculate availableQuantity for each grouped item
    let groupedItems = Array.from(groupedMap.values()).map((item: any) => {
      // Get procurement blocked quantity for this inventoryItemId
      const procurementBlockedQty = procurementBlockedMap.get(item.id) || 0
      
      // blockQty = procurement blockedQuantity (inventory blockQty not included as per user requirement)
      const blockQty = procurementBlockedQty
      
      // Calculate availableQuantity = total quantity - blockQty (procurement blockedQuantity)
      const availableQuantity = Math.max(0, (item.quantity || 0) - blockQty)
      return {
        ...item,
        blockQty, // Update blockQty to show procurement blockedQuantity
        availableQuantity, // Add availableQuantity field
      }
    })
    
    // Apply sorting to grouped items
    if (validatedQuery.sortBy === "name") {
      groupedItems.sort((a, b) => {
        const aVal = a.name || ""
        const bVal = b.name || ""
        return validatedQuery.sortOrder === "asc" 
          ? aVal.localeCompare(bVal)
          : bVal.localeCompare(aVal)
      })
    } else if (orderBy.quantity) {
      groupedItems.sort((a, b) => {
        return orderBy.quantity === "asc" 
          ? a.quantity - b.quantity
          : b.quantity - a.quantity
      })
    } else if (orderBy.unitPrice) {
      groupedItems.sort((a, b) => {
        const aPrice = a.latestPrice || 0
        const bPrice = b.latestPrice || 0
        return orderBy.unitPrice === "asc" 
          ? aPrice - bPrice
          : bPrice - aPrice
      })
    }

    // Apply pagination to grouped items
    const totalCount = groupedItems.length
    const paginatedItems = groupedItems.slice(skip, skip + limit)

    // Transform items for response (keep supplier for backward compatibility - use first supplier)
    const transformedItems = paginatedItems.map((item: any) => ({
      ...item,
      supplier: item.suppliers && item.suppliers.length > 0 ? item.suppliers[0] : null, // Keep first supplier for backward compatibility
    }))

    const totalPages = Math.ceil(totalCount / limit)

    return NextResponse.json({
      success: true,
      data: {
        items: transformedItems,
        pagination: {
          page,
          limit,
          totalCount,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1,
        },
      },
    })
  } catch (error) {
    console.error("Get inventory stock error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.errors[0].message }, { status: 400 })
    }

    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}


