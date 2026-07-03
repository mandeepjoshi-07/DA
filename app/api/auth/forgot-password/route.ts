import { type NextRequest, NextResponse } from "next/server"
import { forgotPasswordSchema } from "@/lib/validations/auth.validation"
import crypto from "crypto"
import { emailService } from "@/lib/services/email.service"
import { prisma } from "@/lib/db"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Validate request body
    const validatedData = forgotPasswordSchema.parse(body)
    const { email } = validatedData

    // Check if user exists
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, firstName: true, lastName: true, role: true },
    })

    if (!user) {
      return NextResponse.json(
        { message: "If an account with this email exists, you will receive a password reset email." },
        { status: 200 },
      )
    }

    // Generate 6-digit OTP
    const otp = crypto.randomInt(100000, 999999).toString()
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000) // 10 minutes from now

    // Store OTP in database (upsert to handle existing tokens)
    await prisma.passwordResetToken.upsert({
      where: { email },
      update: {
        otp,
        expiresAt: otpExpiry,
        used: false,
        createdAt: new Date(),
      },
      create: {
        userId: user.id,
        email,
        otp,
        expiresAt: otpExpiry,
        used: false,
      },
    })

    // Send OTP via email
    let emailSent = false;
    if (emailService) {
      emailSent = await emailService.sendPasswordResetOTP(email, otp, user.firstName);
    }

    if (!emailSent) {
      console.error(`Failed to send email to ${email}. OTP: ${otp}`);
      // In development, still return OTP for testing
      if (process.env.NODE_ENV === "development") {
        return NextResponse.json({
          message: "Password reset OTP has been generated. Email service unavailable.",
          otp: otp,
        });
      }
    }

    return NextResponse.json({
      message: "Password reset OTP has been sent to your email address.",
      // Only return OTP in development for testing purposes
      otp: process.env.NODE_ENV === "development" && !emailSent ? otp : undefined,
    })
  } catch (error: any) {
    console.error("Forgot password error:", error)

    if (error.name === "ZodError") {
      return NextResponse.json({ message: "Invalid input data", errors: error.errors }, { status: 400 })
    }

    return NextResponse.json({ message: "Internal server error" }, { status: 500 })
  } finally {
    await prisma.$disconnect()
  }
}
