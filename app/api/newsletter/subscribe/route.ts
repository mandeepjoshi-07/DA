import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/db"

const subscribeSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    
    // Validate email
    const validatedData = subscribeSchema.parse(body)
    const { email } = validatedData

    // Check if email is already subscribed (using Contact table as a simple newsletter subscriber list)
    const existingSubscription = await prisma.contact.findFirst({
      where: {
        email: email.toLowerCase(),
        source: "newsletter",
      },
    })

    if (existingSubscription) {
      return NextResponse.json({
        success: false,
        error: "This email is already subscribed to our newsletter.",
      }, { status: 409 })
    }

    // Get client IP and user agent
    const forwarded = request.headers.get("x-forwarded-for")
    const ipAddress = forwarded ? forwarded.split(",")[0] : request.headers.get("x-real-ip") || "unknown"
    const userAgent = request.headers.get("user-agent") || "unknown"

    // Store subscription in database (using Contact table with source="newsletter")
    await prisma.contact.create({
      data: {
        name: "Newsletter Subscriber", // Default name for newsletter subscribers
        email: email.toLowerCase(),
        subject: "Newsletter Subscription",
        message: "Newsletter subscription request",
        source: "newsletter",
        status: "subscribed",
        ipAddress,
        userAgent,
      },
    })

    return NextResponse.json({
      success: true,
      message: "Successfully subscribed to newsletter!",
    })
  } catch (error: any) {
    console.error("Newsletter subscription error:", error)

    if (error.name === "ZodError" || error.issues) {
      return NextResponse.json({
        success: false,
        error: error.errors?.[0]?.message || "Invalid email address",
      }, { status: 400 })
    }

    return NextResponse.json({
      success: false,
      error: "Failed to subscribe. Please try again later.",
    }, { status: 500 })
  }
}

