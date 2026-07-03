import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"
import { ActivityLogService } from "@/lib/services/activity-log.service"

const createReceivingSchema = z.object({
  purchaseOrderId: z.string().min(1, "Purchase order ID is required"),
  receivingNumber: z.string().min(1, "Receiving number is required"),
  receivedDate: z.string().optional(),
  notes: z.string().optional(),
  items: z
    .array(
      z.object({
        inventoryItemId: z.string().min(1, "Inventory item ID is required"),
        quantityReceived: z.number().min(0, "Quantity received must be non-negative"),
        condition: z.enum(["good", "damaged", "defective"]).default("good"),
        notes: z.string().optional(),
        serialNumbers: z.array(z.string()).optional(),
        unitPrice: z.number().optional(),
      }),
    )
    .min(1, "At least one item is required"),
})

const receivingQuerySchema = z.object({
  page: z.string().optional().default("1"),
  limit: z.string().optional().default("20"),
  status: z.string().optional(),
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
    const validatedQuery = receivingQuerySchema.parse(queryParams)

    const page = Number.parseInt(validatedQuery.page)
    const limit = Number.parseInt(validatedQuery.limit)
    const skip = (page - 1) * limit

    // POs eligible for receiving: must be sent to supplier first (draft stays on PO page only)
    const pendingStatuses = ["sent", "partially_received"]

    // If a specific status filter is provided, narrow to that status (only within pending set)
    const statusesToQuery =
      validatedQuery.status && validatedQuery.status !== "all" && pendingStatuses.includes(validatedQuery.status)
        ? [validatedQuery.status]
        : pendingStatuses

    let where: any = {
      companyId: user.companyId,
      status: { in: statusesToQuery },
    }

    if (validatedQuery.search) {
      where = {
        AND: [
          { companyId: user.companyId },
          { status: { in: statusesToQuery } },
          {
            OR: [
              { orderNumber: { contains: validatedQuery.search } },
              { supplier: { name: { contains: validatedQuery.search } } },
              { supplier: { phone: { contains: validatedQuery.search } } },
            ],
          },
        ],
      }
    }

    // Get purchase orders with their receiving status
    const [purchaseOrders, totalCount] = await Promise.all([
      prisma.purchaseOrder.findMany({
        where,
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
            include: {
              item: {
                select: {
                  id: true,
                  name: true,
                  unit: true,
                  brand: true,
                  model: true,
                  category: true,
                  capacity: true,
                },
              },
            },
          },
          receivings: {
            include: {
              items: true,
            },
          },
        },
        orderBy: { expectedDeliveryDate: "asc" },
        skip,
        take: limit,
      }),
      prisma.purchaseOrder.count({ where }),
    ])

    const pendingReceipts = purchaseOrders.map((po) => {
      const totalItems = po.items.reduce((sum, item) => sum + item.quantity, 0)
      const receivedItems = po.receivings.reduce(
        (sum, receiving) => sum + receiving.items.reduce((itemSum, item) => itemSum + item.quantityReceived, 0),
        0,
      )

      let status = "pending_receipt"
      if (receivedItems === 0) {
        status = "pending_receipt"
      } else if (receivedItems < totalItems) {
        status = "partially_received"
      } else {
        status = "fully_received"
      }

      // Add received quantities to items for UI display
      const itemsWithReceived = po.items.map((item) => ({
        ...item,
        receivedQty: po.receivings.reduce((sum, receiving) => {
          const receivingItem = receiving.items.find((ri) => ri.inventoryItemId === item.itemId)
          return sum + (receivingItem?.quantityReceived || 0)
        }, 0),
      }))

      return {
        ...po,
        items: itemsWithReceived,
        poStatus: po.status,        // actual DB status: draft | sent | partially_received
        receivingStatus: status,    // computed: pending_receipt | partially_received | fully_received
        totalItems,
        receivedItems,
        progress: totalItems > 0 ? Math.round((receivedItems / totalItems) * 100) : 0,
      }
    })

    const totalPages = Math.ceil(totalCount / limit)

    return NextResponse.json({
      success: true,
      data: {
        pendingReceipts,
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
    console.error("Get receiving orders error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.issues[0].message }, { status: 400 })
    }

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
    const validatedData = createReceivingSchema.parse(body)

    // Verify purchase order exists and belongs to user's company
    const purchaseOrder = await prisma.purchaseOrder.findFirst({
      where: {
        id: validatedData.purchaseOrderId,
        companyId: user.companyId,
      },
      include: {
        items: {
          include: {
            item: true,
          },
        },
        supplier: true,
      },
    })

    if (!purchaseOrder) {
      return NextResponse.json({ success: false, error: "Purchase order not found" }, { status: 404 })
    }

    // Create receiving record with items in a transaction
    const receiving = await prisma.$transaction(async (tx) => {
      const newReceiving = await tx.receiving.create({
        data: {
          receivingNumber: validatedData.receivingNumber,
          purchaseOrderId: validatedData.purchaseOrderId,
          receivedDate: validatedData.receivedDate ? new Date(validatedData.receivedDate) : new Date(),
          notes: validatedData.notes,
        },
      })

      // Create receiving items
      await tx.receivingItem.createMany({
        data: validatedData.items.map((item) => ({
          receivingId: newReceiving.id,
          inventoryItemId: item.inventoryItemId,
          quantityReceived: item.quantityReceived,
          condition: item.condition,
          notes: item.notes,
        })),
      })

      // Update purchase order item received quantities and create/update inventory records
      for (const item of validatedData.items) {
        const poItem = purchaseOrder.items.find((poi) => poi.itemId === item.inventoryItemId)
        if (poItem) {
          // Update purchase order item received quantity
          await tx.purchaseOrderItem.update({
            where: { id: poItem.id },
            data: {
              receivedQty: poItem.receivedQty + item.quantityReceived,
            },
          })

          const supplierId = purchaseOrder.supplierId
          const unitPrice = item.unitPrice ?? Number(poItem.unitPrice)
          const poId = validatedData.purchaseOrderId
          const poTaxRate = (purchaseOrder as any).taxRate ? Number((purchaseOrder as any).taxRate) : null

          // NEW LOGIC: Handle serial numbers
          if (item.serialNumbers && item.serialNumbers.length > 0) {
            // Multiple serial numbers - create one row per serial number
            for (const serialNumber of item.serialNumbers) {
              // Validate serial number is unique within company
              const existingSerialNumber = await tx.inventory.findFirst({
                where: {
                  companyId: user.companyId,
                  serialNumber: serialNumber,
                },
              })

              if (existingSerialNumber) {
                throw new Error(`Serial number already exists: ${serialNumber}`)
              }

              // Create inventory record for each serial number
              await tx.inventory.create({
                data: {
                  companyId: user.companyId,
                  inventoryItemId: item.inventoryItemId,
                  supplierId: supplierId,
                  poId: poId,
                  serialNumber: serialNumber,
                  quantity: 1,
                  unitPrice: unitPrice,
                  taxRate: poTaxRate,
                },
              })
            }
          } else {
            // No serial numbers - create single row with serialNumber = null
            const existingInventory = await tx.inventory.findFirst({
              where: {
                supplierId: supplierId,
                inventoryItemId: item.inventoryItemId,
                companyId: user.companyId,
                serialNumber: null, // Check for null serial number records
              },
            })

            if (existingInventory) {
              // Update existing inventory quantity
              await tx.inventory.update({
                where: { id: existingInventory.id },
                data: {
                  quantity: { increment: item.quantityReceived },
                  unitPrice: unitPrice,
                  taxRate: poTaxRate,
                  poId: poId,
                },
              })
            } else {
              // Create new inventory record
              await tx.inventory.create({
                data: {
                  companyId: user.companyId,
                  inventoryItemId: item.inventoryItemId,
                  supplierId: supplierId,
                  poId: poId,
                  serialNumber: null,
                  quantity: item.quantityReceived,
                  unitPrice: unitPrice,
                  taxRate: poTaxRate,
                },
              })
            }
          }
        }
      }

      // Update purchase order status if fully received
      const totalOrdered = purchaseOrder.items.reduce((sum, item) => sum + item.quantity, 0)
      const totalReceived =
        purchaseOrder.items.reduce((sum, item) => sum + item.receivedQty, 0) +
        validatedData.items.reduce((sum, item) => sum + item.quantityReceived, 0)

      if (totalReceived >= totalOrdered) {
        await tx.purchaseOrder.update({
          where: { id: validatedData.purchaseOrderId },
          data: { status: "delivered" },
        })
      }

      return newReceiving
    })

    // Log user activity for receiving record creation
    try {
      const { ipAddress, userAgent } = ActivityLogService.extractRequestContext(request as unknown as Request)
      await ActivityLogService.logUserActivity({
        userId: user.id,
        action: "receiving_created",
        description: `Created receiving record ${receiving.receivingNumber}`,
        ipAddress,
        userAgent,
        metadata: JSON.stringify({
          receivingId: receiving.id,
          receivingNumber: receiving.receivingNumber,
          purchaseOrderId: validatedData.purchaseOrderId,
          itemsCount: validatedData.items.length,
          totalQuantityReceived: validatedData.items.reduce((sum, item) => sum + item.quantityReceived, 0),
        }) as any,
      })
    } catch (e) {
      console.error("Failed to log receiving creation activity:", e)
    }

    return NextResponse.json({
      success: true,
      data: receiving,
      message: "Receiving record created successfully",
    })
  } catch (error) {
    console.error("Create receiving error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.issues[0].message }, { status: 400 })
    }

    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
