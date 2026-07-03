import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { Prisma } from "@prisma/client"

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params

    // Check if purchase order exists and belongs to user's company
    const existingPO = await prisma.purchaseOrder.findFirst({
      where: {
        id,
        companyId: user.companyId || undefined,
      },
    })

    if (!existingPO) {
      return NextResponse.json({ success: false, error: "Purchase order not found" }, { status: 404 })
    }

    // Draft/Sent POs: cascade delete all related records, then delete the PO
    if (existingPO.status === "draft" || existingPO.status === "sent") {
      await prisma.$transaction([
        prisma.receiving.deleteMany({ where: { purchaseOrderId: id } }),
        prisma.purchaseOrderItem.deleteMany({ where: { purchaseOrderId: id } }),
        prisma.purchaseOrder.delete({ where: { id } }),
      ])

      return NextResponse.json({
        success: true,
        message: "Purchase order deleted successfully",
      })
    }

    // Non-draft: block deletion if receiving records exist
    const [receivingCount, itemCount] = await Promise.all([
      prisma.receiving.count({ where: { purchaseOrderId: id } }),
      prisma.purchaseOrderItem.count({ where: { purchaseOrderId: id } }),
    ])

    if (receivingCount > 0) {
      return NextResponse.json(
        {
          success: false,
          error: `Cannot delete this purchase order because it has ${receivingCount} receiving record(s) associated with it. Please delete the receiving records first before deleting the purchase order.`,
          code: "FK_CONSTRAINT",
          details: {
            relatedRecords: {
              receiving: receivingCount,
              items: itemCount,
            },
          },
        },
        { status: 409 }
      )
    }

    // Delete purchase order (cascade will handle items)
    await prisma.purchaseOrder.delete({
      where: { id },
    })

    return NextResponse.json({
      success: true,
      message: "Purchase order deleted successfully",
    })
  } catch (error) {
    console.error("Delete purchase order error:", error)

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2003") {
        return NextResponse.json(
          {
            success: false,
            error: "Cannot delete this purchase order because it is being used by receiving records or other related data. Please remove all references to this purchase order before deleting it.",
            code: "FK_CONSTRAINT",
            details: "This purchase order is referenced by other records in the system",
          },
          { status: 409 }
        )
      }

      if (error.code === "P2025") {
        return NextResponse.json(
          { success: false, error: "Purchase order not found or already deleted" },
          { status: 404 }
        )
      }

      if (error.code === "P2002") {
        return NextResponse.json(
          {
            success: false,
            error: "A constraint violation occurred while deleting the purchase order",
            code: "CONSTRAINT_VIOLATION",
          },
          { status: 409 }
        )
      }
    }

    if (error instanceof Prisma.PrismaClientUnknownRequestError) {
      return NextResponse.json(
        {
          success: false,
          error: "An unknown database error occurred while deleting the purchase order",
          code: "UNKNOWN_DB_ERROR",
        },
        { status: 500 }
      )
    }

    if (error instanceof Prisma.PrismaClientRustPanicError) {
      return NextResponse.json(
        {
          success: false,
          error: "A database engine error occurred. Please try again later",
          code: "DB_ENGINE_ERROR",
        },
        { status: 500 }
      )
    }

    if (error instanceof Prisma.PrismaClientInitializationError) {
      return NextResponse.json(
        {
          success: false,
          error: "Database connection error. Please try again later",
          code: "DB_CONNECTION_ERROR",
        },
        { status: 500 }
      )
    }

    if (error instanceof Prisma.PrismaClientValidationError) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid data provided for deletion",
          code: "VALIDATION_ERROR",
        },
        { status: 400 }
      )
    }

    return NextResponse.json(
      {
        success: false,
        error: "Failed to delete purchase order. Please try again later",
        code: "GENERIC_ERROR",
      },
      { status: 500 }
    )
  }
}
