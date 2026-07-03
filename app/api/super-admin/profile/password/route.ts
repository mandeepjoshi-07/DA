import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { changeSuperAdminPasswordSchema } from "@/lib/validations/super-admin-profile.validation"
import bcrypt from "bcryptjs"

export async function PUT(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (user.role !== "super_admin") return NextResponse.json({ error: "Super admin not found" }, { status: 404 })

    const body = await request.json()
    const validatedData = changeSuperAdminPasswordSchema.parse(body)

    // Get current super admin user
    const userRecord = await prisma.user.findUnique({
      where: {
        id: user.id,
        role: "super_admin",
      },
      select: { password: true },
    })

    if (!userRecord) {
      return NextResponse.json({ error: "Super admin not found" }, { status: 404 })
    }

    // Verify current password
    const isCurrentPasswordValid = await bcrypt.compare(validatedData.currentPassword, userRecord.password)
    if (!isCurrentPasswordValid) {
      return NextResponse.json({ error: "Current password is incorrect" }, { status: 400 })
    }

    // Hash new password with higher rounds for super admin
    const hashedNewPassword = await bcrypt.hash(validatedData.newPassword, 14)

    // Update password
    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashedNewPassword },
    })

    // Log the activity
    await prisma.userActivityLog.create({
      data: {
        userId: user.id,
        action: "super_admin_password_changed",
        description: "Super admin changed their password",
        ipAddress: request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown",
        userAgent: request.headers.get("user-agent") || "unknown",
      },
    })

    return NextResponse.json({ message: "Password updated successfully" })
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json({ error: "Validation failed", details: error }, { status: 400 })
    }
    console.error("Error changing super admin password:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// Server-compat: alias PUT as POST for proxies that block PUT
export { PUT as POST }
