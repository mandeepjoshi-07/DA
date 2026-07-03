import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { hashPassword } from "@/lib/auth"
import { z } from "zod"

const resetPasswordSchema = z.object({
  email: z.string().email("Invalid email address"),
  newPassword: z.string()
    .min(8, "Password must be at least 8 characters long")
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, 
      "Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character"),
  confirmPassword: z.string().min(1, "Password confirmation is required")
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"]
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const validatedData = resetPasswordSchema.parse(body)
    const { email, newPassword } = validatedData

    // Find the user and check if they have a verified reset token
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
        lastName: true,
        role: true,
        isActive: true
      }
    })

    if (!user) {
      return NextResponse.json(
        { success: false, error: "User not found or not authorized" },
        { status: 404 }
      )
    }

    // Check if there's a verified (used) reset token for this user
    const verifiedToken = await prisma.passwordResetToken.findFirst({
      where: { 
        userId: user.id,
        email: email.toLowerCase(),
        used: true,
        expiresAt: {
          gte: new Date(Date.now() - 30 * 60 * 1000) // Token used within last 30 minutes
        }
      },
      orderBy: {
        updatedAt: 'desc'
      }
    })

    if (!verifiedToken) {
      return NextResponse.json(
        { success: false, error: "No verified reset session found. Please complete the verification process first." },
        { status: 400 }
      )
    }

    // Hash the new password
    const hashedPassword = await hashPassword(newPassword)

    // Update user password
    await prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        updatedAt: new Date()
      }
    })

    // Clean up all reset tokens for this user
    await prisma.passwordResetToken.deleteMany({
      where: { userId: user.id }
    })

    // Log the password reset
    try {
      await prisma.userActivityLog.create({
        data: {
          userId: user.id,
          action: "PASSWORD_RESET_COMPLETED",
          description: "Worker completed password reset",
          ipAddress: request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown",
          metadata: JSON.stringify({
            email: email,
            resetAt: new Date().toISOString(),
            userAgent: request.headers.get("user-agent") || "unknown"
          })
        }
      })
    } catch (logError) {
      console.error("Failed to log password reset completion:", logError)
      // Don't fail the request if logging fails
    }

    return NextResponse.json({
      success: true,
      message: "Password has been reset successfully. You can now log in with your new password."
    })

  } catch (error) {
    console.error("Reset password error:", error)
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { 
          success: false, 
          error: "Validation failed",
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
