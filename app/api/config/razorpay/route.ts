import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  try {
    const razorpayKeyId = process.env.RAZORPAY_KEY_ID

    if (!razorpayKeyId) {
      return NextResponse.json(
        { success: false, error: "Razorpay key ID not configured" },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      data: {
        keyId: razorpayKeyId
      }
    })
  } catch (error) {
    console.error("Error fetching Razorpay config:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
