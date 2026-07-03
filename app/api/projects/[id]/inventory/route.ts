import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { generateMaintenanceRecords } from "@/lib/utils/maintenance-scheduler"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    const { id: projectId } = await params

    // Verify the project exists and user has access
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        companyId: user.companyId!,
      },
    })

    if (!project) {
      return NextResponse.json(
        { success: false, message: "Project not found" },
        { status: 404 }
      )
    }

    // Get project inventory items
    const projectInventoryItems = await prisma.projectInventoryItem.findMany({
      where: {
        projectId: projectId,
        companyId: user.companyId!,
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
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    return NextResponse.json({
      success: true,
      data: projectInventoryItems,
    })
  } catch (error) {
    console.error("Error fetching project inventory items:", error)
    return NextResponse.json(
      { success: false, message: "Failed to fetch project inventory items" },
      { status: 500 }
    )
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    const { id: projectId } = await params
    const body = await request.json()
    const { inventoryItemId, quantity, unit, unitPrice, notes, stageId } = body

    // Verify the project exists and user has access
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        companyId: user.companyId!,
      },
    })

    if (!project) {
      return NextResponse.json(
        { success: false, message: "Project not found" },
        { status: 404 }
      )
    }

    // Verify the inventory item exists and include maintenance template
    const inventoryItem = await prisma.inventoryItem.findFirst({
      where: {
        id: inventoryItemId,
        companyId: user.companyId!,
      },
      include: {
        maintenanceTemplate: true,
      },
    })

    if (!inventoryItem) {
      return NextResponse.json(
        { success: false, message: "Inventory item not found" },
        { status: 404 }
      )
    }

    // Calculate total price
    const totalPrice = unitPrice ? unitPrice * quantity : null

    // Create project inventory item
    const projectInventoryItem = await prisma.projectInventoryItem.create({
      data: {
        projectId: projectId,
        stageId: stageId || null,
        inventoryItemId: inventoryItemId,
        quantity: quantity,
        unit: unit || inventoryItem.unit,
        unitPrice: unitPrice,
        totalPrice: totalPrice,
        notes: notes || null,
        companyId: user.companyId!,
        addedById: user.id,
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

    // If inventory item has a maintenance template, create maintenance record
    let maintenanceRecord = null
    if (inventoryItem.maintenanceTemplate) {
      try {
        maintenanceRecord = await generateMaintenanceRecords(
          inventoryItem.maintenanceTemplate,
          inventoryItem,
          project,
          projectInventoryItem.id,
          user.companyId!,
          user.id
        )
      } catch (error) {
        console.error("Error creating maintenance record:", error)
        // Don't fail the request if maintenance record creation fails
        // Just log the error
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        ...projectInventoryItem,
        maintenanceRecord,
      },
      message: "Inventory item added to project successfully",
    })
  } catch (error) {
    console.error("Error adding inventory item to project:", error)
    return NextResponse.json(
      { success: false, message: "Failed to add inventory item to project" },
      { status: 500 }
    )
  }
}
