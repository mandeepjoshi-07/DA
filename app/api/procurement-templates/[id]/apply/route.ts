import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"

const applyTemplateSchema = z.object({
  projectId: z.string(),
  stageId: z.string(),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const companyId = user.companyId // Store to ensure type narrowing

    const { id: templateId } = await params
    const body = await request.json()
    const validatedData = applyTemplateSchema.parse(body)

    // Get template
    const template = await (prisma as any).procurementTemplate.findFirst({
      where: {
        id: templateId,
        companyId: companyId,
      },
      include: {
        items: {
          orderBy: {
            order: "asc",
          },
        },
      },
    })

    if (!template) {
      return NextResponse.json(
        { success: false, error: "Template not found" },
        { status: 404 }
      )
    }

    // Check if project exists and belongs to company
    const project = await prisma.project.findFirst({
      where: {
        id: validatedData.projectId,
        companyId: user.companyId,
      },
    })

    if (!project) {
      return NextResponse.json(
        { success: false, error: "Project not found" },
        { status: 404 }
      )
    }

    // Check if procurement already exists for this project/stage
    let procurement = await (prisma as any).procurement.findFirst({
      where: {
        projectId: validatedData.projectId,
        stageId: validatedData.stageId,
        companyId: user.companyId,
      },
    })

    if (!procurement) {
      // Create new procurement
      procurement = await (prisma as any).procurement.create({
        data: {
          projectId: validatedData.projectId,
          stageId: validatedData.stageId,
          companyId: user.companyId,
          createdById: user.id,
          status: "pending",
        },
      })
    }

    // Get existing procurement items to check for duplicates
    const existingItems = await (prisma as any).procurementItem.findMany({
      where: {
        procurementId: procurement.id,
        companyId: user.companyId,
      },
    })

    // Initialize variables for tracking skipped items and items to process
    let uniqueSkippedNames: string[] = []
    let itemsToProcess: any[] = []

    // Create procurement items from template items
    if (template.items && template.items.length > 0) {
      // Get existing inventoryIds and item names to filter out duplicates
      const existingInventoryIds = new Set(
        existingItems
          .map((item: any) => item.inventoryId)
          .filter((id): id is string => id !== null && id !== undefined)
      )
      
      // Also check by item name + category for items without inventoryId
      const existingItemKeys = new Set(
        existingItems.map((item: any) => 
          `${item.itemName}|${item.itemCategory}`
        )
      )
      
      // Filter out items that already exist in procurement
      // Also filter out duplicates within template itself
      const seenInventoryIds = new Set<string>()
      const seenItemKeys = new Set<string>()
      const skippedItemNames: string[] = []
      
      const itemsToProcess = template.items.filter((templateItem: any) => {
        const inventoryId = templateItem.inventoryId
        const itemKey = `${templateItem.itemName}|${templateItem.itemCategory}`
        
        // Check if already exists in procurement by inventoryId
        if (inventoryId && existingInventoryIds.has(inventoryId)) {
          skippedItemNames.push(templateItem.itemName)
          return false
        }
        
        // Check if already exists in procurement by name+category
        if (existingItemKeys.has(itemKey)) {
          skippedItemNames.push(templateItem.itemName)
          return false
        }
        
        // Check for duplicate within template by inventoryId
        if (inventoryId && seenInventoryIds.has(inventoryId)) {
          skippedItemNames.push(templateItem.itemName)
          return false
        }
        
        // Check for duplicate within template by name+category
        if (seenItemKeys.has(itemKey)) {
          skippedItemNames.push(templateItem.itemName)
          return false
        }
        
        // Add to seen sets
        if (inventoryId) {
          seenInventoryIds.add(inventoryId)
        }
        seenItemKeys.add(itemKey)
        return true
      })
      
      uniqueSkippedNames = [...new Set(skippedItemNames)]

      // If no items to add after filtering, return early
      if (itemsToProcess.length === 0) {
        return NextResponse.json({
          success: true,
          data: procurement,
          message: uniqueSkippedNames.length > 0 
            ? `All template items already exist in procurement: ${uniqueSkippedNames.join(', ')}`
            : "No items to add from template",
          skippedItems: uniqueSkippedNames,
        })
      }

      const itemsToCreate = await Promise.all(
        itemsToProcess.map(async (templateItem: any) => {
          let availableQuantity = 0
          let inventoryId = templateItem.inventoryId || null

          // Try to find matching inventory record
          if (!inventoryId && templateItem.itemName) {
            const inventoryRecord = await prisma.inventory.findFirst({
              where: {
                companyId: user.companyId as any,
                name: templateItem.itemName,
                category: templateItem.itemCategory,
              },
            })

            if (inventoryRecord) {
              inventoryId = inventoryRecord.id
              availableQuantity = inventoryRecord.quantity || 0
            }
          } else if (inventoryId) {
            const inventoryRecord = await prisma.inventory.findFirst({
              where: {
                id: inventoryId,
                companyId: user.companyId as any,
              },
            })

            if (inventoryRecord) {
              availableQuantity = inventoryRecord.quantity || 0
            }
          }

          // Use defaultQuantity from template as requiredQuantity
          const requiredQuantity = templateItem.defaultQuantity
          // usedQuantity starts at 0 and only increases when items are actually issued via stock-out
          // Inventory is NOT deducted here - it will be deducted during stock-out creation
          const usedQuantity = 0
          // blockedQuantity: Always set to 0 (will be set by block API)
          const blockedQuantity = 0
          // Calculate remaining quantity: requiredQuantity - blockedQuantity
          const remainingQuantity = requiredQuantity - blockedQuantity
          // Set item status: completed when remainingQuantity <= 0
          const itemStatus = remainingQuantity <= 0 ? "completed" : "pending"

          return {
            procurementId: procurement.id,
            inventoryId,
            itemCategory: templateItem.itemCategory,
            itemName: templateItem.itemName,
            requiredQuantity,
            availableQuantity,
            usedQuantity,
            remainingQuantity,
            blockedQuantity,
            unit: templateItem.unit,
            notes: templateItem.notes || "",
            status: itemStatus,
            companyId: user.companyId,
          }
        })
      )

      // Create all items
      if (itemsToCreate.length > 0) {
        await (prisma as any).procurementItem.createMany({
          data: itemsToCreate,
        })
      }
    }

    const updatedProcurement = await (prisma as any).procurement.findUnique({
      where: { id: procurement.id },
      include: {
        items: true,
      },
    })

    // Check if all items are completed (remaining quantity = 0) and update procurement status
    if (updatedProcurement) {
      const allItemsCompleted = updatedProcurement.items.every(
        (item: any) => item.remainingQuantity === 0
      )

      if (allItemsCompleted) {
        const originalStatus = procurement.status
        await (prisma as any).procurement.update({
          where: { id: procurement.id },
          data: { status: "completed" },
        })
        
        // Fetch updated procurement with project
        const finalProcurement = await (prisma as any).procurement.findUnique({
          where: { id: procurement.id },
          include: {
            items: true,
            project: {
              select: {
                id: true,
                name: true,
                clientName: true,
              },
            },
          },
        })
        
        return NextResponse.json({
          success: true,
          data: finalProcurement,
          message: uniqueSkippedNames.length > 0
            ? `Template applied successfully. ${itemsToProcess.length} item(s) added. Skipped ${uniqueSkippedNames.length} duplicate item(s): ${uniqueSkippedNames.join(', ')}`
            : `Template applied successfully. ${itemsToProcess.length} item(s) added.`,
          skippedItems: uniqueSkippedNames,
          addedCount: itemsToProcess.length,
        })
      }
    }

    return NextResponse.json({
      success: true,
      data: updatedProcurement,
      message: uniqueSkippedNames.length > 0
        ? `Template applied successfully. ${itemsToProcess.length} item(s) added. Skipped ${uniqueSkippedNames.length} duplicate item(s): ${uniqueSkippedNames.join(', ')}`
        : `Template applied successfully. ${itemsToProcess.length} item(s) added.`,
      skippedItems: uniqueSkippedNames,
      addedCount: itemsToProcess.length,
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: "Validation error", details: error.errors },
        { status: 400 }
      )
    }
    console.error("Error applying procurement template:", error)
    return NextResponse.json(
      { success: false, error: "Failed to apply procurement template" },
      { status: 500 }
    )
  }
}

