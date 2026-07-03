import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { updateSuperAdminProfileSchema } from "@/lib/validations/super-admin-profile.validation"

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (user.role !== "super_admin") return NextResponse.json({ error: "Super admin access required" }, { status: 403 })

    const body = await request.json()
    const validatedData = updateSuperAdminProfileSchema.parse(body)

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
      },
    })

    // Log the activity
    await prisma.userActivityLog.create({
      data: {
        userId: user.id,
        action: "super_admin_profile_updated",
        description: "Super admin updated their profile information",
        ipAddress: request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown",
        userAgent: request.headers.get("user-agent") || "unknown",
      },
    })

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
    console.error("Error updating super admin profile:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
