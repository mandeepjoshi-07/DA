import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { emailService } from "@/lib/services/email.service"
import { z } from "zod"

const forgotPasswordSchema = z.object({
  email: z.string().email("Invalid email address")
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const validatedData = forgotPasswordSchema.parse(body)
    const { email } = validatedData

    // Check if user exists and is a worker
    const user = await prisma.user.findUnique({
      where: { 
        email: email.toLowerCase(),
        role: "worker",
        isActive: true
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true
      }
    })

    if (!user) {
      // Don't reveal if user exists or not for security
      return NextResponse.json({
        success: true,
        message: "If an account with this email exists, you will receive a password reset code."
      })
    }

    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString()
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000) // 10 minutes from now

    // Delete any existing reset tokens for this email
    await prisma.passwordResetToken.deleteMany({
      where: { email: email.toLowerCase() }
    })

    // Create new reset token
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        email: email.toLowerCase(),
        otp,
        expiresAt
      }
    })

    // Send email with OTP
    if (emailService) {
      const emailSent = await emailService.sendPasswordResetOTP(
        email,
        otp,
        user.firstName
      )

      if (!emailSent) {
        console.error("Failed to send password reset email to:", email)
        return NextResponse.json(
          { success: false, error: "Failed to send reset email. Please try again." },
          { status: 500 }
        )
      }
    } else {
      console.error("Email service not configured")
      return NextResponse.json(
        { success: false, error: "Email service not available. Please contact support." },
        { status: 500 }
      )
    }

    // Log the password reset request
    try {
      await prisma.userActivityLog.create({
        data: {
          userId: user.id,
          action: "PASSWORD_RESET_REQUESTED",
          description: "Associate requested password reset",
          ipAddress: request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown",
          metadata: JSON.stringify({
            email: email,
            requestedAt: new Date().toISOString(),
            userAgent: request.headers.get("user-agent") || "unknown"
          })
        }
      })
    } catch (logError) {
      console.error("Failed to log password reset request:", logError)
      // Don't fail the request if logging fails
    }

    return NextResponse.json({
      success: true,
      message: "If an account with this email exists, you will receive a password reset code."
    })

  } catch (error) {
    console.error("Forgot password error:", error)
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { 
          success: false, 
          error: "Invalid email address",
          details: error.errors.map(err => ({
            field: err.path.join('.'),
            message: err.message
          }))
        },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
