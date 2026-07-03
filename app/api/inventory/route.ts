import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"

const createInventoryItemSchema = z.object({
  name: z.string().min(1, "Item name is required"),
  description: z.string().optional(),
  category: z.string().optional(),
  sku: z.string().optional(),
  unit: z.string().default("pieces"),
  currentStock: z.number().int().min(0).default(0),
  minimumStock: z.number().int().min(0).default(0),
  unitCost: z.number().positive().optional(),
  supplierId: z.string().optional(),
  location: z.string().optional(),
  notes: z.string().optional(),
})

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const page = Number.parseInt(searchParams.get("page") || "1")
    const limit = Number.parseInt(searchParams.get("limit") || "20")
    const tab = searchParams.get("tab") || "ac-systems" // Added tab parameter for filtering
    const category = searchParams.get("category")
    const supplierId = searchParams.get("supplierId")
    const status = searchParams.get("status")
    const search = searchParams.get("search")
    const priceMinRaw = searchParams.get("priceMin")
    const priceMaxRaw = searchParams.get("priceMax")
    const priceMin = priceMinRaw !== null && priceMinRaw !== "" ? Number(priceMinRaw) : undefined
    const priceMax = priceMaxRaw !== null && priceMaxRaw !== "" ? Number(priceMaxRaw) : undefined
    const skip = (page - 1) * limit

    // Build where clause - category, name, status are on InventoryItem, not Inventory
    const where: any = {
      companyId: user.companyId,
    }

    // Build inventoryItem filter for fields that exist on InventoryItem
    const inventoryItemFilter: any = {}

    if (tab === "ac-systems") {
      inventoryItemFilter.category = {
        in: ["AC Systems", "VRF", "VRV", "Chiller", "Split System", "Package Unit"],
      }
    } else if (tab === "other") {
      inventoryItemFilter.category = {
        notIn: ["AC Systems", "VRF", "VRV", "Chiller", "Split System", "Package Unit"],
      }
    }

    if (category && category !== "all") {
      inventoryItemFilter.category = category
    }

    if (status && status !== "all") {
      inventoryItemFilter.status = status
    }

    if (search) {
      inventoryItemFilter.OR = [
        { name: { contains: search } },
        { description: { contains: search } },
        { sku: { contains: search } },
        { brand: { contains: search } },
        { model: { contains: search } },
      ]
    }

    // Only add inventoryItem filter if there are any conditions
    if (Object.keys(inventoryItemFilter).length > 0) {
      where.inventoryItem = inventoryItemFilter
    }

    // Supplier filter is on Inventory
    if (supplierId && supplierId !== "all") {
      where.supplierId = supplierId
    }

    // Apply price range filter on unitPrice when provided (this is on Inventory)
    if (typeof priceMin === 'number' || typeof priceMax === 'number') {
      where.unitPrice = {}
      if (typeof priceMin === 'number') {
        where.unitPrice.gte = priceMin
      }
      if (typeof priceMax === 'number') {
        where.unitPrice.lte = priceMax
      }
    }

    // Get inventory items with pagination (from Inventory table)
    const [items, totalCount] = await Promise.all([
      prisma.inventory.findMany({
        where,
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
              category: true,
              sku: true,
              brand: true,
              model: true,
              description: true,
              unit: true,
              status: true,
              specifications: true,
              capacity: true,
              location: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.inventory.count({ where }),
    ])
    const totalPages = Math.ceil(totalCount / limit)

    // Transform items to flatten inventoryItem fields for backward compatibility
    const transformedItems = items.map((item: any) => {
      const inventoryItem = item.inventoryItem
      if (!inventoryItem) {
        // If no inventoryItem, return basic structure
        return {
          id: item.id,
          name: 'Unknown Item',
          quantity: item.quantity,
          unitPrice: item.unitPrice || null,
          isSoldOut: item.isSoldOut,
          serialNumber: item.serialNumber || null,
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
          supplier: item.supplier,
          category: 'General',
          unit: 'pieces',
          status: 'active',
        }
      }

      // Flatten inventoryItem fields to match expected frontend structure
      return {
        id: item.id,
        inventoryItemId: inventoryItem.id,
        name: inventoryItem.name,
        description: inventoryItem.description || null,
        category: inventoryItem.category,
        sku: inventoryItem.sku || null,
        brand: inventoryItem.brand || null,
        model: inventoryItem.model || null,
        unit: inventoryItem.unit,
        status: inventoryItem.status,
        specifications: inventoryItem.specifications || null,
        capacity: inventoryItem.capacity || null,
        location: inventoryItem.location || null,
        // Inventory-specific fields
        quantity: item.quantity,
        unitPrice: item.unitPrice || null,
        isSoldOut: item.isSoldOut,
        serialNumber: item.serialNumber || null,
        supplierId: item.supplierId || null,
        supplier: item.supplier,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      }
    })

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
    console.error("Get inventory error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request) as any
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = createInventoryItemSchema.parse(body) as any;

    // Check if SKU already exists for this company
    if (validatedData.sku) {
      const existingSku = await prisma.inventoryItem.findFirst({
        where: {
          companyId: user.companyId,
          sku: validatedData.sku,
        },
      })

      if (existingSku) {
        return NextResponse.json({ success: false, error: "SKU already exists" }, { status: 409 })
      }
    }

    // Create inventory item
    const item = await (prisma as any).inventory.create({
      data: {
        companyId: user.companyId!,
        name: validatedData.name,
        description: validatedData.description,
        category: validatedData.category,
        sku: validatedData.sku,
        unit: validatedData.unit,
        quantity: validatedData.quantity || 0,
        minStock: validatedData.minStock,
        unitPrice: validatedData.unitPrice,
        supplierId: validatedData.supplierId,
        location: validatedData.location,
      },
      include: {
        supplier: {
          select: {
            name: true,
          },
        },
      },
    })

    return NextResponse.json({
      success: true,
      data: item,
      message: "Inventory item created successfully",
    })
  } catch (error) {
    console.error("Create inventory item error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.errors[0].message }, { status: 400 })
    }

    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
