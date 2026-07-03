import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { email, otp } = body

    if (!email || !otp) {
      return NextResponse.json({ message: "Email and OTP are required" }, { status: 400 })
    }

    const leadOtp = await prisma.leadOTP.findFirst({
      where: {
        email,
        otp,
      },
      orderBy: {
        createdAt: "desc",
      },
    })

    if (!leadOtp) {
      return NextResponse.json({ message: "Invalid OTP. Please check and try again." }, { status: 400 })
    }

    if (new Date() > leadOtp.expiresAt) {
      return NextResponse.json({ message: "OTP has expired. Please request a new one." }, { status: 400 })
    }

    if (leadOtp.verified) {
      return NextResponse.json({ message: "OTP has already been verified." }, { status: 400 })
    }

    // Mark as verified
    await prisma.leadOTP.update({
      where: { id: leadOtp.id },
      data: { verified: true },
    })

    return NextResponse.json({
      message: "OTP verified successfully.",
      verified: true,
    })
  } catch (error: any) {
    console.error("Verify Lead OTP error:", error)
    return NextResponse.json({ message: "Internal server error" }, { status: 500 })
  }
}
