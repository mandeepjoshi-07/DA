import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"

const receiptsQuerySchema = z.object({
  page: z.string().optional().default("1"),
  limit: z.string().optional().default("20"),
  search: z.string().optional(),
})

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const queryParams = Object.fromEntries(searchParams.entries())
    const validatedQuery = receiptsQuerySchema.parse(queryParams)

    const page = Number.parseInt(validatedQuery.page)
    const limit = Number.parseInt(validatedQuery.limit)
    const skip = (page - 1) * limit

    // Build where clause for receipts — only include receipts that have at least one item with quantity > 0
    const baseWhere = {
      purchaseOrder: { companyId: user.companyId },
      items: { some: { quantityReceived: { gt: 0 } } },
    }

    let where: any = baseWhere

    if (validatedQuery.search) {
      where = {
        AND: [
          baseWhere,
          {
            OR: [
              { receivingNumber: { contains: validatedQuery.search } },
              { purchaseOrder: { orderNumber: { contains: validatedQuery.search } } },
              { purchaseOrder: { supplier: { name: { contains: validatedQuery.search } } } },
              { purchaseOrder: { supplier: { phone: { contains: validatedQuery.search } } } },
            ],
          },
        ],
      }
    }

    // Get receipts with related data
    const [receipts, totalCount] = await Promise.all([
      prisma.receiving.findMany({
        where,
        include: {
          purchaseOrder: {
            include: {
              supplier: {
                select: {
                  id: true,
                  name: true,
                  contactPerson: true,
                  email: true,
                  phone: true,
                },
              },
              items: {
                select: {
                  id: true,
                  itemId: true,
                  quantity: true,
                  unitPrice: true,
                  specifications: true,
                  item: {
                    select: {
                      unit: true,
                    },
                  },
                },
              },
            },
          },
          items: {
            include: {
              inventoryItem: {
                select: {
                  id: true,
                  name: true,
                  unit: true,
                  brand: true,
                  model: true,
                  category: true,
                  specifications: true,
                },
              },
            },
          },
        },
        orderBy: { receivedDate: "desc" },
        skip,
        take: limit,
      }),
      prisma.receiving.count({ where }),
    ])

    const totalPages = Math.ceil(totalCount / limit)

    // Fetch serial numbers for each receipt item
    const receiptsWithSerialNumbers = await Promise.all(
      receipts.map(async (receipt) => {
        const itemsWithSerialNumbers = await Promise.all(
          receipt.items.map(async (item) => {
            // Find the Inventory records created for this receiving item
            // by matching inventoryItemId and poId (from receiving's purchaseOrderId)
            const inventories = await prisma.inventory.findMany({
              where: {
                inventoryItemId: item.inventoryItemId,
                companyId: user.companyId,
                purchaseOrder: {
                  receivings: {
                    some: {
                      id: receipt.id,
                    },
                  },
                },
              },
            })

            return {
              ...item,
              serialNumbers: inventories
                .filter((inv) => inv.serialNumber)
                .map((inv) => inv.serialNumber) || [],
            }
          }),
        )

        return {
          ...receipt,
          items: itemsWithSerialNumbers,
        }
      }),
    )

    return NextResponse.json({
      success: true,
      data: {
        receipts: receiptsWithSerialNumbers,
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
    console.error("Get receipts error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.issues[0].message }, { status: 400 })
    }

    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
