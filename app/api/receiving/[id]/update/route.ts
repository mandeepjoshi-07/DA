import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"
import { existsSync } from "fs"
import { mkdir, writeFile } from "fs/promises"
import { join } from "path"

const updateReceivingSchema = z.object({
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
  notes: z.string().optional(),
})

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getAuthenticatedUser(request)
    const { id } = await params
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Support multipart/form-data for optional invoice upload
    // Try FormData first (axios sets content-type automatically with boundary)
    let validatedData: z.infer<typeof updateReceivingSchema>
    let invoicePublicUrl: string | null = null
    
    const contentType = request.headers.get("content-type") || ""
    const isMultipart = contentType.includes("multipart/form-data")
    
    if (isMultipart) {
      const formData = await request.formData()
      const itemsRaw = formData.get("items") as string | null
      const notesRaw = formData.get("notes") as string | null
      
      if (!itemsRaw) {
        return NextResponse.json({ success: false, error: "Items are required" }, { status: 400 })
      }
      
      let itemsArray
      try {
        itemsArray = JSON.parse(itemsRaw)
      } catch (parseError) {
        return NextResponse.json({ success: false, error: "Invalid items JSON format" }, { status: 400 })
      }
      
      const parsed: any = {
        items: itemsArray,
        notes: notesRaw || undefined,
      }
      validatedData = updateReceivingSchema.parse(parsed)

      // Handle optional invoice file
      const invoice = formData.get("invoice") as File | null
      if (invoice && invoice.size > 0) {
        if (invoice.type !== "application/pdf") {
          return NextResponse.json({ success: false, error: "Only PDF invoices are allowed" }, { status: 400 })
        }
        if (invoice.size > 10 * 1024 * 1024) {
          return NextResponse.json({ success: false, error: "Invoice exceeds 10MB limit" }, { status: 400 })
        }

        const uploadDir = join(process.cwd(), "public", "uploads", "receivings", id)
        if (!existsSync(uploadDir)) {
          await mkdir(uploadDir, { recursive: true })
        }
        const timestamp = Date.now()
        const fileName = `invoice_${id}_${timestamp}.pdf`
        const filePath = join(uploadDir, fileName)
        const bytes = await invoice.arrayBuffer()
        await writeFile(filePath, Buffer.from(bytes))
        invoicePublicUrl = `/uploads/receivings/${id}/${fileName}`
      }
    } else {
      // Regular JSON request
      const body = await request.json()
      validatedData = updateReceivingSchema.parse(body)
    }

    // Verify receiving exists and belongs to user's company
    const receiving = await prisma.receiving.findFirst({
      where: {
        id: id,
        purchaseOrder: {
          companyId: user.companyId as any,
        },
      },
      include: {
        purchaseOrder: {
          include: {
            items: {
              include: {
                item: true,
              },
            },
            supplier: true,
          },
        },
        items: true,
      },
    })

    if (!receiving) {
      return NextResponse.json({ success: false, error: "Receiving record not found" }, { status: 404 })
    }

    // Update receiving record with items in a transaction with increased timeout
    const updatedReceiving = await prisma.$transaction(async (tx) => {
      // Delete existing receiving items
      await tx.receivingItem.deleteMany({
        where: { receivingId: id },
      })

      // Create new receiving items
      await tx.receivingItem.createMany({
        data: validatedData.items.map((item) => ({
          receivingId: id,
          inventoryItemId: item.inventoryItemId,
          quantityReceived: item.quantityReceived,
          condition: item.condition,
          notes: item.notes,
        })),
      })

      // Update receiving notes and optional invoice URL
      const updatedReceiving = await tx.receiving.update({
        where: { id: id },
        data: {
          notes: validatedData.notes,
          receivedDate: new Date(), // Update received date
          ...(invoicePublicUrl ? { invoiceUrl: invoicePublicUrl } : {}),
        },
      })

      // Update purchase order items and create/update inventory records
      const poItemUpdates = []

      for (const item of validatedData.items) {
        const poItem = receiving.purchaseOrder.items.find((poi) => poi.itemId === item.inventoryItemId)
        if (poItem) {
          // Get old received quantity from purchase order item
          const oldReceivedQty = poItem.receivedQty || 0
          const newReceivedQty = item.quantityReceived
          
          // Calculate the difference (new - old) to add to inventory
          const quantityDifference = newReceivedQty - oldReceivedQty

          // Prepare purchase order item update
          poItemUpdates.push(
            tx.purchaseOrderItem.update({
              where: { id: poItem.id },
              data: { receivedQty: item.quantityReceived },
            })
          )

          const supplierId = receiving.purchaseOrder.supplierId
          const unitPrice = item.unitPrice ?? Number(poItem.unitPrice)
          const poId = receiving.purchaseOrderId
          const poTaxRate = (receiving.purchaseOrder as any).taxRate ? Number((receiving.purchaseOrder as any).taxRate) : null

          // Get existing inventory records for this PO/item to check what already exists
          const existingInventoryRecords = await tx.inventory.findMany({
            where: {
              companyId: user.companyId as any,
              inventoryItemId: item.inventoryItemId,
              poId: poId,
            },
          })

          // NEW LOGIC: Handle serial numbers
          if (item.serialNumbers && item.serialNumbers.length > 0) {
            // Case: New receiving has serial numbers
            
            // Get existing serial numbers for this PO
            const existingSerialNumbers = existingInventoryRecords
              .filter((inv) => inv.serialNumber !== null)
              .map((inv) => inv.serialNumber!)

            // Delete serial numbers that are no longer in the new list
            const serialNumbersToDelete = existingSerialNumbers.filter(
              (sn) => !item.serialNumbers!.includes(sn)
            )

            if (serialNumbersToDelete.length > 0) {
              // First, check if any of these inventory records are referenced by StockOutItems
              // Get inventory IDs that are referenced by stock-out items
              const inventoryRecordsToDelete = await tx.inventory.findMany({
                where: {
                  companyId: user.companyId as any,
                  inventoryItemId: item.inventoryItemId,
                  poId: poId,
                  serialNumber: { in: serialNumbersToDelete },
                },
                select: {
                  id: true,
                },
              })

              const inventoryIdsToDelete = inventoryRecordsToDelete.map((inv) => inv.id)

              // Check if any of these inventory records are used in stock-out items
              if (inventoryIdsToDelete.length > 0) {
                const stockOutItemsUsingInventory = await tx.stockOutItem.findMany({
                  where: {
                    inventoryId: { in: inventoryIdsToDelete },
                    companyId: user.companyId as any,
                  },
                  select: {
                    inventoryId: true,
                  },
                })

                const inventoryIdsInUse = new Set(
                  stockOutItemsUsingInventory.map((soi) => soi.inventoryId)
                )

                // Only delete inventory records that are NOT referenced by stock-out items
                const inventoryIdsToDeleteSafely = inventoryIdsToDelete.filter(
                  (id) => !inventoryIdsInUse.has(id)
                )

                if (inventoryIdsToDeleteSafely.length > 0) {
                  await tx.inventory.deleteMany({
                    where: {
                      id: { in: inventoryIdsToDeleteSafely },
                    },
                  })
                }

                // If some inventory records couldn't be deleted, log a warning but don't fail
                const skippedCount = inventoryIdsToDelete.length - inventoryIdsToDeleteSafely.length
                if (skippedCount > 0) {
                  console.warn(
                    `Skipped deleting ${skippedCount} inventory record(s) because they are referenced by stock-out items`
                  )
                }
              }
            }

            // Add new serial numbers (don't delete old non-serialized records)
            for (const serialNumber of item.serialNumbers) {
              // Validate serial number is unique within company (excluding this PO)
              const existingSerialNumber = await tx.inventory.findFirst({
                where: {
                  companyId: user.companyId as any,
                  serialNumber: serialNumber,
                  poId: { not: poId }, // Exclude inventory from other POs
                },
              })

              if (existingSerialNumber) {
                throw new Error(`Serial number already exists: ${serialNumber}`)
              }

              // Check if this serial number already exists for this PO
              const existingForPO = await tx.inventory.findFirst({
                where: {
                  companyId: user.companyId as any,
                  serialNumber: serialNumber,
                  poId: poId,
                },
              })

              if (!existingForPO) {
                await tx.inventory.create({
                  data: {
                    companyId: user.companyId as any,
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
            }
          } else {
            // Case: New receiving has no serial numbers
            // Don't delete old serialized records - keep them
            // quantityReceived contains old + new total, so we need to add only the difference
            
            const existingNonSerialized = await tx.inventory.findFirst({
              where: {
                companyId: user.companyId as any,
                inventoryItemId: item.inventoryItemId,
                poId: poId,
                serialNumber: null, // Check for null serial number records
              },
            })

            if (existingNonSerialized) {
              // Update existing non-serialized inventory quantity
              // Add only the difference (newReceivedQty - oldReceivedQty)
              await tx.inventory.update({
                where: { id: existingNonSerialized.id },
                data: {
                  quantity: existingNonSerialized.quantity + quantityDifference,
                  unitPrice: unitPrice,
                  taxRate: poTaxRate,
                },
              })
            } else {
              // Create new inventory record with only the difference (not total)
              // quantityDifference = newReceivedQty - oldReceivedQty
              if (quantityDifference > 0) {
                await tx.inventory.create({
                  data: {
                    companyId: user.companyId as any,
                    inventoryItemId: item.inventoryItemId,
                    supplierId: supplierId,
                    poId: poId,
                    serialNumber: null,
                    quantity: quantityDifference,
                    unitPrice: unitPrice,
                    taxRate: poTaxRate,
                  },
                })
              }
            }
          }
        }
      }

      // Execute purchase order item updates
      await Promise.all(poItemUpdates)

      // Update purchase order status if fully received
      // Use the updated receivedQty from DB (already written above via poItemUpdates),
      // not just the current payload — otherwise partial deliveries never progress.
      const totalOrdered = receiving.purchaseOrder.items.reduce((sum, item) => sum + item.quantity, 0)
      const totalReceived = receiving.purchaseOrder.items.reduce((sum, poItem) => {
        const payloadItem = validatedData.items.find((i) => i.inventoryItemId === poItem.itemId)
        // If this item was in the payload, use the new cumulative qty; otherwise use existing DB qty
        return sum + (payloadItem ? payloadItem.quantityReceived : (poItem.receivedQty || 0))
      }, 0)

      let newStatus = "sent"
      if (totalReceived >= totalOrdered) {
        newStatus = "delivered"
      } else if (totalReceived > 0) {
        newStatus = "partially_received"
      }

      await tx.purchaseOrder.update({
        where: { id: receiving.purchaseOrderId },
        data: { status: newStatus },
      })

      return updatedReceiving
    }, {
      timeout: 15000, // Increase timeout to 15 seconds
    })

    return NextResponse.json({
      success: true,
      data: updatedReceiving,
      message: "Receiving record updated successfully",
    })
  } catch (error) {
    console.error("Update receiving error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.issues[0].message }, { status: 400 })
    }

    // Handle Prisma transaction timeout errors
    if (error instanceof Error && error.message.includes("Transaction already closed")) {
      return NextResponse.json(
        {
          success: false,
          error: "The operation took too long to complete. Please try again with fewer items or contact support if the issue persists.",
          code: "TRANSACTION_TIMEOUT"
        },
        { status: 408 }
      )
    }

    // Handle Prisma timeout errors
    if (error instanceof Error && error.message.includes("timeout")) {
      return NextResponse.json(
        {
          success: false,
          error: "Database operation timed out. Please try again with fewer items or contact support if the issue persists.",
          code: "DB_TIMEOUT"
        },
        { status: 408 }
      )
    }

    // Handle serial number validation errors and other business logic errors
    if (error instanceof Error && error.message) {
      // Check if it's a serial number error
      if (error.message.includes("Serial numbers already exist")) {
        return NextResponse.json(
          {
            success: false,
            error: error.message,
            code: "SERIAL_NUMBER_EXISTS"
          },
          { status: 409 }
        )
      }
      
      // Return other error messages with appropriate status
      return NextResponse.json(
        {
          success: false,
          error: error.message
        },
        { status: 400 }
      )
    }

    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
