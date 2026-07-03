import { type NextRequest, NextResponse } from "next/server"
import { createUser, createCompany, findUserByEmail, findUserByPhone } from "@/lib/db"
import { hashPassword, generateToken, createAuthResponse } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { z } from "zod"
import { verifyRecaptcha } from "@/lib/recaptcha"
import { detectCountryFromPhone } from "@/lib/country-utils"
import { randomBytes } from "crypto"
import { emailService } from "@/lib/services/email.service"
import { copyMasterTemplatesToCompany } from "@/lib/utils/maintenance-template-master"

const registerSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  companyName: z.string().optional().default(" "), // Optional, will be filled during onboarding
  companyEmail: z.string().email("Invalid company email"),
  phone: z.string().optional(),
  plan: z.enum(["free", "professional", "enterprise"]).optional().default("free"),
  paymentDetails: z.any().optional(), // Payment details from Razorpay
  recaptchaToken: z.string().min(1, "reCAPTCHA verification is required"),
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Validate input
    const validatedData = registerSchema.parse(body)
    const { email, password, firstName, lastName, companyName, companyEmail, phone, plan, paymentDetails, recaptchaToken } = validatedData

    // Verify reCAPTCHA
    const isRecaptchaValid = await verifyRecaptcha(recaptchaToken)
    if (!isRecaptchaValid) {
      return NextResponse.json(
        {
          success: false,
          error: "reCAPTCHA verification failed. Please try again.",
        },
        { status: 400 },
      )
    }

    // Check if user already exists
    const existingUser = await findUserByEmail(email.toLowerCase())
    if (existingUser) {
      return NextResponse.json(
        {
          success: false,
          error: "User with this email already exists",
        },
        { status: 409 },
      )
    }

    // Check if phone number already exists (if phone is provided)
    if (phone) {
      const existingUserByPhone = await findUserByPhone(phone)
      if (existingUserByPhone) {
        return NextResponse.json(
          {
            success: false,
            error: "User with this phone number already exists",
          },
          { status: 409 },
        )
      }
    }

    // Hash password
    const hashedPassword = await hashPassword(password)

    // Determine subscription plan and company status
    // Don't assign any plan during registration - user will choose later
    const subscriptionPlan = "Pending" // No plan assigned yet
    const companyStatus = "Pending" // Pending until plan is selected

    // Always fetch the free plan from the database based on price (0) and active status
    let planId: string | null = null
    try {
      const planRecord = await prisma.plan.findFirst({
        where: {
          AND: [
            { isActive: true },
            {
              pricing: {
                some: {
                  price: 0
                }
              }
            }
          ]
        },
        include: {
          pricing: true
        }
      })
      planId = planRecord?.id || null
    } catch (error) {
      console.warn("Could not find free plan in database:", error)
    }

    // Detect country settings from phone number
    const countrySettings = phone ? detectCountryFromPhone(phone) : {
      countryCode: 'US',
      countryName: 'United States',
      currency: 'USD',
      language: 'en',
      timezone: 'America/New_York',
      dateFormat: 'MM/DD/YYYY',
      phoneCode: '+1'
    }

    // Create company first with proper plan and status
    const company = await createCompany({
      name: companyName || "Company", // Use placeholder if not provided
      email: companyEmail,
      phone,
      address: undefined, // Will be filled during onboarding
      website: undefined, // Will be filled during onboarding
      subscriptionPlan,
      planId, // Add planId to company creation
      status: companyStatus,
      currency: countrySettings.currency,
      language: countrySettings.language,
      timezone: countrySettings.timezone,
      dateFormat: countrySettings.dateFormat,
    })

    // Create user (email not verified initially)
    const user = await createUser({
      email: email.toLowerCase(),
      password: hashedPassword,
      firstName,
      lastName,
      companyId: company.id,
      role: "admin", // First user in company becomes admin
      phone,
      emailVerified: false, // Email not verified initially
    })

    // Run heavy operations in background (fire-and-forget) to avoid timeout
    Promise.all([
      copyMasterTemplatesToCompany(company.id, user.id).catch((e: any) =>
        console.error('Error copying master templates:', e)
      ),
      import('@/lib/utils/account-seed').then(({ seedDefaultAccountGroups }) =>
        seedDefaultAccountGroups(company.id)
      ).catch((e: any) =>
        console.error('Error seeding account groups:', e)
      ),
    ])

    // Create subscription payment record
    if (plan !== "free") {
      const planPrices = {
        professional: 100,
        enterprise: 200,
      }

      const paymentStatus = paymentDetails ? "completed" : "initiated"
      const paymentId = paymentDetails?.paymentId || null
      const orderId = paymentDetails?.orderId || null

      // Calculate subscription dates
      const startDate = new Date()
      const endDate = new Date(startDate)
      endDate.setMonth(endDate.getMonth() + 1) // Monthly billing

      await prisma.subscriptionPayment.create({
        data: {
          companyId: company.id,
          amount: planPrices[plan as keyof typeof planPrices],
          currency: "INR",
          status: paymentStatus,
          paymentId: paymentId,
          orderId: orderId,
          subscriptionPlan: subscriptionPlan,
          billingCycle: "Monthly",
          startDate: paymentStatus === "completed" ? startDate : new Date(),
          endDate: paymentStatus === "completed" ? endDate : null,
          paymentMethod: paymentDetails ? "razorpay" : null,
          paymentDetails: paymentDetails ? JSON.stringify(paymentDetails) : null,
        },
      })
    }

    // Generate email verification token
    const verificationToken = randomBytes(32).toString('hex')
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours

    // Create verification token
    await prisma.emailVerificationToken.create({
      data: {
        userId: user.id,
        email: user.email,
        token: verificationToken,
        expiresAt
      }
    })

    // Send verification email in background (non-blocking)
    if (emailService) {
      const verificationUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}auth/verify-email?token=${verificationToken}&email=${encodeURIComponent(user.email)}`
      emailService.sendVerificationEmail(user.email, user.firstName, user.lastName, verificationUrl)
        .catch((err: any) => console.error('Failed to send verification email:', err))
    }

    return NextResponse.json({
      success: true,
      message: "Registration successful! Please check your email and click the verification link to activate your account.",
      data: {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          emailVerified: false
        },
        requiresEmailVerification: true
      }
    })
  } catch (error) {
    console.error("Registration error:", error)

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
