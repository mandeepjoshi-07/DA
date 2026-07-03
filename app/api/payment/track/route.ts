import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireAuth } from "@/lib/auth"
import { PaymentStatus } from "@/lib/payment-status"

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request)
    if (!user || user instanceof Response) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { planId, amount, currency, status = PaymentStatus.PENDING } = body

    if (!planId || !amount || !currency) {
      return NextResponse.json(
        { success: false, error: "Missing required fields" },
        { status: 400 }
      )
    }

    // Convert amount to number to ensure it's a Float
    const numericAmount = typeof amount === 'string' ? parseFloat(amount) : amount

    // Create or update payment tracking record
    const paymentTrack = await prisma.paymentTracking.upsert({
      where: {
        userId_planId: {
          userId: user.id,
          planId: planId
        }
      },
      update: {
        amount: numericAmount,
        currency,
        status,
        lastAttempt: new Date(),
        attemptCount: {
          increment: 1
        }
      },
      create: {
        userId: user.id,
        companyId: user.companyId!,
        planId,
        amount: numericAmount,
        currency,
        status,
        lastAttempt: new Date(),
        attemptCount: 1
      }
    })

    return NextResponse.json({
      success: true,
      data: paymentTrack
    })
  } catch (error) {
    console.error("Payment tracking error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request)
    if (!user || user instanceof Response) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Get user's payment tracking records
    const paymentTracks = await prisma.paymentTracking.findMany({
      where: {
        userId: user.id
      },
      orderBy: {
        lastAttempt: 'desc'
      }
    })

    return NextResponse.json({
      success: true,
      data: paymentTracks
    })
  } catch (error) {
    console.error("Get payment tracking error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
