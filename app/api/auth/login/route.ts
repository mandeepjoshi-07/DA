import { type NextRequest, NextResponse } from "next/server"
import { findUserByEmail, updateUserLastLogin } from "@/lib/db"
import { verifyPassword, generateToken, generateRefreshToken, createAuthResponse } from "../../../../lib/auth"
import { z } from "zod"
import { ActivityLogService } from "@/lib/services/activity-log.service"
import { prisma } from "@/lib/db"

const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Validate input
    const validatedData = loginSchema.parse(body)
    const { email, password } = validatedData

    // Find user by email
    const user = await findUserByEmail(email.toLowerCase())
    if (!user) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid email or password",
        },
        { status: 401 },
      )
    }

    // Verify password
    const isValidPassword = await verifyPassword(password, user.password)
    if (!isValidPassword) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid email or password",
        },
        { status: 401 },
      )
    }


    // Check if email is verified
    if (!user.emailVerified) {
      return NextResponse.json(
        {
          success: false,
          error: "Please verify your email address before signing in. Check your inbox for the verification link.",
          requiresEmailVerification: true,
          userEmail: user.email,
        },
        { status: 400 },
      )
    }

    // Get company details with subscription plan
    const company = await prisma.company.findUnique({
      where: { id: user.companyId! },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        subscriptionPlan: true,
        onboardingCompleted: true,
        status: true
      }
    })

    if (!company) {
      console.error("❌ Company not found for user:", user.id)
      return NextResponse.json(
        {
          success: false,
          error: "Company not found",
        },
        { status: 404 },
      )
    }

    // Check payment status for non-free plans
    const freePlans = ["free", "Free", "Starter", "starter"]
    const isFreePlan = freePlans.includes(company.subscriptionPlan)

    // Check payment status but allow login regardless
    let paymentRequired = false
    let paymentReason = null

    // If company status is Pending, payment is required
    if (company.status === "Pending") {
      paymentRequired = true
      paymentReason = "Account setup incomplete"
    }

    // For non-free plans, check if there's a completed payment
    if (!isFreePlan && !paymentRequired) {
      // Check if there's a completed subscription payment for this company
      const completedPayment = await prisma.subscriptionPayment.findFirst({
        where: {
          companyId: company.id,
          status: "completed"
        },
        orderBy: {
          createdAt: "desc"
        }
      })

      if (!completedPayment) {
        paymentRequired = true
        paymentReason = "Payment required for subscription"
      } else {
        // Additional check: if payment exists but is for a different plan, require new payment
        const currentPlanPayment = await prisma.subscriptionPayment.findFirst({
          where: {
            companyId: company.id,
            subscriptionPlan: company.subscriptionPlan,
            status: "completed"
          },
          orderBy: {
            createdAt: "desc"
          }
        })

        if (!currentPlanPayment) {
          paymentRequired = true
          paymentReason = "Payment required for current plan"
        }
      }
    }

    // Generate JWT token with companyId
    const token = generateToken(user.id, user.role, user.companyId as any)
    const refreshToken = generateRefreshToken(user.id, user.role, user.companyId as any)

    // Update last login (non-critical — ignore if table is read-only)
    try { await updateUserLastLogin(user.id) } catch { /* ignore */ }

    // Add payment status to user data
    const userWithPaymentStatus = {
      ...user,
      company: company,
      paymentRequired,
      paymentReason
    }

    try {
      await ActivityLogService.logUserActivity({
        userId: user.id,
        action: "login",
        description: "User logged in",
        ipAddress:
          request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
          request.headers.get("x-real-ip") ||
          undefined,
        userAgent: request.headers.get("user-agent")?.substring(0, 255) || undefined,
        metadata: JSON.stringify({
          rememberMe: Boolean((body as any).rememberMe) || false,
          loginTime: new Date().toISOString(),
        }) as any,
      })
    } catch (e) {
      console.error("Failed to log user login activity:", e)
    }

    // Return success response with token and payment status
    return await createAuthResponse(token, userWithPaymentStatus, refreshToken)
  } catch (error) {
    console.error("Login error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: error.issues[0].message,
        },
        { status: 400 },
      )
    }

    return NextResponse.json(
      {
        success: false,
        error: "Internal server error",
      },
      { status: 500 },
    )
  }
}
