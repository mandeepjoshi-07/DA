import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { createInventoryItemSchema, inventoryItemQuerySchema } from "@/lib/validations/inventory-item.validation"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { ActivityLogService } from "@/lib/services/activity-log.service"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const queryParams = {
      page: parseInt(searchParams.get("page") || "1"),
      limit: parseInt(searchParams.get("limit") || "20"),
      search: searchParams.get("search") || undefined,
      category: searchParams.get("category") || undefined,
      status: searchParams.get("status") || undefined,
      supplierId: searchParams.get("supplierId") || undefined,
      sortBy: searchParams.get("sortBy") || "name",
      sortOrder: searchParams.get("sortOrder") || "asc",
    }

    const validatedQuery = inventoryItemQuerySchema.parse(queryParams)

    // Build where clause
    const where: any = {
      companyId: user.companyId,
    }

    if (validatedQuery.search) {
      where.OR = [
        { name: { contains: validatedQuery.search, } },
        { description: { contains: validatedQuery.search,} },
        { sku: { contains: validatedQuery.search,  } },
        { brand: { contains: validatedQuery.search,  } },
        { model: { contains: validatedQuery.search,  } },
        { specifications: { contains: validatedQuery.search,  } },
      ]
    }

    if (validatedQuery.category) {
      where.category = validatedQuery.category
    }

    if (validatedQuery.status) {
      where.status = validatedQuery.status
    }

    // Note: supplierId filter removed - InventoryItem doesn't have direct supplier relation
    // Supplier relationship is through Inventory model
    if (validatedQuery.supplierId) {
      // Filter through inventory relation if supplier filtering is needed
      where.inventory = {
        some: {
          supplierId: validatedQuery.supplierId,
        },
      }
    }

    // Build orderBy clause
    const orderBy: any = {}
    orderBy[validatedQuery.sortBy] = validatedQuery.sortOrder

    // Get total count
    const totalCount = await prisma.inventoryItem.count({ where })

    // Calculate pagination
    const totalPages = Math.ceil(totalCount / validatedQuery.limit)
    const skip = (validatedQuery.page - 1) * validatedQuery.limit

    // Get items
    const items = await prisma.inventoryItem.findMany({
      where,
      orderBy,
      skip,
      take: validatedQuery.limit,
      include: {
        maintenanceTemplate: {
          select: {
            id: true,
            name: true,
            frequency: true,
          },
        },
        PurchaseOrderItem: {
          select: {
            id: true,
          },
          take: 1,
        },
      },
    })

    // Add isPurchased flag to each item
    const itemsWithPurchaseStatus = items.map((item: any) => ({
      ...item,
      isPurchased: item.PurchaseOrderItem && item.PurchaseOrderItem.length > 0,
      PurchaseOrderItem: undefined, // Remove from response
    }))

    const pagination = {
      page: validatedQuery.page,
      limit: validatedQuery.limit,
      totalCount,
      totalPages,
      hasNext: validatedQuery.page < totalPages,
      hasPrev: validatedQuery.page > 1,
    }

    return NextResponse.json({
      success: true,
      data: {
        items: itemsWithPurchaseStatus,
        pagination,
      },
    })
  } catch (error) {
    console.error("Get inventory items error:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch inventory items" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }
console.log("user", user.companyId)
    const body = await request.json()
    const validatedData = createInventoryItemSchema.parse(body)

    // Check if SKU already exists for this company (only if SKU is not empty after trimming)
    if (validatedData.sku && validatedData.sku.trim()) {
      const existingItem = await prisma.inventoryItem.findFirst({
        where: {
          sku: validatedData.sku.trim(),
          companyId: user.companyId as any,
        },
      })

      if (existingItem) {
        return NextResponse.json(
          { success: false, error: "SKU already exists" },
          { status: 400 }
        )
      }
    }

    // Note: Serial numbers are stored in Inventory table, not InventoryItem
    // Serial number validation should be handled when creating Inventory records

    // Extract only fields that exist in InventoryItem model
    const { quantity, unitPrice, supplierId, ...itemData } = validatedData

    const item = await prisma.inventoryItem.create({
      data: {
        ...itemData,
        sku: validatedData.sku?.trim() || null,
        companyId: user.companyId as any,
        maintenanceTemplateId: validatedData.maintenanceTemplateId || null,
      },
      include: {
        maintenanceTemplate: {
          select: {
            id: true,
            name: true,
            frequency: true,
          },
        },
      },
    })

    // Note: Quantity is stored in Inventory table, not InventoryItem
    // Low stock notifications should be handled when Inventory records are created/updated

    // Log user activity for inventory item creation
    try {
      const { ipAddress, userAgent } = ActivityLogService.extractRequestContext(request as unknown as Request)
      await ActivityLogService.logUserActivity({
        userId: user.id,
        action: "inventory_item_created",
        description: `Created inventory item ${item.name}`,
        ipAddress,
        userAgent,
        metadata: JSON.stringify({
          itemId: item.id,
          itemName: item.name,
          sku: item.sku || undefined,
          category: item.category,
          minStock: item.minStock,
        }) as any,
      })
    } catch (e) {
      console.error("Failed to log inventory item creation activity:", e)
    }

    return NextResponse.json({
      success: true,
      data: item,
      message: "Inventory item created successfully",
    })
  } catch (error: any) {
    console.error("Create inventory item error:", error)
    
    // Handle Prisma unique constraint violations
    if (error.code === 'P2002') {
      const field = error.meta?.target?.[0]
      if (field === 'sku') {
        return NextResponse.json(
          { success: false, error: "SKU already exists" },
          { status: 400 }
        )
      } else {
        return NextResponse.json(
          { success: false, error: "A record with this information already existssss" },
          { status: 400 }
        )
      }
    }
    
    // Handle validation errors
    if (error instanceof Error && error.message.includes("validation")) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 400 }
      )
    }
    
    // Handle Zod validation errors
    if (error.name === 'ZodError') {
      return NextResponse.json(
        { success: false, error: error.errors.map((e: any) => e.message).join(', ') },
        { status: 400 }
      )
    }
    
    // Generic error handling
    return NextResponse.json(
      { 
        success: false, 
        error: error.message || "Failed to create inventory item" 
      },
      { status: 500 }
    )
  }
}
