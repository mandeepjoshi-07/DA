import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"

const createStockReturnSchema = z.object({
  projectId: z.string().optional().nullable().transform(v => (v === "" ? null : v ?? null)),
  notes: z.string().optional().nullable(),
  items: z
    .array(
      z.object({
        stockOutItemId: z.string().min(1, "Stock out item ID is required"),
        inventoryId: z.string().min(1, "Inventory ID is required"),
        quantity: z.number().int().min(1, "Quantity must be at least 1"),
        condition: z.enum(["good", "damaged"]).default("good"),
        remarks: z.string().optional().nullable(),
      })
    )
    .min(1, "At least one item is required"),
})

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const projectId = searchParams.get("projectId") || undefined
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "20")
    const skip = (page - 1) * limit

    const where: any = { companyId: user.companyId }
    if (projectId) where.projectId = projectId

    const [stockReturns, totalCount] = await Promise.all([
      prisma.stockReturn.findMany({
        where,
        skip,
        take: limit,
        orderBy: { returnedAt: "desc" },
        include: {
          project: { select: { id: true, name: true, clientName: true } },
          returnedBy: { select: { id: true, firstName: true, lastName: true } },
          items: {
            include: {
              inventory: {
                include: {
                  inventoryItem: { select: { id: true, name: true, category: true, unit: true } },
                },
              },
              stockOutItem: { select: { id: true, quantity: true, serialNumber: true } },
            },
          },
        },
      }),
      prisma.stockReturn.count({ where }),
    ])

    return NextResponse.json({
      success: true,
      data: {
        stockReturns,
        pagination: {
          page,
          limit,
          totalCount,
          totalPages: Math.ceil(totalCount / limit),
          hasNext: page * limit < totalCount,
          hasPrev: page > 1,
        },
      },
    })
  } catch (error) {
    console.error("GET /api/stock-return error:", error)
    return NextResponse.json({ success: false, error: "Failed to fetch stock returns" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const validated = createStockReturnSchema.parse(body)

    // Validate all stockOutItems exist, belong to this company, and are Returnable
    const stockOutItemIds = validated.items.map(i => i.stockOutItemId)
    const stockOutItems = await prisma.stockOutItem.findMany({
      where: { id: { in: stockOutItemIds }, companyId: user.companyId },
      include: {
        inventory: {
          include: { inventoryItem: { select: { id: true, name: true, category: true } } },
        },
      },
    })

    if (stockOutItems.length !== stockOutItemIds.length) {
      return NextResponse.json({ success: false, error: "One or more issued items not found" }, { status: 400 })
    }

    // Validate return quantities do not exceed issued quantities (accounting for prior returns)
    for (const item of validated.items) {
      const issued = stockOutItems.find(s => s.id === item.stockOutItemId)!
      const alreadyReturned = await prisma.stockReturnItem.aggregate({
        where: { stockOutItemId: item.stockOutItemId },
        _sum: { quantity: true },
      })
      const returnedSoFar = alreadyReturned._sum.quantity ?? 0
      const maxReturnable = issued.quantity - returnedSoFar
      if (item.quantity > maxReturnable) {
        return NextResponse.json(
          {
            success: false,
            error: `Return quantity (${item.quantity}) exceeds available quantity for "${issued.inventory.inventoryItem?.name}" (max returnable: ${maxReturnable})`,
          },
          { status: 400 }
        )
      }
    }

    // Create stock return + restore inventory quantities in a transaction
    const stockReturn = await prisma.$transaction(async (tx) => {
      const created = await tx.stockReturn.create({
        data: {
          projectId: validated.projectId,
          companyId: user.companyId!,
          returnedById: user.id,
          notes: validated.notes ?? null,
          items: {
            create: validated.items.map(item => ({
              stockOutItemId: item.stockOutItemId,
              inventoryId: item.inventoryId,
              quantity: item.quantity,
              condition: item.condition,
              remarks: item.remarks ?? null,
              companyId: user.companyId!,
            })),
          },
        },
        include: {
          items: true,
          project: { select: { id: true, name: true } },
          returnedBy: { select: { id: true, firstName: true, lastName: true } },
        },
      })

      // Restore inventory quantities for returned items
      for (const item of validated.items) {
        await tx.inventory.update({
          where: { id: item.inventoryId },
          data: {
            quantity: { increment: item.quantity },
            // If inventory was sold out, mark it back as available
            isSoldOut: false,
          },
        })
      }

      return created
    })

    return NextResponse.json({ success: true, data: stockReturn }, { status: 201 })
  } catch (error: any) {
    if (error?.name === "ZodError") {
      const msg = error.errors?.[0]?.message ?? error.issues?.[0]?.message ?? "Validation error"
      return NextResponse.json({ success: false, error: msg }, { status: 400 })
    }
    console.error("POST /api/stock-return error:", error)
    return NextResponse.json({ success: false, error: "Failed to create stock return" }, { status: 500 })
  }
}
