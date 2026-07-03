import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; itemId: string }> }
) {
  try {
    const user:any = await getAuthenticatedUser(request)
    const { id: projectId, itemId } = await params
    const body = await request.json()
    const { action } = body

    // Verify the project inventory item exists and user has access
    const existingItem = await prisma.projectInventoryItem.findFirst({
      where: {
        id: itemId,
        projectId: projectId,
        companyId: user.companyId!,
      },
    })

    if (!existingItem) {
      return NextResponse.json(
        { success: false, message: "Project inventory item not found" },
        { status: 404 }
      )
    }

    if (action === 'update') {
      // Handle update operation
      return await handleUpdate(request, { projectId, itemId, user, body })
    } else if (action === 'delete') {
      // Handle delete operation
      return await handleDelete(request, { projectId, itemId, user })
    } else {
      return NextResponse.json(
        { success: false, message: "Invalid action. Must be 'update' or 'delete'" },
        { status: 400 }
      )
    }
  } catch (error) {
    console.error("Error processing project inventory item:", error)
    return NextResponse.json(
      { success: false, message: "Failed to process project inventory item" },
      { status: 500 }
    )
  }
}

async function handleUpdate(
  request: NextRequest,
  { projectId, itemId, user, body }: { projectId: string; itemId: string; user: any; body: any }
) {
  try {
    const { quantity, unit, unitPrice, notes, status } = body

    // Calculate total price
    const totalPrice = unitPrice ? unitPrice * quantity : null

    // Update the project inventory item
    const updatedItem = await prisma.projectInventoryItem.update({
      where: {
        id: itemId,
      },
      data: {
        quantity: quantity,
        unit: unit,
        unitPrice: unitPrice,
        totalPrice: totalPrice,
        notes: notes,
        status: status,
      },
      include: {
        inventoryItem: true,
        stage: {
          select: {
            id: true,
            title: true,
            name: true,
          }
        },
        addedBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          }
        }
      }
    })

    return NextResponse.json({
      success: true,
      data: updatedItem,
      message: "Project inventory item updated successfully",
    })
  } catch (error) {
    console.error("Error updating project inventory item:", error)
    return NextResponse.json(
      { success: false, message: "Failed to update project inventory item" },
      { status: 500 }
    )
  }
}

async function handleDelete(
  request: NextRequest,
  { projectId, itemId, user }: { projectId: string; itemId: string; user: any }
) {
  try {
    // First, get the project inventory item to find the inventoryItemId
    const projectInventoryItem = await prisma.projectInventoryItem.findFirst({
      where: {
        id: itemId,
        projectId: projectId,
        companyId: user.companyId!,
      },
      select: {
        inventoryItemId: true,
      },
    })

    if (!projectInventoryItem) {
      return NextResponse.json(
        { success: false, message: "Project inventory item not found" },
        { status: 404 }
      )
    }

    // Delete maintenance records associated with this project inventory item
    // Maintenance records are linked by projectId and inventoryItemId
    await prisma.maintenanceRecord.deleteMany({
      where: {
        projectId: projectId,
        inventoryItemId: projectInventoryItem.inventoryItemId,
        companyId: user.companyId!,
      },
    })

    // Delete the project inventory item
    await prisma.projectInventoryItem.delete({
      where: {
        id: itemId,
      },
    })

    return NextResponse.json({
      success: true,
      message: "Project inventory item and associated maintenance records removed successfully",
    })
  } catch (error) {
    console.error("Error deleting project inventory item:", error)
    return NextResponse.json(
      { success: false, message: "Failed to delete project inventory item" },
      { status: 500 }
    )
  }
}
