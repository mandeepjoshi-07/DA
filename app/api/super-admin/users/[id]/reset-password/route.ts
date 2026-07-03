import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import crypto from "crypto"

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const admin = await getAuthenticatedUser(request);
    const { id } = await params;
    if (!admin) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Only super_admin or admin can trigger a reset
    if (!["super_admin", "owner", "admin"].includes(admin.role)) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 })
    }

    const user = await prisma.user.findUnique({
      where: { id: id },
      select: { id: true, email: true },
    })

    if (!user) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 })
    }

    // Create/reset OTP for password reset
    const otp = crypto.randomInt(100000, 999999).toString()
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000) // 10 minutes

    await prisma.passwordResetToken.upsert({
      where: { email: user.email },
      update: { otp, expiresAt: otpExpiry, used: false, updatedAt: new Date() },
      create: { userId: user.id, email: user.email, otp, expiresAt: otpExpiry, used: false },
    })

    // TODO: integrate email service to send OTP to user.email
    console.log(`Admin-triggered password reset for ${user.email}, OTP: ${otp}`)

    return NextResponse.json({
      success: true,
      message: "Password reset initiated. The user will receive instructions to reset their password.",
      // expose otp only in development, helpful for testing UI
      otp: process.env.NODE_ENV === "development" ? otp : undefined,
    })  
  } catch (error) {
    console.error("Admin reset password error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  } 
}


