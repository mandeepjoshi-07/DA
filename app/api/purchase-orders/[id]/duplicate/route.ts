import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthenticatedUser(request) as any;
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Await params before accessing properties
    const { id } = await params

    // Get the original purchase order
    const originalPO = await prisma.purchaseOrder.findFirst({
      where: {
        id: id,
        companyId: user.companyId,
      },
      include: {
        items: true,
      },
    })

    if (!originalPO) {
      return NextResponse.json({ success: false, error: "Purchase order not found" }, { status: 404 })
    }

    // Generate new order number
    const orderCount = await prisma.purchaseOrder.count({
      where: { companyId: user.companyId },
    })
    const newOrderNumber = `${originalPO.orderNumber}-COPY-${orderCount + 1}`

    // Create duplicate purchase order
    const duplicatedPO = await prisma.$transaction(async (tx) => {
      const po = await tx.purchaseOrder.create({
        data: {
          companyId: user.companyId!,
          supplierId: originalPO.supplierId,
          orderNumber: newOrderNumber,
          orderDate: new Date(),
          expectedDeliveryDate: null,
          status: "draft",
          totalAmount: originalPO.totalAmount,
          currency: (originalPO as any).currency || "INR",
          notes: originalPO.notes
            ? `${originalPO.notes} (Duplicated from ${originalPO.orderNumber})`
            : `Duplicated from ${originalPO.orderNumber}`,
          createdBy: user.id,
        },
      })

      // Create duplicate items
      await tx.purchaseOrderItem.createMany({
        data: originalPO.items.map((item) => ({
          purchaseOrderId: po.id,
          itemId: item.itemId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          totalPrice: item.totalPrice,
        })),
      })

      // Return complete purchase order
      return tx.purchaseOrder.findUnique({
        where: { id: po.id },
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
    })

    return NextResponse.json({
      success: true,
      data: duplicatedPO,
      message: "Purchase order duplicated successfully",
    })
  } catch (error) {
    console.error("Duplicate purchase order error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
