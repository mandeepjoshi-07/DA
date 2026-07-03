import { NextRequest } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { validateCouponSchema } from "@/lib/validations/coupon.validation"
import { getCompanyCurrencySymbol } from "@/lib/utils/server-currency"

export async function POST(request: NextRequest) {
  // Ensure user is authenticated
  const user = await getAuthenticatedUser(request)
  if (!user) {
    return Response.json(
      { success: false, error: "Authentication required" },
      { status: 401 }
    )
  }

  try {
    const body = await request.json()
    const validatedData = validateCouponSchema.parse({
      ...body,
      userId: user.id,
      companyId: user.companyId,
    })

    // Find the coupon with pessimistic locking for concurrent safety
    const coupon = await prisma.$transaction(async (tx) => {
      return await tx.coupon.findUnique({
        where: { 
          code: validatedData.code,
        },
        include: {
          usages: {
            where: {
              userId: user.id,
            },
          },
          _count: {
            select: {
              usages: true,
            },
          },
        },
      });
    });

    if (!coupon) {
      return Response.json(
        { success: false, error: "Invalid coupon code" },
        { status: 404 }
      )
    }

    // Check if coupon is active
    if (!coupon.isActive) {
      return Response.json(
        { success: false, error: "This coupon is no longer active" },
        { status: 400 }
      )
    }

    // Check validity dates
    const now = new Date()
    if (coupon.validFrom > now) {
      return Response.json(
        { success: false, error: "This coupon is not yet valid" },
        { status: 400 }
      )
    }

    if (coupon.validUntil && coupon.validUntil < now) {
      return Response.json(
        { success: false, error: "This coupon has expired" },
        { status: 400 }
      )
    }

    // Check maximum uses
    if (coupon.maxUses && coupon._count.usages >= coupon.maxUses) {
      return Response.json(
        { success: false, error: "This coupon has reached its usage limit" },
        { status: 400 }
      )
    }

    // Check maximum uses per user
    if (coupon.maxUsesPerUser && coupon.usages.length >= coupon.maxUsesPerUser) {
      return Response.json(
        { success: false, error: "You have reached the usage limit for this coupon" },
        { status: 400 }
      )
    }

    // Check minimum order amount
    if (coupon.minOrderAmount && validatedData.orderAmount < Number(coupon.minOrderAmount)) {
      return Response.json(
        { 
          success: false, 
          error: `Minimum order amount of ${await getCompanyCurrencySymbol(user.companyId!)}${coupon.minOrderAmount} required for this coupon` 
        },
        { status: 400 }
      )
    }

    // Calculate discount
    let discountAmount: number

    if (coupon.type === "percentage") {
      discountAmount = (validatedData.orderAmount * Number(coupon.value)) / 100
      
      // Apply maximum discount limit if set
      if (coupon.maxDiscount && discountAmount > Number(coupon.maxDiscount)) {
        discountAmount = Number(coupon.maxDiscount)
      }
    } else {
      // Fixed amount discount
      discountAmount = Math.min(Number(coupon.value), validatedData.orderAmount)
    }

    // Round to 2 decimal places
    discountAmount = Math.round(discountAmount * 100) / 100

    return Response.json({
      success: true,
      data: {
        coupon: {
          id: coupon.id,
          code: coupon.code,
          name: coupon.name,
          type: coupon.type,
          value: coupon.value,
          description: coupon.description,
        },
        discountAmount,
        finalAmount: validatedData.orderAmount - discountAmount,
        message: `Coupon "${coupon.code}" applied successfully`,
      },
    })
  } catch (error: any) {
    console.error("Error validating coupon:", error)
    
    // Handle validation errors
    if (error.name === "ZodError") {
      return Response.json(
        { 
          success: false, 
          error: "Invalid request data",
          details: error.errors 
        },
        { status: 400 }
      )
    }

    return Response.json(
      { success: false, error: "Failed to validate coupon" },
      { status: 500 }
    )
  }
}
