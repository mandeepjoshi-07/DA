import { NextRequest } from "next/server"
import { requireSuperAdmin } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { 
  createCouponSchema, 
  getCouponsQuerySchema,
  type CreateCouponData 
} from "@/lib/validations/coupon.validation"
import { createErrorResponse } from "@/lib/utils/validation-errors"

export async function GET(request: NextRequest) {
  // Ensure only super admins can access
  const authResult = await requireSuperAdmin(request)
  if (authResult instanceof Response) return authResult

  try {
    const { searchParams } = new URL(request.url)
    const query = getCouponsQuerySchema.parse({
      page: searchParams.get("page") || "1",
      limit: searchParams.get("limit") || "10",
      search: searchParams.get("search") || undefined,
      type: searchParams.get("type") || undefined,
      isActive: searchParams.get("isActive") || undefined,
      sortBy: searchParams.get("sortBy") || "createdAt",
      sortOrder: searchParams.get("sortOrder") || "desc",
    })

    const offset = (query.page - 1) * query.limit

    // Build where clause for filtering
    const where: any = {}

    if (query.search) {
      where.OR = [
        { code: { contains: query.search } },
        { name: { contains: query.search } },
        { description: { contains: query.search } },
      ]
    }

    if (query.type) {
      where.type = query.type
    }

    if (query.isActive !== undefined) {
      where.isActive = query.isActive
    }

    // Execute queries in parallel
    const [coupons, totalCount] = await Promise.all([
      prisma.coupon.findMany({
        where,
        include: {
          createdBy: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          _count: {
            select: {
              usages: true,
            },
          },
        },
        orderBy: {
          [query.sortBy]: query.sortOrder,
        },
        skip: offset,
        take: query.limit,
      }),
      prisma.coupon.count({ where }),
    ])

    const totalPages = Math.ceil(totalCount / query.limit)

    return Response.json({
      success: true,
      data: {
        coupons,
        pagination: {
          current: query.page,
          total: totalPages,
          count: totalCount,
          limit: query.limit,
        },
      },
    })
  } catch (error) {
    console.error("Error fetching coupons:", error)
    return Response.json(
      { success: false, error: "Failed to fetch coupons" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  // Ensure only super admins can access
  const authResult = await requireSuperAdmin(request)
  if (authResult instanceof Response) return authResult

  try {
    const body = await request.json()
    const validatedData = createCouponSchema.parse(body)

    // Check if coupon code already exists
    const existingCoupon = await prisma.coupon.findUnique({
      where: { code: validatedData.code },
    })

    if (existingCoupon) {
      return Response.json(
        {
          success: false,
          error: "Code already exists",
          message: "This coupon code is already in use",
          type: "duplicate",
          field: "code"
        },
        { status: 400 }
      )
    }

    // Create the coupon
    const coupon = await prisma.coupon.create({
      data: {
        ...validatedData,
        createdById: authResult.id,
        validFrom: new Date(validatedData.validFrom),
        validUntil: validatedData.validUntil ? new Date(validatedData.validUntil) : null,
      },
      include: {
        createdBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        _count: {
          select: {
            usages: true,
          },
        },
      },
    })

    return Response.json({
      success: true,
      message: "Coupon created successfully",
      data: coupon,
    })
  } catch (error: any) {
    return createErrorResponse(error, "Failed to create coupon")
  }
}
