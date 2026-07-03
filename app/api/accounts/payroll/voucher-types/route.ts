import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { z } from "zod"

const createPayrollVoucherTypeSchema = z.object({
  name: z.string().min(1, "Name is required"),
  code: z.string().optional(),
  description: z.string().optional(),
  config: z.any().optional(),
})

const updatePayrollVoucherTypeSchema = createPayrollVoucherTypeSchema.partial().extend({
  isActive: z.boolean().optional(),
})

// GET - List all payroll voucher types
export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const isActive = searchParams.get("isActive")

    const where: any = {
      companyId: user.companyId,
    }

    if (isActive !== null) {
      where.isActive = isActive === "true"
    }

    const voucherTypes = await prisma.payrollVoucherType.findMany({
      where,
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({
      success: true,
      data: voucherTypes,
    })
  } catch (error: any) {
    console.error("Error fetching payroll voucher types:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch payroll voucher types" },
      { status: 500 }
    )
  }
}

// POST - Create new payroll voucher type
export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = createPayrollVoucherTypeSchema.parse(body)

    // Check if code already exists for this company
    if (validatedData.code) {
      const existing = await prisma.payrollVoucherType.findFirst({
        where: {
          companyId: user.companyId,
          code: validatedData.code,
        },
      })

      if (existing) {
        return NextResponse.json(
          { error: "Voucher type code already exists" },
          { status: 400 }
        )
      }
    }

    const voucherType = await prisma.payrollVoucherType.create({
      data: {
        ...validatedData,
        companyId: user.companyId,
      },
    })

    return NextResponse.json({
      success: true,
      data: voucherType,
      message: "Payroll voucher type created successfully",
    })
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Validation error", errors: error.errors },
        { status: 400 }
      )
    }

    console.error("Error creating payroll voucher type:", error)
    return NextResponse.json(
      { error: error.message || "Failed to create payroll voucher type" },
      { status: 500 }
    )
  }
}

