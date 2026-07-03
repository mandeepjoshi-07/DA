import { NextRequest } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { createCouponUsageSchema } from "@/lib/validations/coupon.validation"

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
    const validatedData = createCouponUsageSchema.parse({
      ...body,
      userId: user.id,
      companyId: user.companyId,
    })

    // Verify the coupon exists and is still valid
    const coupon = await prisma.coupon.findUnique({
      where: { id: validatedData.couponId },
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
    })

    if (!coupon) {
      return Response.json(
        { success: false, error: "Coupon not found" },
        { status: 404 }
      )
    }

    if (!coupon.isActive) {
      return Response.json(
        { success: false, error: "Coupon is no longer active" },
        { status: 400 }
      )
    }

    // Check validity dates
    const now = new Date()
    if (coupon.validFrom > now) {
      return Response.json(
        { success: false, error: "Coupon is not yet valid" },
        { status: 400 }
      )
    }

    if (coupon.validUntil && coupon.validUntil < now) {
      return Response.json(
        { success: false, error: "Coupon has expired" },
        { status: 400 }
      )
    }

    // Check usage limits
    if (coupon.maxUses && coupon._count.usages >= coupon.maxUses) {
      return Response.json(
        { success: false, error: "Coupon has reached its usage limit" },
        { status: 400 }
      )
    }

    if (coupon.maxUsesPerUser && coupon.usages.length >= coupon.maxUsesPerUser) {
      return Response.json(
        { success: false, error: "User has reached the usage limit for this coupon" },
        { status: 400 }
      )
    }

    // Use a transaction to ensure consistency
    const result = await prisma.$transaction(async (tx) => {
      // Create the usage record
      const usage = await tx.couponUsage.create({
        data: {
          couponId: validatedData.couponId,
          userId: user.id,
          companyId: user.companyId!,
          orderId: validatedData.orderId,
          discount: validatedData.discount,
        },
        include: {
          coupon: {
            select: {
              code: true,
              name: true,
            },
          },
        },
      })

      // Update the coupon's used count
      await tx.coupon.update({
        where: { id: validatedData.couponId },
        data: {
          usedCount: {
            increment: 1,
          },
        },
      })

      return usage
    })

    return Response.json({
      success: true,
      message: `Coupon "${result.coupon.code}" has been used successfully`,
      data: {
        usageId: result.id,
        discount: result.discount,
        usedAt: result.usedAt,
      },
    })
  } catch (error: any) {
    console.error("Error recording coupon usage:", error)
    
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

    // Handle unique constraint violations or other database errors
    if (error.code === "P2002") {
      return Response.json(
        { success: false, error: "Coupon usage already recorded" },
        { status: 400 }
      )
    }

    return Response.json(
      { success: false, error: "Failed to record coupon usage" },
      { status: 500 }
    )
  }
}
