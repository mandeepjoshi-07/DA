import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { updateSupplierSchema } from "@/lib/validations/supplier.validation"
import { Prisma } from "@prisma/client"
import { getAuthenticatedUser } from "@/lib/auth"

interface RouteParams {
  params: Promise<{ id: string }>
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const authuser = await getAuthenticatedUser(request)
    if (!authuser?.id) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Get user's company
    const user = await prisma.user.findUnique({
      where: { id: authuser.id },
      select: { companyId: true },
    })

    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Company not found" }, { status: 404 })
    }

    const { id } = await params

    if (!id) {
      return NextResponse.json({ success: false, error: "Supplier ID is required" }, { status: 400 })
    }

    // Get supplier
    const supplier = await prisma.supplier.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
      select: {
        id: true,
        name: true,
        contactPerson: true,
        email: true,
        phone: true,
        address: true,
        city: true,
        state: true,
        zipCode: true,
        category: true,
        paymentTerms: true,
        notes: true,
        status: true,
        companyId: true,
        createdAt: true,
        updatedAt: true,
      },
    })

    if (!supplier) {
      return NextResponse.json({ success: false, error: "Supplier not found" }, { status: 404 })
    }

    return NextResponse.json({
      success: true,
      data: {
        ...supplier,
        createdAt: supplier.createdAt.toISOString(),
        updatedAt: supplier.updatedAt.toISOString(),
      },
    })
  } catch (error) {
    console.error("GET /api/suppliers/[id] error:", error)
    return NextResponse.json(
      {
        success: false,
        error: "Internal server error",
      },
      { status: 500 },
    )
  }
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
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

    // Check permissions
    // if (!["admin", "manager", "owner"].includes(user.role)) {
    //   return NextResponse.json({ success: false, error: "Insufficient permissions" }, { status: 403 })
    // }

    const { id } = await params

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

    const body = await request.json()

    // Validate request body
    const validationResult = updateSupplierSchema.safeParse(body)
    if (!validationResult?.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid supplier data",
          details: validationResult.error.errors,
        },
        { status: 400 },
      )
    }

    const updateData = validationResult?.data

    // Check email uniqueness if email is being updated
    if (updateData.email && updateData.email !== existingSupplier.email) {
      const emailExists = await prisma.supplier.findFirst({
        where: {
          email: updateData.email,
          companyId: user.companyId,
          id: { not: id },
        },
      })

      if (emailExists) {
        return NextResponse.json(
          {
            success: false,
            error: "A supplier with this email already exists",
          },
          { status: 409 },
        )
      }
    }

    // Update supplier
    const supplier = await prisma.supplier.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        name: true,
        contactPerson: true,
        email: true,
        phone: true,
        address: true,
        city: true,
        state: true,
        zipCode: true,
        category: true,
        paymentTerms: true,
        notes: true,
        status: true,
        companyId: true,
        createdAt: true,
        updatedAt: true,
      },
    })

    return NextResponse.json({
      success: true,
      data: {
        ...supplier,
        createdAt: supplier.createdAt.toISOString(),
        updatedAt: supplier.updatedAt.toISOString(),
      },
      message: "Supplier updated successfully",
    })
  } catch (error) {
    console.error("PUT /api/suppliers/[id] error:", error)

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return NextResponse.json(
          {
            success: false,
            error: "A supplier with this email already exists",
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

export async function DELETE(request: NextRequest, { params }: RouteParams) {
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

    const { id } = await params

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
        inventoryItems: { take: 1 },
        PurchaseOrder: { take: 1 },
      },
    })

    if (relatedRecords?.inventoryItems.length || relatedRecords?.PurchaseOrder.length) {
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

// Server-compat: alias PUT as POST for proxies that block PUT
export { PUT as POST }
