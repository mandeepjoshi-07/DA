import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { updateProfileSchema } from "@/lib/validations/profile.validation"
import { ActivityLogService } from "@/lib/services/activity-log.service"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const profileData = {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      phone: user.phone,
      company: user.company?.name,
      commpanyId: user.companyId,
    }

    return NextResponse.json(profileData)
  } catch (error) {
    console.error("Error fetching profile:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = updateProfileSchema.parse(body) as any;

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

// Server-compat: alias PUT as POST for proxies that block PUT
export { PUT as POST }
