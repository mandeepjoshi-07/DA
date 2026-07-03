import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { z } from "zod"
import { randomBytes } from "crypto"
import { emailService } from "@/lib/services/email.service"

const sendVerificationEmailSchema = z.object({
  email: z.string().email("Invalid email address"),
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const validatedData = sendVerificationEmailSchema.parse(body)
    const { email } = validatedData

    // Find user by email
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        emailVerified: true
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

    // Check if email is already verified
    if (user.emailVerified) {
      return NextResponse.json(
        {
          success: false,
          error: "Email is already verified.",
        },
        { status: 400 }
      )
    }

    // Generate verification token
    const token = randomBytes(32).toString('hex')
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours

    // Delete any existing verification tokens for this user
    await prisma.emailVerificationToken.deleteMany({
      where: { userId: user.id }
    })

    // Create new verification token
    await prisma.emailVerificationToken.create({
      data: {
        userId: user.id,
        email: user.email,
        token,
        expiresAt,
        used: false
      }
    })

    // Send verification email
    const verificationUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}auth/verify-email?token=${token}&email=${encodeURIComponent(user.email)}`
    
    try {
      if (emailService) {
        await emailService.sendVerificationEmail(
          user.email,
          user.firstName,
          user.lastName,
          verificationUrl
        )
      } else {
        console.warn("Email service not configured, verification email not sent")
      }
    } catch (emailError) {
      console.error("Failed to send verification email:", emailError)
      // Don't fail the request if email sending fails
    }

    return NextResponse.json({
      success: true,
      message: "Verification email sent successfully! Please check your inbox and click the verification link.",
    })

  } catch (error: any) {
    console.error("Send verification email error:", error)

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
