import { type NextRequest, NextResponse } from "next/server"
import { resetPasswordSchema } from "@/lib/validations/auth.validation"
import bcrypt from "bcryptjs"
import { prisma } from "@/lib/db"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Validate request body
    const validatedData = resetPasswordSchema.parse(body)
    const { email, otp, newPassword } = validatedData

    // Check if OTP exists and is valid
    const token = await prisma.passwordResetToken.findFirst({
      where: {
        email,
        otp,
      },
      orderBy: {
        createdAt: "desc",
      },
    })

    if (!token) {
      return NextResponse.json({ message: "Invalid OTP. Please verify your OTP first." }, { status: 400 })
    }

    // Check if OTP is expired
    if (new Date() > token.expiresAt) {
      return NextResponse.json({ message: "OTP has expired. Please request a new one." }, { status: 400 })
    }

    // Check if OTP is already used
    if (token.used) {
      return NextResponse.json({ message: "OTP has already been used. Please request a new one." }, { status: 400 })
    }

    // Hash the new password
    const hashedPassword = await bcrypt.hash(newPassword, 12)

    // Use transaction to update password and mark OTP as used
    await prisma.$transaction([
      prisma.user.update({
        where: { id: token.userId },
        data: {
          password: hashedPassword,
          updatedAt: new Date(),
        },
      }),
      prisma.passwordResetToken.update({
        where: { id: token.id },
        data: {
          used: true,
          updatedAt: new Date(),
        },
      }),
    ])

    return NextResponse.json({
      message: "Password has been reset successfully. You can now login with your new password.",
    })
  } catch (error: any) {
    console.error("Reset password error:", error)

    if (error.name === "ZodError") {
      return NextResponse.json({ message: "Invalid input data", errors: error.errors }, { status: 400 })
    }

    return NextResponse.json({ message: "Internal server error" }, { status: 500 })
  } finally {
    await prisma.$disconnect()
  }
}
