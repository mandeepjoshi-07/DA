import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { EmailService } from "@/lib/services/email.service"

const emailService = new EmailService({
  host: process.env.SMTP_HOST || "",
  port: parseInt(process.env.SMTP_PORT || "587"),
  secure: process.env.SMTP_SECURE === "true",
  auth: {
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
  },
})

// Generate a random 6-digit OTP
function generateOTP(): string {
  return Math.floor(100000 + Math.random() * 900000).toString()
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { name, email, phone } = body

    if (!name || !email) {
      return NextResponse.json({ message: "Name and email are required" }, { status: 400 })
    }

    // 1. Check if the user exists in the `users` table
    const existingUser = await prisma.user.findUnique({
      where: { email },
    })

    if (existingUser) {
      if (existingUser.isActive) {
        // Register + Active -> bypass OTP
        return NextResponse.json({
          message: "User is active. Verification bypassed.",
          success: true,
          bypassed: true,
        })
      }
      // Register + Inactive -> continue to send OTP
    } else {
      // NORegister
      // 2. Check if the email has already been verified in `leadOTP`
      const existingVerifiedOtp = await prisma.leadOTP.findFirst({
        where: {
          email,
          verified: true,
        },
      })

      if (existingVerifiedOtp) {
        // NORegister + But have email in db (verified) -> bypass OTP
        return NextResponse.json({
          message: "Email already verified. Verification bypassed.",
          success: true,
          bypassed: true,
        })
      }
      // NORegister + But do not have email in db (or not verified) -> continue to send OTP
    }

    const otp = generateOTP()
    // Expires in 10 minutes
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000)

    // Check if there's an existing unverified OTP for this email
    const existingUnverifiedOtp = await prisma.leadOTP.findFirst({
      where: {
        email,
        verified: false,
      },
    })

    if (existingUnverifiedOtp) {
      // Update the existing unverified record with new OTP and expiry
      await prisma.leadOTP.update({
        where: { id: existingUnverifiedOtp.id },
        data: {
          name,
          phone,
          otp,
          expiresAt,
        },
      })
    } else {
      // Create a new record if none exists or all previous are verified
      await prisma.leadOTP.create({
        data: {
          name,
          email,
          phone,
          otp,
          expiresAt,
        },
      })
    }

    const emailSent = await emailService.sendLeadCaptureOTP(email, otp, name)

    if (!emailSent) {
      return NextResponse.json({ message: "Failed to send email. Please try again." }, { status: 500 })
    }

    return NextResponse.json({
      message: "OTP sent successfully.",
      success: true,
    })
  } catch (error: any) {
    console.error("Send Lead OTP error:", error)
    return NextResponse.json({ message: "Internal server error" }, { status: 500 })
  }
}
