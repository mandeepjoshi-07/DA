import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"
import { updatePurchaseOrderSchema } from "@/lib/validations/purchase-order.validation"



export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { id } = await params
    const user = await getAuthenticatedUser(request)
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
        updatedAt: new Date(),
      },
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
