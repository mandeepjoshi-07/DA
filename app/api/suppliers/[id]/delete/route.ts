import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { Prisma } from "@prisma/client"

type RouteParams = {
  params: Promise<{ id: string }>
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const authuser = await getAuthenticatedUser(request)
    if (!authuser?.id) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Get user's company
    const user = await prisma.user.findUnique({
      where: { id: authuser.id },
      select: { companyId: true, role: true },
    })

    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Company not found" }, { status: 404 })
    }

    // Check permissions (only admin, manager, or owner can delete suppliers)
    // if (!["admin", "manager", "owner"].includes(user.role)) {
    //   return NextResponse.json({ success: false, error: "Insufficient permissions" }, { status: 403 })
    // }

    const { id } = (await params) as any

    if (!id) {
      return NextResponse.json({ success: false, error: "Supplier ID is required" }, { status: 400 })
    }

    // Check if supplier exists and belongs to user's company
    const existingSupplier = await prisma.supplier.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!existingSupplier) {
      return NextResponse.json({ success: false, error: "Supplier not found" }, { status: 404 })
    }

    // Check if supplier has related records (inventory items, purchase orders)
    const relatedRecords = await prisma.supplier.findUnique({
      where: { id },
      select: {
        inventoryItems: true,
        purchaseOrders: true,
      },
    })

    if (relatedRecords?.inventoryItems.length || relatedRecords?.purchaseOrders.length) {
      return NextResponse.json(
        {
          success: false,
          error: "Cannot delete supplier with existing inventory items or purchase orders",
        },
        { status: 409 },
      )
    }

    // Delete supplier
    await prisma.supplier.delete({
      where: { id },
    })

    return NextResponse.json({
      success: true,
      message: "Supplier deleted successfully",
    })
  } catch (error) {
    console.error("DELETE /api/suppliers/[id] error:", error)

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2003") {
        return NextResponse.json(
          {
            success: false,
            error: "Cannot delete supplier with existing related records",
          },
          { status: 409 },
        )
      }
    }

    return NextResponse.json(
      {
        success: false,
        error: "Internal server error",
      },
      { status: 500 },
    )
  }
}
