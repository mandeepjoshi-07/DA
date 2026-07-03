import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { changeSuperAdminPasswordSchema } from "@/lib/validations/super-admin-profile.validation"
import bcrypt from "bcryptjs"

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (user.role?.toLowerCase() !== "blogger") return NextResponse.json({ error: "Blogger access required" }, { status: 403 })

    const body = await request.json()
    const validatedData = changeSuperAdminPasswordSchema.parse(body)

    // Get current blogger user
    const currentUser = await prisma.user.findUnique({
      where: {
        id: user.id,
        role: "blogger",
      },
      select: { password: true },
    })

    if (!currentUser) {
      return NextResponse.json({ error: "Blogger not found" }, { status: 404 })
    }

    // Verify current password
    const isCurrentPasswordValid = await bcrypt.compare(validatedData.currentPassword, currentUser.password)
    if (!isCurrentPasswordValid) {
      return NextResponse.json({ error: "Current password is incorrect" }, { status: 400 })
    }

    // Hash new password
    const hashedNewPassword = await bcrypt.hash(validatedData.newPassword, 12)

    // Update password
    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashedNewPassword },
    })

    // Log the activity
    await prisma.userActivityLog.create({
      data: {
        userId: user.id,
        action: "blogger_password_changed",
        description: "Blogger changed their password",
        ipAddress: request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown",
        userAgent: request.headers.get("user-agent") || "unknown",
      },
    })

    return NextResponse.json({ success: true, message: "Password updated successfully" })
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json({ error: "Validation failed", details: error }, { status: 400 })
    }
    console.error("Error changing blogger password:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

