import { prisma } from "@/lib/db"
import { NextRequest, NextResponse } from "next/server"


export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
   const { id } = await params

    const { selectedProducts } = await request.json()
    
    if (!selectedProducts || !Array.isArray(selectedProducts)) {
      return NextResponse.json({ error: "Invalid selected products data" }, { status: 400 })
    }

    // Get the current task
    const currentTask = await prisma.workflowTask.findUnique({
      where: { id: id },
      include: { stage: true }
    })

    if (!currentTask) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 })
    }

    // Get existing selected products - prioritize new selectedProducts field, fallback to description for backward compatibility
    let existingProducts: any[] = []
    const taskWithProducts = currentTask as any
    let needsMigration = false
    
    // First, try to get from selectedProducts field (new approach)
    if (taskWithProducts.selectedProducts && Array.isArray(taskWithProducts.selectedProducts)) {
      existingProducts = taskWithProducts.selectedProducts as any[]
    } else {
      // Fallback: Check if there are existing selected products in description (old approach)
      const currentDescription = currentTask.description || ""
      if (currentDescription.includes("[SELECTED_PRODUCTS]")) {
        needsMigration = true
        try {
          const productsMatch = currentDescription.match(/\[SELECTED_PRODUCTS\] ([\s\S]*)$/)
          if (productsMatch && productsMatch[1]) {
            existingProducts = JSON.parse(productsMatch[1])
          }
        } catch (e) {
          console.error("Error parsing existing products from description:", e)
          existingProducts = []
        }
      }
    }

    // Determine if this is an add operation (merge) or replace operation (delete)
    // Delete operation: sent count < existing count AND all sent products exist in existing (subset)
    // Add operation: sent products include new items OR sent count >= existing count
    const sentProductIds = new Set(selectedProducts.map(p => p.id).filter(Boolean))
    const existingProductIds = new Set(existingProducts.map(p => p.id).filter(Boolean))
    
    // Check if all sent products exist in existing (subset check)
    const allSentExistInExisting = selectedProducts.length > 0 && 
      selectedProducts.every(p => {
        if (p.id && existingProductIds.has(p.id)) return true
        // Fallback: check by name and brand if no ID
        if (!p.id) {
          return existingProducts.some(existing => 
            existing.name === p.name && existing.brand === p.brand
          )
        }
        return false
      })
    
    // It's a delete operation if:
    // 1. Sent count is less than existing count
    // 2. All sent products exist in existing (subset)
    // 3. Sent array is not empty OR we're clearing all products (empty array sent)
    const isDeleteOperation = selectedProducts.length < existingProducts.length && 
      (allSentExistInExisting || selectedProducts.length === 0)

    let finalProducts: any[]
    
    if (isDeleteOperation) {
      // This is a delete operation - use sent array as complete replacement
      // The frontend already filtered out the deleted item
      finalProducts = selectedProducts
    } else {
      // This is an add operation - merge new products with existing ones
      finalProducts = [...existingProducts]
      
      for (const newProduct of selectedProducts) {
        // Check if product already exists (by ID if available, otherwise by name)
        const existingIndex = finalProducts.findIndex(existing => {
          if (newProduct.id && existing.id) {
            return existing.id === newProduct.id
          }
          // Fallback to name comparison if IDs don't match
          return existing.name === newProduct.name && existing.brand === newProduct.brand
        })
        
        if (existingIndex === -1) {
          // Product doesn't exist, add it
          finalProducts.push(newProduct)
        } else {
          // Product exists, update it with new data (in case any fields changed)
          finalProducts[existingIndex] = newProduct
        }
      }
    }

    // Prepare update data
    const updateData: any = {
      selectedProducts: finalProducts,
      updatedAt: new Date()
    }

    // Clean description field if it contains [SELECTED_PRODUCTS] tag (migration cleanup)
    if (needsMigration) {
      const currentDescription = currentTask.description || ""
      if (currentDescription.includes("[SELECTED_PRODUCTS]")) {
        const cleanedDescription = currentDescription.replace(/\[SELECTED_PRODUCTS\][\s\S]*$/, "").trim()
        updateData.description = cleanedDescription
      }
    }

    // Update the task
    const updatedTask = await prisma.workflowTask.update({
      where: { id: id },
      data: updateData,
    })

    return NextResponse.json({
      success: true,
      message: "Selected products updated successfully",
      task: updatedTask,
      productCount: finalProducts.length
    })

  } catch (error) {
    console.error("Error updating task with selected products:", error)
    return NextResponse.json(
      { error: "Failed to update task with selected products" },
      { status: 500 }
    )
  }
}
