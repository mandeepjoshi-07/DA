import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { createSupplierSchema, supplierQuerySchema } from "@/lib/validations/supplier.validation"
import { Prisma } from "@prisma/client"
import { getAuthenticatedUser } from "@/lib/auth"
import { ActivityLogService } from "@/lib/services/activity-log.service"

export async function GET(request: NextRequest) {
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

    const { searchParams } = new URL(request.url)
    const queryParams = Object.fromEntries(searchParams.entries())

    // Validate query parameters
    const validationResult = supplierQuerySchema.safeParse(queryParams)
    if (!validationResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid query parameters",
          details: validationResult?.error?.errors,
        },
        { status: 400 },
      )
    }

    const { page, limit, search, category, status, sortBy, sortOrder } = validationResult?.data

    // Convert page and limit back to numbers for calculations
    const pageNum = Number.parseInt(page)
    const limitNum = Number.parseInt(limit)
    const skip = (pageNum - 1) * limitNum

    // Build where clause
    const where: any = {
      companyId: user.companyId,
    }

    // Add search filter
    if (search) {
      where.OR = [
        { name: { contains: search, } },
        { contactPerson: { contains: search,  } },
        { email: { contains: search, } },
        { phone: { contains: search, } },
      ]
    }

    // Add category filter
    if (category) {
      where.category = { equals: category, }
    }

    // Add status filter
    if (status) {
      where.status = status
    }

    // Build orderBy clause
    const orderBy: Prisma.SupplierOrderByWithRelationInput = {}
    if (sortBy === "name") {
      orderBy.name = sortOrder
    } else if (sortBy === "createdAt") {
      orderBy.createdAt = sortOrder
    } else if (sortBy === "updatedAt") {
      orderBy.updatedAt = sortOrder
    }

    // Get total count for pagination
    const totalCount = await prisma.supplier.count({ where })

    // Get suppliers
    const suppliers = await prisma.supplier.findMany({
      where,
      orderBy,
      skip,
      take: limitNum,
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

    // Calculate pagination info
    const totalPages = Math.ceil(totalCount / limitNum)
    const hasNext = pageNum < totalPages
    const hasPrev = pageNum > 1

    const response = {
      suppliers: suppliers.map((supplier) => ({
        ...supplier,
        createdAt: supplier.createdAt.toISOString(),
        updatedAt: supplier.updatedAt.toISOString(),
      })),
      pagination: {
        page: pageNum,
        limit: limitNum,
        totalCount,
        totalPages,
        hasNext,
        hasPrev,
      },
    }

    return NextResponse.json({
      success: true,
      data: response,
    })
  } catch (error) {
    console.error("GET /api/suppliers error:", error)
    return NextResponse.json(
      {
        success: false,
        error: "Internal server error",
      },
      { status: 500 },
    )
  }
}

export async function POST(request: NextRequest) {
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

    // // Check permissions (admin, manager, or owner can create suppliers)
    // if (!["admin", "manager", "owner"].includes(user.role)) {
    //   return NextResponse.json({ success: false, error: "Insufficient permissions" }, { status: 403 })
    // }

    const body = await request.json()

    // Validate request body
    const validationResult = createSupplierSchema.safeParse(body)
    if (!validationResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid supplier data",
          details: validationResult?.error?.errors,
        },
        { status: 400 },
      )
    }

    const supplierData = validationResult?.data

    // Check if email already exists for this company
    const existingSupplier = await prisma.supplier.findFirst({
      where: {
        email: supplierData.email,
        companyId: user.companyId,
      },
    })

    if (existingSupplier) {
      return NextResponse.json(
        {
          success: false,
          error: "A supplier with this email already exists",
        },
        { status: 409 },
      )
    }

    // Create supplier
    const supplier = await prisma.supplier.create({
      data: {
        ...supplierData,
        companyId: user.companyId,
        status: "active", // Default status for new suppliers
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

    // Log user activity for supplier creation
    try {
      const { ipAddress, userAgent } = ActivityLogService.extractRequestContext(request as unknown as Request)
      await ActivityLogService.logUserActivity({
        userId: authuser.id,
        action: "supplier_created",
        description: `Created supplier ${supplier.name}`,
        ipAddress,
        userAgent,
        metadata: JSON.stringify({
          supplierId: supplier.id,
          supplierName: supplier.name,
          contactPerson: supplier.contactPerson,
          email: supplier.email,
          category: supplier.category || undefined,
        }),
      })
    } catch (e) {
      console.error("Failed to log supplier creation activity:", e)
    }

    return NextResponse.json(
      {
        success: true,
        data: {
          ...supplier,
          createdAt: supplier.createdAt.toISOString(),
          updatedAt: supplier.updatedAt.toISOString(),
        },
        message: "Supplier created successfully",
      },
      { status: 201 },
    )
  } catch (error) {
    console.error("POST /api/suppliers error:", error)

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
