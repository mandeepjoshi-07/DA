import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { updateInventoryItemSchema } from "@/lib/validations/inventory-item.validation"




export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = await params
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = updateInventoryItemSchema.parse(body)

    // Check if item exists and belongs to user's company
    const existingItem = await prisma.inventoryItem.findFirst({
      where: {
        id: id,
        companyId: user.companyId as any,
      },
    })

    if (!existingItem) {
      return NextResponse.json(
        { success: false, error: "Inventory item not found" },
        { status: 404 }
      )
    }

    // Check if item has been purchased (has PurchaseOrderItem records)
    const purchaseOrderItems = await prisma.purchaseOrderItem.findFirst({
      where: {
        itemId: id,
      },
    })

    // If item has been purchased, prevent changes to SKU and category (name is allowed to be edited)
    if (purchaseOrderItems) {
      if (validatedData.sku !== undefined && validatedData.sku?.trim() !== existingItem.sku) {
        return NextResponse.json(
          { success: false, error: "SKU cannot be modified for purchased items" },
          { status: 403 }
        )
      }
      if (validatedData.category !== undefined && validatedData.category !== existingItem.category) {
        return NextResponse.json(
          { success: false, error: "Category cannot be modified for purchased items" },
          { status: 403 }
        )
      }
    }

    // Check if SKU already exists for this company (excluding current item, only if SKU is not empty after trimming)
    if (validatedData.sku && validatedData.sku.trim() && validatedData.sku.trim() !== existingItem.sku) {
      const duplicateItem = await prisma.inventoryItem.findFirst({
        where: {
          sku: validatedData.sku.trim(),
          companyId: user.companyId as any,
          id: { not: id },
        },
      })

      if (duplicateItem) {
        return NextResponse.json(
          { success: false, error: "SKU already exists" },
          { status: 400 }
        )
      }
    }

    // Extract only fields that exist in InventoryItem model
    // quantity, unitPrice, supplierId, serialNumber belong to Inventory table, not InventoryItem
    const { quantity, unitPrice, supplierId, serialNumber, ...itemData } = validatedData

    const updatedItem = await prisma.inventoryItem.update({
      where: { id: id },
      data: {
        ...itemData,
        sku: validatedData.sku?.trim() || null,
      },
    })

    // If name changed, cascade update denormalized itemName in ProcurementItem and ProcurementTemplateItem
    if (validatedData.name && validatedData.name !== existingItem.name) {
      await Promise.all([
        prisma.procurementItem.updateMany({
          where: { inventoryItemId: id },
          data: { itemName: validatedData.name },
        }),
        prisma.procurementTemplateItem.updateMany({
          where: { inventoryId: id },
          data: { itemName: validatedData.name },
        }),
      ])
    }

    return NextResponse.json({
      success: true,
      data: updatedItem,
      message: "Inventory item updated successfully",
    })
  } catch (error: any) {
    console.error("Update inventory item error:", error)

    // Handle Prisma unique constraint violations
    if (error.code === 'P2002') {
      const field = error.meta?.target?.[0]
      if (field === 'serialNumber') {
        return NextResponse.json(
          { success: false, error: "Serial number already exists" },
          { status: 400 }
        )
      } else if (field === 'sku') {
        return NextResponse.json(
          { success: false, error: "SKU already exists" },
          { status: 400 }
        )
      } else {
        return NextResponse.json(
          { success: false, error: "A record with this information already exists" },
          { status: 400 }
        )
      }
    }

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: error.errors[0].message },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { 
        success: false, 
        error: error.message || "Internal server error" 
      },
      { status: 500 }
    )
  }
}
