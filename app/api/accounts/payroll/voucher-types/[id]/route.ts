import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { z } from "zod"

const updatePayrollVoucherTypeSchema = z.object({
  name: z.string().min(1).optional(),
  code: z.string().optional(),
  description: z.string().optional(),
  isActive: z.boolean().optional(),
  config: z.any().optional(),
})

// GET - Get single payroll voucher type
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params

    const voucherType = await prisma.payrollVoucherType.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!voucherType) {
      return NextResponse.json(
        { error: "Payroll voucher type not found" },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      data: voucherType,
    })
  } catch (error: any) {
    console.error("Error fetching payroll voucher type:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch payroll voucher type" },
      { status: 500 }
    )
  }
}

// POST - Update or delete payroll voucher type
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const { action, ...data } = body

    // Check if voucher type exists and belongs to company
    const existingVoucherType = await prisma.payrollVoucherType.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!existingVoucherType) {
      return NextResponse.json(
        { error: "Payroll voucher type not found" },
        { status: 404 }
      )
    }

    if (action === "delete") {
      try {
        await prisma.payrollVoucherType.delete({
          where: { id },
        })

        return NextResponse.json({
          success: true,
          message: "Payroll voucher type deleted successfully",
        })
      } catch (deleteError: any) {
        // Handle Prisma foreign key constraint errors
        if (deleteError?.code === 'P2003') {
          return NextResponse.json(
            { 
              error: "Cannot delete payroll voucher type because it is still referenced by other records. Please remove all associations first." 
            },
            { status: 400 }
          )
        }
        throw deleteError // Re-throw if it's a different error
      }
    }

    if (action === "update") {
      const validatedData = updatePayrollVoucherTypeSchema.parse(data)

      // Check if code is being updated and already exists
      if (validatedData.code && validatedData.code !== existingVoucherType.code) {
        const codeExists = await prisma.payrollVoucherType.findFirst({
          where: {
            companyId: user.companyId,
            code: validatedData.code,
            id: { not: id },
          },
        })

        if (codeExists) {
          return NextResponse.json(
            { error: "Voucher type code already exists" },
            { status: 400 }
          )
        }
      }

      const updatedVoucherType = await prisma.payrollVoucherType.update({
        where: { id },
        data: validatedData,
      })

      return NextResponse.json({
        success: true,
        data: updatedVoucherType,
        message: "Payroll voucher type updated successfully",
      })
    }

    return NextResponse.json(
      { error: "Invalid action. Use 'update' or 'delete'" },
      { status: 400 }
    )
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Validation error", errors: error.errors },
        { status: 400 }
      )
    }

    console.error("Error updating payroll voucher type:", error)
    
    // Handle Prisma foreign key constraint errors
    if (error?.code === 'P2003') {
      return NextResponse.json(
        { 
          error: "Cannot delete payroll voucher type because it is still referenced by other records. Please remove all associations first." 
        },
        { status: 400 }
      )
    }
    
    // Handle Prisma unique constraint errors
    if (error?.code === 'P2002') {
      return NextResponse.json(
        { 
          error: "A payroll voucher type with this code already exists. Please use a different code." 
        },
        { status: 400 }
      )
    }
    
    // Handle Prisma record not found errors
    if (error?.code === 'P2025') {
      return NextResponse.json(
        { 
          error: "Payroll voucher type not found or has already been deleted." 
        },
        { status: 404 }
      )
    }
    
    return NextResponse.json(
      { error: error.message || "Failed to update payroll voucher type" },
      { status: 500 }
    )
  }
}

