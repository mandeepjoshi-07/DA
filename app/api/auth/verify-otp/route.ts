import { type NextRequest, NextResponse } from "next/server"
import { verifyOTPSchema } from "@/lib/validations/auth.validation"
import { prisma } from "@/lib/db"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Validate request body
    const validatedData = verifyOTPSchema.parse(body)
    const { email, otp } = validatedData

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
      return NextResponse.json({ message: "Invalid OTP. Please check and try again." }, { status: 400 })
    }

    // Check if OTP is expired
    if (new Date() > token.expiresAt) {
      return NextResponse.json({ message: "OTP has expired. Please request a new one." }, { status: 400 })
    }

    // Check if OTP is already used
    if (token.used) {
      return NextResponse.json({ message: "OTP has already been used. Please request a new one." }, { status: 400 })
    }

    return NextResponse.json({
      message: "OTP verified successfully. You can now reset your password.",
      verified: true,
    })
  } catch (error: any) {
    console.error("Verify OTP error:", error)

    if (error.name === "ZodError") {
      return NextResponse.json({ message: "Invalid input data", errors: error.errors }, { status: 400 })
    }

    return NextResponse.json({ message: "Internal server error" }, { status: 500 })
  } finally {
    await prisma.$disconnect()
  }
}
