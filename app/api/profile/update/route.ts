import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { updateProfileSchema } from "@/lib/validations/profile.validation"
import { ActivityLogService } from "@/lib/services/activity-log.service"

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const body = await request.json()
    const validatedData = updateProfileSchema.parse(body)

    // Check if phone number is already in use by another user
    if (validatedData.phone) {
      const existingUserWithPhone = await prisma.user.findFirst({
        where: {
          phone: validatedData.phone,
          id: { not: user.id },
        },
      })

      if (existingUserWithPhone) {
        return NextResponse.json(
          { 
            success: false,
            error: "This phone number is already in use by another account. Please try with a different one.",
            message: "This phone number is already in use by another account. Please try with a different one." 
          }, 
          { status: 409 }
        )
      }
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: {
        firstName: validatedData.firstName,
        lastName: validatedData.lastName,
        email: validatedData.email,
        phone: validatedData.phone || null,
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        company: {
          select: {
            name: true,
          },
        },
      },
    })

    // Log the activity via centralized service
    try {
      const { ipAddress, userAgent } = ActivityLogService.extractRequestContext(request as unknown as Request)
      await ActivityLogService.logUserActivity({
        userId: user.id,
        action: "profile_updated",
        description: "User updated their profile information",
        ipAddress,
        userAgent,
        metadata: JSON.stringify({
          fields: Object.keys(validatedData),
        }) as any,
      })
    } catch (e) {
      console.error("Failed to log profile update activity:", e)
    }

    const profileData = {
      id: updatedUser.id,
      firstName: updatedUser.firstName,
      lastName: updatedUser.lastName,
      email: updatedUser.email,
      phone: updatedUser.phone,
    }

    return NextResponse.json({ profile: profileData })
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json({ error: "Validation failed", details: error }, { status: 400 })
    }
    console.error("Error updating profile:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
