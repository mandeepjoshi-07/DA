import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdmin } from "@/lib/auth"
import { createPlanSchema } from "@/lib/validations/plan.validation"
import { setBasicPlanFreeMonths, setBasicPlanFreeTrialDays } from "@/lib/utils/system-settings"

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authResult = await requireSuperAdmin(request)
    if (authResult instanceof NextResponse) return authResult

    const { id } = await params

    const plan = await prisma.plan.findUnique({
      where: { id },
    })

    if (!plan) {
      return NextResponse.json({ message: "Plan not found" }, { status: 404 })
    }

    return NextResponse.json({ success: true, data: plan })
  } catch (error) {
    console.error("Error fetching plan:", error)
    return NextResponse.json({ message: "Failed to fetch plan" }, { status: 500 })
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authResult = await requireSuperAdmin(request)
    if (authResult instanceof NextResponse) return authResult

    const { id } = await params

    const body = await request.json()
    const validatedData = createPlanSchema.parse(body)

    const planExists = await prisma.plan.findUnique({ where: { id } })
    if (!planExists) {
      return NextResponse.json({ message: "Plan not found" }, { status: 404 })
    }

    const existingPlan = await prisma.plan.findFirst({
      where: {
        name: validatedData.name,
        billingCycle: validatedData.billingCycle,
        id: { not: id },
      },
    })

    if (existingPlan) {
      return NextResponse.json(
        {
          success: false,
          message: `Plan name "${validatedData.name}" already exists for ${validatedData.billingCycle} billing cycle. Please choose a different name or billing cycle.`,
          error: "DUPLICATE_NAME_BILLING_CYCLE",
        },
        { status: 400 },
      )
    }

    // Resolve per-plan free trial values for all plans
    const isBasicPlan = validatedData.name.toLowerCase() === "basic"
    const bodyTrialDays: number = typeof body.freeTrialDays === "number" ? body.freeTrialDays : 0
    const bodyTrialMonths: number = typeof body.freeTrialMonths === "number" ? body.freeTrialMonths : 0

    await prisma.plan.update({
      where: { id },
      data: {
        pricing: {
          deleteMany: {},
        },
      },
    })

    const updatedPlan = await prisma.plan.update({
      where: { id },
      data: {
        name: validatedData.name,
        displayName: validatedData.name,
        description: validatedData.description,
        billingCycle: validatedData.billingCycle,
        isActive: validatedData.isActive,
        sortOrder: validatedData.sortOrder,
        marketingDiscountPercent: validatedData.marketingDiscountPercent,
        showMarketingDiscount: validatedData.showMarketingDiscount || false,
        // Store free trial per-plan for all plans (monthly/yearly variants are independent)
        freeTrialDays: bodyTrialDays,
        freeMonthsPeriod: bodyTrialMonths,
        enableFreeTrial: bodyTrialDays > 0 || bodyTrialMonths > 0,
        pricing: {
          create: validatedData.pricing.map((pricing) => ({
            currency: pricing.currency,
            price: pricing.price,
          })),
        },
      },
      include: {
        featurePlans: { include: { feature: true } },
        pricing: true,
      },
    })

    // Keep system settings in sync for backward-compat (per-plan fields above fix the isolation issue)
    if (isBasicPlan) {
      try {
        if (bodyTrialDays > 0) {
          await setBasicPlanFreeTrialDays(bodyTrialDays)
          await setBasicPlanFreeMonths(0)
        } else if (bodyTrialMonths >= 0) {
          await setBasicPlanFreeMonths(bodyTrialMonths)
          await setBasicPlanFreeTrialDays(0)
        }
      } catch (err) {
        console.error("Error syncing system settings for Basic Plan free trial:", err)
      }
    }

    return NextResponse.json({ success: true, data: updatedPlan })
  } catch (error: unknown) {
    const err = error as { name?: string; code?: string }
    console.error("Error updating plan:", error)

    if (err.name === "ZodError") {
      const zodError = error as { flatten: () => { fieldErrors: unknown } }
      return NextResponse.json(
        { success: false, message: "Validation failed", errors: zodError.flatten?.()?.fieldErrors },
        { status: 400 },
      )
    }

    if (err.code === "P2002") {
      return NextResponse.json(
        {
          success: false,
          message:
            "Plan name already exists for this billing cycle. Please choose a different name or billing cycle.",
          error: "DUPLICATE_NAME_BILLING_CYCLE",
        },
        { status: 400 },
      )
    }

    return NextResponse.json(
      { success: false, message: "Failed to update plan" },
      { status: 500 },
    )
  }
}
