import { type NextRequest, NextResponse } from "next/server"
import crypto from "crypto"
import { resendOTPSchema } from "@/lib/validations/auth.validation"
import { emailService } from "@/lib/services/email.service"
import { prisma } from "@/lib/db"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Validate request body
    const validatedData = resendOTPSchema.parse(body)
    const { email } = validatedData

    // Check if user exists
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, firstName: true },
    })

    if (!user) {
      return NextResponse.json(
        { message: "If an account with this email exists, you will receive a new OTP." },
        { status: 200 },
      )
    }

    // Generate new 6-digit OTP
    const otp = crypto.randomInt(100000, 999999).toString()
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000) // 10 minutes from now

    // Update OTP in database
    await prisma.passwordResetToken.update({
      where: { email },
      data: {
        otp,
        expiresAt: otpExpiry,
        used: false,
        createdAt: new Date(),
      },
    })

    // Send OTP via email (same flow as forgot-password)
    let emailSent = false
    if (emailService) {
      emailSent = await emailService.sendPasswordResetOTP(email, otp, user.firstName || undefined)
    }

    if (!emailSent) {
      console.error(`Failed to send email to ${email}. OTP: ${otp}`)
      if (process.env.NODE_ENV === "development") {
        return NextResponse.json({
          message: "Password reset OTP has been generated. Email service unavailable.",
          otp: otp,
        })
      }
    }

    return NextResponse.json({
      message: "Password reset OTP has been sent to your email address.",
      otp: process.env.NODE_ENV === "development" && !emailSent ? otp : undefined,
    })
  } catch (error: any) {
    console.error("Resend OTP error:", error)

    if (error.name === "ZodError") {
      return NextResponse.json({ message: "Invalid input data", errors: error.errors }, { status: 400 })
    }

    return NextResponse.json({ message: "Internal server error" }, { status: 500 })
  } finally {
    await prisma.$disconnect()
  }
}
