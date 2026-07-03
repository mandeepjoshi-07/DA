import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { z } from "zod"

const verifyCodeSchema = z.object({
  email: z.string().email("Invalid email address"),
  otp: z.string().length(6, "OTP must be 6 digits")
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const validatedData = verifyCodeSchema.parse(body)
    const { email, otp } = validatedData

    // Find the reset token
    const resetToken = await prisma.passwordResetToken.findUnique({
      where: { 
        email: email.toLowerCase(),
        otp: otp
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            role: true,
            isActive: true
          }
        }
      }
    })

    if (!resetToken) {
      return NextResponse.json(
        { success: false, error: "Invalid or expired verification code" },
        { status: 400 }
      )
    }

    // Check if token is expired
    if (resetToken.expiresAt < new Date()) {
      // Delete expired token
      await prisma.passwordResetToken.delete({
        where: { id: resetToken.id }
      })

      return NextResponse.json(
        { success: false, error: "Verification code has expired. Please request a new one." },
        { status: 400 }
      )
    }

    // Check if token is already used
    if (resetToken.used) {
      return NextResponse.json(
        { success: false, error: "Verification code has already been used. Please request a new one." },
        { status: 400 }
      )
    }

    // Check if user is still active and is a worker
    if (resetToken.user?.role !== "worker") {
      return NextResponse.json(
        { success: false, error: "Not authorized for worker access" },
        { status: 403 }
      )
    }

    // Mark token as used
    await prisma.passwordResetToken.update({
      where: { id: resetToken.id },
      data: { used: true }
    })

    // Log the successful verification
    try {
      await prisma.userActivityLog.create({
        data: {
          userId: resetToken.user.id,
          action: "PASSWORD_RESET_CODE_VERIFIED",
          description: "Worker verified password reset code",
          ipAddress: request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown",
          metadata: JSON.stringify({
            email: email,
            verifiedAt: new Date().toISOString(),
            userAgent: request.headers.get("user-agent") || "unknown"
          })
        }
      })
    } catch (logError) {
      console.error("Failed to log code verification:", logError)
      // Don't fail the request if logging fails
    }

    return NextResponse.json({
      success: true,
      message: "Verification code is valid",
      data: {
        userId: resetToken.user.id,
        email: resetToken.user.email,
        firstName: resetToken.user.firstName,
        lastName: resetToken.user.lastName
      }
    })

  } catch (error) {
    console.error("Verify reset code error:", error)
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { 
          success: false, 
          error: "Invalid input",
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
