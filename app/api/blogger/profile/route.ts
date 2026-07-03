import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { updateSuperAdminProfileSchema } from "@/lib/validations/super-admin-profile.validation"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (user.role?.toLowerCase() !== "blogger") return NextResponse.json({ error: "Blogger access required" }, { status: 403 })

    const profileData = {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      phone: user.phone,
    }

    return NextResponse.json({ success: true, data: profileData })
  } catch (error) {
    console.error("Error fetching blogger profile:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (user.role?.toLowerCase() !== "blogger") return NextResponse.json({ error: "Blogger access required" }, { status: 403 })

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
        action: "blogger_profile_updated",
        description: "Blogger updated their profile information",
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

    return NextResponse.json({ success: true, data: profileData })
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json({ error: "Validation failed", details: error }, { status: 400 })
    }
    console.error("Error updating blogger profile:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}


// Server-compat: alias PUT as POST for proxies that block PUT
export { PUT as POST }
