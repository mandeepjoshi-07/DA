import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"

const inventoryItemsQuerySchema = z.object({
  page: z.string().optional().default("1"),
  limit: z.string().optional().default("100"),
  category: z.string().optional(),
  search: z.string().optional(),
  projectId: z.string().optional(), // Add projectId flag
})

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const queryParams = {
      page: searchParams.get("page") || "1",
      limit: searchParams.get("limit") || "100",
      category: searchParams.get("category") || undefined,
      search: searchParams.get("search") || undefined,
      projectId: searchParams.get("projectId") || undefined, // Add projectId
    }

    const validatedQuery = inventoryItemsQuerySchema.parse(queryParams)
    const page = Number.parseInt(validatedQuery.page)
    const limit = Math.min(Number.parseInt(validatedQuery.limit), 500) // Max 500
    const skip = (page - 1) * limit

    // Build where clause for InventoryItem table
    const inventoryItemWhere: any = {
      companyId: user.companyId,
      status: 'active', // Only active items
    }

    if (validatedQuery.category && validatedQuery.category !== "all") {
      inventoryItemWhere.category = validatedQuery.category
    }

    if (validatedQuery.search) {
      // mode: "insensitive" is not supported by MySQL — use plain contains (MySQL is case-insensitive by default)
      inventoryItemWhere.OR = [
        { name: { contains: validatedQuery.search } },
        { description: { contains: validatedQuery.search } },
        { sku: { contains: validatedQuery.search } },
      ]
    }

    // Fetch InventoryItems directly (not from Inventory table)
    const [inventoryItems, totalCount] = await Promise.all([
      prisma.inventoryItem.findMany({
        where: inventoryItemWhere,
        orderBy: {
          name: "asc",
        },
        skip,
        take: limit,
      }),
      prisma.inventoryItem.count({ where: inventoryItemWhere }),
    ])

    // Get all procurement items with blockedQuantity > 0 for calculating available quantity
    const procurementItems = await prisma.procurementItem.findMany({
      where: {
        companyId: user.companyId as string,
        inventoryItemId: { not: null },
        blockedQuantity: { gt: 0 },
        // If projectId is provided, exclude that project's blocked quantity
        ...(validatedQuery.projectId ? {
          procurement: {
            projectId: { not: validatedQuery.projectId },
          },
        } : {}),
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

    // Batch-fetch all inventory stock records in a single query (avoids N+1)
    const itemIds = inventoryItems.map(i => i.id)
    const allInventoryRecords = itemIds.length > 0
      ? await prisma.inventory.findMany({
          where: {
            inventoryItemId: { in: itemIds },
            companyId: user.companyId,
            isSoldOut: false,
          },
          select: {
            inventoryItemId: true,
            quantity: true,
            serialNumber: true,
          },
        })
      : []

    // Group stock records by inventoryItemId
    const stockByItemId = new Map<string, { totalQty: number; serialCount: number }>()
    for (const record of allInventoryRecords) {
      if (!record.inventoryItemId) continue
      const existing = stockByItemId.get(record.inventoryItemId) || { totalQty: 0, serialCount: 0 }
      stockByItemId.set(record.inventoryItemId, {
        totalQty:    existing.totalQty + (record.quantity || 0),
        serialCount: existing.serialCount + (record.serialNumber !== null ? 1 : 0),
      })
    }

    const validItems = inventoryItems.map(inventoryItem => {
      const stock             = stockByItemId.get(inventoryItem.id) || { totalQty: 0, serialCount: 0 }
      const procurementBlockedQty = procurementBlockedMap.get(inventoryItem.id) || 0
      const availableQuantity = Math.max(0, stock.totalQty - procurementBlockedQty)
      return {
        id:               inventoryItem.id,
        name:             inventoryItem.name,
        description:      inventoryItem.description,
        category:         inventoryItem.category,
        sku:              inventoryItem.sku,
        unit:             inventoryItem.unit,
        brand:            inventoryItem.brand,
        model:            inventoryItem.model,
        status:           inventoryItem.status,
        quantity:         stock.totalQty,
        blockQty:         procurementBlockedQty,
        availableQuantity,
        serialNumbersCount: stock.serialCount,
        createdAt:        inventoryItem.createdAt,
        updatedAt:        inventoryItem.updatedAt,
      }
    })

    const totalPages = Math.ceil(totalCount / limit)

    return NextResponse.json({
      success: true,
      data: {
        items: validItems,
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
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: "Validation error", details: error.errors },
        { status: 400 }
      )
    }
    console.error("Get inventory items error:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch inventory items" },
      { status: 500 }
    )
  }
}

