import { type NextRequest, NextResponse } from "next/server"
import { findUserByEmail } from "@/lib/db"
import { generateToken, createAuthResponse } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { z } from "zod"

const postPaymentLoginSchema = z.object({
  email: z.string().email("Invalid email address"),
  companyId: z.string().min(1, "Company ID is required"),
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Validate input
    const validatedData = postPaymentLoginSchema.parse(body)
    const { email, companyId } = validatedData

    // Find user by email
    const user = await findUserByEmail(email.toLowerCase())
    if (!user) {
      return NextResponse.json(
        {
          success: false,
          error: "User not found",
        },
        { status: 404 },
      )
    }

    // Check if user belongs to the specified company
    if (user.companyId !== companyId) {
      return NextResponse.json(
        {
          success: false,
          error: "User does not belong to this company",
        },
        { status: 403 },
      )
    }
    // Get company details with subscription plan
    const company = await prisma.company.findUnique({
      where: { id: companyId },
      select: {
        id: true,
        name: true,
        email: true,
        subscriptionPlan: true,
        status: true
      }
    })

    if (!company) {
      return NextResponse.json(
        {
          success: false,
          error: "Company not found",
        },
        { status: 404 },
      )
    }

    // For non-free plans, verify payment completion
    if (company.subscriptionPlan !== "free" && company.subscriptionPlan !== "Free") {
      const completedPayment = await prisma.subscriptionPayment.findFirst({
        where: {
          companyId: company.id,
          subscriptionPlan: company.subscriptionPlan,
          status: "completed"
        },
        orderBy: {
          createdAt: "desc"
        }
      })

      if (!completedPayment) {
        return NextResponse.json(
          {
            success: false,
            error: "Payment not completed",
            requiresPayment: true,
          },
          { status: 402 }
        )
      }
    }

    // Generate JWT token
    const token = generateToken(user.id, user.role, user.companyId)

    // Return success response with token
    return await createAuthResponse(token, user)
  } catch (error) {
    console.error("Post-payment login error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: error.errors[0].message,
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

