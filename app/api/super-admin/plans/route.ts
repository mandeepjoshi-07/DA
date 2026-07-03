import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdmin } from "@/lib/auth"
import { createPlanSchema } from "@/lib/validations/plan.validation"
import { MAX_PLANS } from "@/lib/constants/plans"
import { getBasicPlanFreeMonths, getBasicPlanFreeTrialDays } from "@/lib/utils/system-settings"

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireSuperAdmin(request)
    if (authResult instanceof NextResponse) return authResult

    const plans = await prisma.plan.findMany({
      include: {
        featurePlans: {
          include: {
            feature: true,
          },
        },
        pricing: true, // Uncomment after running database migration
      },
      orderBy: { sortOrder: "asc" },
    })

    // Add free trial info for all plans — use per-plan fields when explicitly set.
    // For Basic plan only, fall back to global system settings for backward compat.
    const [sysMonths, sysDays] = await Promise.all([
      getBasicPlanFreeMonths(),
      getBasicPlanFreeTrialDays(),
    ])

    const plansWithTrialInfo = plans.map((plan) => {
      const perPlanDays = plan.freeTrialDays
      const perPlanMonths = plan.freeMonthsPeriod ?? 0
      const isExplicitlyConfigured = plan.enableFreeTrial === true || perPlanMonths > 0 ||
        (perPlanDays !== null && perPlanDays !== 30)

      if (isExplicitlyConfigured) {
        return { ...plan, freeTrialDays: perPlanDays ?? 0, freeTrialMonths: perPlanMonths }
      }

      // Fallback to global system settings only for Basic plan (backward compat)
      if (plan.name.toLowerCase() === 'basic') {
        return { ...plan, freeTrialMonths: sysMonths, freeTrialDays: sysDays }
      }

      return { ...plan, freeTrialDays: perPlanDays ?? 0, freeTrialMonths: perPlanMonths }
    })

    return NextResponse.json(plansWithTrialInfo)
  } catch (error) {
    console.error("Error fetching plans:", error)
    return NextResponse.json({ message: "Failed to fetch plans" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireSuperAdmin(request)
    if (authResult instanceof NextResponse) return authResult

    const body = await request.json()
    const validatedData = createPlanSchema.parse(body)

    // Check current plan count
    const currentPlanCount = await prisma.plan.count()
    if (currentPlanCount >= MAX_PLANS) {
      return NextResponse.json(
        {
          message: `Maximum number of plans (${MAX_PLANS}) reached. Cannot create more plans.`,
          errors: {
            general: [`You can only create up to ${MAX_PLANS} plans. Please delete an existing plan first.`],
          },
        },
        { status: 400 },
      )
    }

    // Check if plan with same name and billing cycle already exists
    const existingPlan = await prisma.plan.findFirst({
      where: { 
        name: validatedData.name,
        billingCycle: validatedData.billingCycle
      },
    })

    if (existingPlan) {
      return NextResponse.json(
        {
          message: `Plan name "${validatedData.name}" already exists for ${validatedData.billingCycle} billing cycle. Please choose a different name or billing cycle.`,
          errors: {
            name: [`Plan name must be unique for the same billing cycle`],
          },
        },
        { status: 400 },
      )
    }

    const plan = await prisma.plan.create({
      data: {
        name: validatedData.name,
        displayName: validatedData.name, // Use name as displayName
        description: validatedData.description,
        billingCycle: validatedData.billingCycle,
        isActive: validatedData.isActive,
        sortOrder: validatedData.sortOrder,
        // Marketing discount fields
        marketingDiscountPercent: validatedData.marketingDiscountPercent as any,
        showMarketingDiscount: validatedData.showMarketingDiscount || false,
        pricing: {
          create: validatedData.pricing.map(pricing => ({
            currency: pricing.currency,
            price: pricing.price,
          })),
        },
      },
      include: {
        featurePlans: {
          include: {
            feature: true,
          },
        },
        pricing: true,
      },
    } as any)

    return NextResponse.json(plan, { status: 201 })
  } catch (error: any) {
    console.error("Error creating plan:", error)
    if (error.name === "ZodError") {
      return NextResponse.json(
        { message: "Validation failed", errors: error.flatten().fieldErrors },
        { status: 400 },
      )
    }
    return NextResponse.json({ message: "Failed to create plan" }, { status: 500 })
  }
}
