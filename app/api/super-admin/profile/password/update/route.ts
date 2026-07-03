import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdmin } from "@/lib/auth"
import { changeSuperAdminPasswordSchema } from "@/lib/validations/super-admin-profile.validation"
import bcrypt from "bcryptjs"

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireSuperAdmin(request)
    if (authResult instanceof NextResponse) return authResult
    const authUser = authResult

    const body = await request.json()
    const validatedData = changeSuperAdminPasswordSchema.parse(body)

    // Get current super admin user
    const user = await prisma.user.findUnique({
      where: {
        id: authUser.id,
        role: "super_admin",
      },
      select: { password: true },
    })

    if (!user) {
      return NextResponse.json({ error: "Super admin not found" }, { status: 404 })
    }

    // Verify current password
    const isCurrentPasswordValid = await bcrypt.compare(validatedData.currentPassword, user.password)
    if (!isCurrentPasswordValid) {
      return NextResponse.json({ error: "Current password is incorrect" }, { status: 400 })
    }

    // Hash new password with higher rounds for super admin
    const hashedNewPassword = await bcrypt.hash(validatedData.newPassword, 14)

    // Update password
    await prisma.user.update({
      where: { id: authUser.id },
      data: { password: hashedNewPassword },
    })

    // Log the activity
    await prisma.userActivityLog.create({
      data: {
        userId: authUser.id,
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
