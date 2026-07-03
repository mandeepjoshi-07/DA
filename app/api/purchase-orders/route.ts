import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { createPurchaseOrderSchema, purchaseOrderQuerySchema } from "@/lib/validations/purchase-order.validation"
import { z } from "zod"
import { ActivityLogService } from "@/lib/services/activity-log.service"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const queryParams = Object.fromEntries(searchParams.entries())
    const validatedQuery = purchaseOrderQuerySchema.parse(queryParams)

    const page = Number.parseInt(validatedQuery.page)
    const limit = Number.parseInt(validatedQuery.limit)
    const skip = (page - 1) * limit

    // Build where clause
    const where: any = {
      companyId: user.companyId,
    }

    if (validatedQuery.status && validatedQuery.status !== "all") {
      where.status = validatedQuery.status
    }

    if (validatedQuery.supplierId) {
      where.supplierId = validatedQuery.supplierId
    }

    if (validatedQuery.search) {
      where.OR = [
        { orderNumber: { contains: validatedQuery.search } },
        { supplier: { name: { contains: validatedQuery.search } } },
        { supplier: { phone: { contains: validatedQuery.search } } },
        { notes: { contains: validatedQuery.search } },
      ]
    }

    if (validatedQuery.dateFrom || validatedQuery.dateTo) {
      where.orderDate = {
        ...(validatedQuery.dateFrom && { gte: new Date(validatedQuery.dateFrom) }),
        ...(validatedQuery.dateTo && { lte: new Date(`${validatedQuery.dateTo}T23:59:59.999Z`) }),
      }
    }

    // Build orderBy clause
    const orderBy: any = {}
    if (validatedQuery.sortBy === "orderDate") {
      orderBy.orderDate = validatedQuery.sortOrder
    } else if (validatedQuery.sortBy === "orderNumber") {
      orderBy.orderNumber = validatedQuery.sortOrder
    } else if (validatedQuery.sortBy === "totalAmount") {
      orderBy.totalAmount = validatedQuery.sortOrder
    } else if (validatedQuery.sortBy === "status") {
      orderBy.status = validatedQuery.sortOrder
    } else {
      orderBy.createdAt = "desc"
    }

    // Get purchase orders with pagination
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
                  specifications: true,
                  capacity: true,
                },
              },
            },
          },
        },
        orderBy,
        skip,
        take: limit,
      }),
      prisma.purchaseOrder.count({ where }),
    ])

    const totalPages = Math.ceil(totalCount / limit)

    return NextResponse.json({
      success: true,
      data: {
        purchaseOrders,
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
    console.error("Get purchase orders error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.errors[0].message }, { status: 400 })
    }

    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const startTime = Date.now() as any;
    console.log("Starting purchase order creation...")

    const user = await getAuthenticatedUser(request) as any
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()

    // Auto-generate a unique order number if not provided
    if (!body.orderNumber || !String(body.orderNumber).trim()) {
      const generateUniqueOrderNumber = async (companyId: string) => {
        const pad = (n: number, w = 4) => String(n).padStart(w, '0')
        const y = new Date().getFullYear()
        const m = String(new Date().getMonth() + 1).padStart(2, '0')
        const d = String(new Date().getDate()).padStart(2, '0')
        const datePart = `${y}${m}${d}`
        for (let i = 0; i < 5; i++) {
          const suffix = pad(Math.floor(Math.random() * 10000))
          const candidate = `PO-${datePart}-${suffix}`
          const exists = await prisma.purchaseOrder.findFirst({
            where: { orderNumber: candidate, companyId },
            select: { id: true },
          })
          if (!exists) return candidate
        }
        // Fallback with timestamp to avoid collisions
        return `PO-${datePart}-${Date.now().toString().slice(-6)}`
      }
      const userForGen = await getAuthenticatedUser(request) as any
      body.orderNumber = await generateUniqueOrderNumber(userForGen.companyId)
    }

    const validatedData = createPurchaseOrderSchema.parse(body)

    console.log(`Validated data for PO: ${validatedData.orderNumber}, Items: ${validatedData.items.length}`)


    // Check if supplier exists and belongs to user's company
    const supplier = await prisma.supplier.findFirst({
      where: {
        id: validatedData.supplierId,
        companyId: user.companyId,
      },
      select: { id: true }, // Only select what we need
    })

    if (!supplier) {
      return NextResponse.json({ success: false, error: "Supplier not found" }, { status: 404 })
    }

    // Check if order number is unique within the company
    const existingOrder = await prisma.purchaseOrder.findFirst({
      where: {
        orderNumber: validatedData.orderNumber,
        companyId: user.companyId,
      },
      select: { id: true }, // Only select what we need
    })

    if (existingOrder) {
      return NextResponse.json({ success: false, error: "Order number already exists" }, { status: 400 })
    }

    // Validate all items exist and belong to the company
    const itemIds = validatedData.items.map((item) => item.itemId)
    const items = await prisma.inventoryItem.findMany({
      where: {
        id: { in: itemIds },
        companyId: user.companyId,
      },
      select: { id: true }, // Only select what we need
    })

    if (items.length !== itemIds.length) {
      return NextResponse.json({ success: false, error: "One or more items not found" }, { status: 404 })
    }

    // Calculate total amount (items subtotal, excluding tax)
    const totalAmount = validatedData.items.reduce((sum, item) => sum + item.totalPrice, 0)
    const totalTaxAmount = validatedData.taxAmount ?? 0

    console.log(`Starting transaction for PO: ${validatedData.orderNumber}, Total: ${totalAmount}`)

    // Create purchase order with items in a transaction
    let purchaseOrder
    try {
      purchaseOrder = await prisma.$transaction(async (tx) => {
        const po = await tx.purchaseOrder.create({
          data: {
            companyId: user.companyId!,
            supplierId: validatedData.supplierId,
            orderNumber: validatedData.orderNumber,
            orderDate: new Date(validatedData.orderDate),
            expectedDeliveryDate: validatedData.expectedDeliveryDate
              ? new Date(validatedData.expectedDeliveryDate)
              : null,
            status: validatedData.status || "draft",
            totalAmount,
            taxRate: validatedData.taxRate ?? null,
            taxAmount: totalTaxAmount > 0 ? totalTaxAmount : null,
            currency: validatedData.currency || (await tx.company.findUnique({
              where: { id: user.companyId },
              select: { currency: true }
            }))?.currency || "USD",
            notes: validatedData.notes,
            createdBy: user.id,
          },
        })

        // Create purchase order items
        await tx.purchaseOrderItem.createMany({
          data: validatedData.items.map((item) => ({
            purchaseOrderId: po.id,
            itemId: item.itemId,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            totalPrice: item.totalPrice,
            specifications: item.specifications,
          })),
        })

        if (validatedData.status === "sent" || validatedData.status === "confirmed" || validatedData.status == "draft") {
          // Generate unique receiving number using timestamp + random component to avoid race conditions
          const timestamp = Date.now()
          const randomSuffix = Math.floor(Math.random() * 1000).toString().padStart(3, "0")
          const receivingNumber = `REC-${new Date().getFullYear()}-${timestamp.toString().slice(-6)}-${randomSuffix}`

          await tx.receiving.create({
            data: {
              receivingNumber,
              purchaseOrderId: po.id,
              receivedDate: new Date(),
              notes: `Automatically created for PO ${validatedData.orderNumber}`,
            },
          })
        }

        return po
      }, {
        timeout: 15000, // Increase timeout to 15 seconds
        maxWait: 10000,  // Maximum time to wait for a transaction
        isolationLevel: 'ReadCommitted', // Use less strict isolation for better performance
      })
    } catch (transactionError: any) {
      console.error("Transaction error:", transactionError)
      if (transactionError.code === 'P2028') {
        return NextResponse.json({
          success: false,
          error: "Transaction timeout. Please try again or contact support if the issue persists."
        }, { status: 500 })
      }
      throw transactionError
    }

    // Fetch the complete purchase order with items outside the transaction
    const completePurchaseOrder = await prisma.purchaseOrder.findUnique({
      where: { id: purchaseOrder.id },
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
            contactPerson: true,
            email: true,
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
                specifications: true,
              },
            },
          },
        },
        receivings: {
          select: {
            id: true,
            receivingNumber: true,
            receivedDate: true,
            notes: true,
          },
        },
      },
    })

    // Log user activity for purchase order creation
    try {
      const { ipAddress, userAgent } = ActivityLogService.extractRequestContext(request as unknown as Request)
      await ActivityLogService.logUserActivity({
        userId: user.id,
        action: "purchase_order_created",
        description: `Created purchase order ${completePurchaseOrder?.orderNumber}`,
        ipAddress,
        userAgent,
        metadata: JSON.stringify({
          purchaseOrderId: completePurchaseOrder?.id,
          orderNumber: completePurchaseOrder?.orderNumber,
          supplierId: completePurchaseOrder?.supplierId,
          totalAmount: Number(completePurchaseOrder?.totalAmount),
          status: completePurchaseOrder?.status,
          itemsCount: completePurchaseOrder?.items?.length || 0,
          hasReceiving: Boolean(completePurchaseOrder?.receivings?.length),
        }) as any,
      })
    } catch (e) {
      console.error("Failed to log purchase order creation activity:", e)
    }

    const endTime = Date.now()
    const duration = endTime - startTime
    console.log(`Purchase order created successfully in ${duration}ms: ${completePurchaseOrder?.orderNumber}`)

    return NextResponse.json({
      success: true,
      data: completePurchaseOrder,
      message:
        "Purchase order created successfully" + (completePurchaseOrder?.receivings?.length ? " with receiving order" : ""),
    })
  } catch (error) {
    const endTime = Date.now() as any;
    const startTime = Date.now() as any;

    const duration = endTime - startTime

    console.error(`Create purchase order error after ${duration}ms:`, error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.errors[0].message }, { status: 400 })
    }

    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}