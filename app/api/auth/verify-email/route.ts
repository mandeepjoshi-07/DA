import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { z } from "zod"
import { emailService } from "@/lib/services/email.service"

const verifyEmailSchema = z.object({
  email: z.string().email("Valid email address is required"),
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const validatedData = verifyEmailSchema.parse(body)
    const { email } = validatedData

    // Find the user by email
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        emailVerified: true,
        emailVerifiedAt: true,
      }
    })

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          error: "User not found with this email address.",
        },
        { status: 404 }
      )
    }
    // Update user email verification status
    await prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerified: true,
        emailVerifiedAt: new Date()
      }
    })

    // Clean up any existing verification tokens for this user
    await prisma.emailVerificationToken.deleteMany({
      where: { userId: user.id }
    })

    // Send welcome email in background after successful verification
    if (emailService) {
      emailService.sendWelcomeEmail(user.email, user.firstName).catch((err: any) => {
        console.error("Failed to send welcome email:", err)
      })
    }

    return NextResponse.json({
      success: true,
      message: "Email verified successfully! You can now sign in to your account.",
      data: {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          emailVerified: true
        }
      }
    })

  } catch (error: any) {
    console.error("Email verification error:", error)

    if (error.name === "ZodError") {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid input data",
          details: error.errors
        },
        { status: 400 }
      )
    }

    return NextResponse.json(
      {
        success: false,
        error: "Internal server error. Please try again later.",
      },
      { status: 500 }
    )
  }
}
