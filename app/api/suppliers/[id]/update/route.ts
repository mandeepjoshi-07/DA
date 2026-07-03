import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

import { Prisma } from "@prisma/client"
import { updateSupplierSchema } from "@/lib/validations/supplier.validation"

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

    // Check permissions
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
