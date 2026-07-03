import { NextRequest } from "next/server"
import { requireSuperAdmin } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { updateCouponSchema } from "@/lib/validations/coupon.validation"
import { createErrorResponse } from "@/lib/utils/validation-errors"

// POST /api/super-admin/coupons/actions
// Actions: get, update, delete
export async function POST(request: NextRequest) {
  // Ensure only super admins can access
  const authResult = await requireSuperAdmin(request)
  if (authResult instanceof Response) return authResult

  try {
    const body = await request.json()
    const { action, id, ...data } = body

    if (!action || !id) {
      return Response.json(
        { success: false, error: "Action and ID are required" },
        { status: 400 }
      )
    }

    switch (action) {
      case "get":
        return await getCouponById(id)
      
      case "update":
        return await updateCoupon(id, data)
      
      case "delete":
        return await deleteCoupon(id)
      
      default:
        return Response.json(
          { success: false, error: "Invalid action" },
          { status: 400 }
        )
    }
  } catch (error) {
    console.error("Error in coupon actions:", error)
    return Response.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

// Get coupon by ID
async function getCouponById(id: string) {
  try {
    const coupon = await prisma.coupon.findUnique({
      where: { id },
      include: {
        createdBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        usages: {
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
            company: {
              select: {
                id: true,
                name: true,
              },
            },
          },
          orderBy: {
            usedAt: "desc",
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

    return Response.json({
      success: true,
      data: coupon,
    })
  } catch (error) {
    console.error("Error fetching coupon:", error)
    return Response.json(
      { success: false, error: "Failed to fetch coupon" },
      { status: 500 }
    )
  }
}

// Update coupon
async function updateCoupon(id: string, data: any) {
  try {
    const validatedData = updateCouponSchema.parse(data)

    // Check if coupon exists
    const existingCoupon = await prisma.coupon.findUnique({
      where: { id },
    })

    if (!existingCoupon) {
      return Response.json(
        { success: false, error: "Coupon not found" },
        { status: 404 }
      )
    }

    // If updating code, check for uniqueness
    if (validatedData.code && validatedData.code !== existingCoupon.code) {
      const codeExists = await prisma.coupon.findUnique({
        where: { code: validatedData.code },
      })

      if (codeExists) {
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
    }

    // Prepare update data
    const updateData: any = { ...validatedData }
    
    if (updateData.validFrom) {
      updateData.validFrom = new Date(updateData.validFrom)
    }
    
    // Handle validUntil - convert empty string to null
    if (updateData.validUntil !== undefined) {
      if (updateData.validUntil === "" || updateData.validUntil === null || updateData.validUntil === undefined) {
        updateData.validUntil = null
      } else {
        updateData.validUntil = new Date(updateData.validUntil)
      }
    }

    // Update the coupon
    const updatedCoupon = await prisma.coupon.update({
      where: { id },
      data: updateData,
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
      message: "Coupon updated successfully",
      data: updatedCoupon,
    })
  } catch (error: any) {
    return createErrorResponse(error, "Failed to update coupon")
  }
}

// Delete coupon
async function deleteCoupon(id: string) {
  try {
    // Check if coupon exists
    const existingCoupon = await prisma.coupon.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            usages: true,
          },
        },
      },
    })

    if (!existingCoupon) {
      return Response.json(
        { success: false, error: "Coupon not found" },
        { status: 404 }
      )
    }

    // Check if coupon has been used
    if (existingCoupon._count.usages > 0) {
      return Response.json(
        { 
          success: false, 
          error: "Cannot delete coupon that has been used. Consider deactivating it instead." 
        },
        { status: 400 }
      )
    }

    // Delete the coupon
    await prisma.coupon.delete({
      where: { id },
    })

    return Response.json({
      success: true,
      message: "Coupon deleted successfully",
    })
  } catch (error: any) {
    return createErrorResponse(error, "Failed to delete coupon")
  }
}
