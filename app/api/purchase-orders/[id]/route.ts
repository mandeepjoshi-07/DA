import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { updatePurchaseOrderSchema } from "@/lib/validations/purchase-order.validation"
import { z } from "zod"

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getAuthenticatedUser(request)
    const { id } = await params
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const purchaseOrder = await prisma.purchaseOrder.findFirst({
      where: {
        id: id,
        companyId: user.companyId as any,
      },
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
                capacity: true,
              },
            },
          },
        },
        creator: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    })

    if (!purchaseOrder) {
      return NextResponse.json({ success: false, error: "Purchase order not found" }, { status: 404 })
    }

    return NextResponse.json({
      success: true,
      data: purchaseOrder,
    })
  } catch (error) {
    console.error("Get purchase order error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getAuthenticatedUser(request)
    const { id } = await params
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = updatePurchaseOrderSchema.parse(body)

    // Check if purchase order exists and belongs to user's company
    const existingPO = await prisma.purchaseOrder.findFirst({
      where: {
        id: id,
        companyId: user.companyId as any,
      },
    })

    if (!existingPO) {
      return NextResponse.json({ success: false, error: "Purchase order not found" }, { status: 404 })
    }

    // Update purchase order
    const purchaseOrder = await prisma.purchaseOrder.update({
      where: { id: id },
      data: {
        ...validatedData,
        expectedDeliveryDate: validatedData.expectedDeliveryDate
          ? new Date(validatedData.expectedDeliveryDate)
          : undefined,
        modelDate: validatedData.modelDate
          ? new Date(validatedData.modelDate)
          : undefined,
        updatedAt: new Date(),
      } as any,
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
                capacity: true,
              },
            },
          },
        },
      },
    })

    return NextResponse.json({
      success: true,
      data: purchaseOrder,
      message: "Purchase order updated successfully",
    })
  } catch (error) {
    console.error("Update purchase order error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.errors[0].message }, { status: 400 })
    }

    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getAuthenticatedUser(request)
    const { id } = await params
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Check if purchase order exists and belongs to user's company
    const existingPO = await prisma.purchaseOrder.findFirst({
      where: {
        id: id,
        companyId: user.companyId as any,
      },
    })

    if (!existingPO) {
      return NextResponse.json({ success: false, error: "Purchase order not found" }, { status: 404 })
    }

    // Delete purchase order (cascade will handle items)
    await prisma.purchaseOrder.delete({
      where: { id: id },
    })

    return NextResponse.json({
      success: true,
      message: "Purchase order deleted successfully",
    })
  } catch (error) {
    console.error("Delete purchase order error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

// Server-compat: alias PUT as POST for proxies that block PUT
export { PUT as POST }
