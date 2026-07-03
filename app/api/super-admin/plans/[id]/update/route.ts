import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdmin } from "@/lib/auth"
import { createPlanSchema } from "@/lib/validations/plan.validation"
import { setBasicPlanFreeMonths, setBasicPlanFreeTrialDays } from "@/lib/utils/system-settings"

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authResult = await requireSuperAdmin(request)
    if (authResult instanceof NextResponse) return authResult

    // Await params before using its properties
    const { id } = await params

    const body = await request.json()
    const validatedData = createPlanSchema.parse(body)

    // Check if plan name already exists with the same billing cycle (excluding current plan)
    const existingPlan = await prisma.plan.findFirst({
      where: {
        name: validatedData.name,
        billingCycle: validatedData.billingCycle,
        id: { not: id }
      }
    })

    if (existingPlan) {
      return NextResponse.json(
        { 
          success: false, 
          message: `Plan name "${validatedData.name}" already exists for ${validatedData.billingCycle} billing cycle. Please choose a different name or billing cycle.`,
          error: "DUPLICATE_NAME_BILLING_CYCLE"
        },
        { status: 400 }
      )
    }

    // First, delete existing pricing records
    await prisma.plan.update({
      where: { id },
      data: {
        pricing: {
          deleteMany: {}
        }
      }
    })

    // Resolve per-plan free trial values from the body
    const bodyTrialDays: number = typeof body.freeTrialDays === "number" ? body.freeTrialDays : 0
    const bodyTrialMonths: number = typeof body.freeTrialMonths === "number" ? body.freeTrialMonths : 0
    const isBasicBody = validatedData.name.toLowerCase() === 'basic'

    // Update the plan with new pricing
    const updatedPlan = await prisma.plan.update({
      where: { id },
      data: {
        name: validatedData.name,
        displayName: validatedData.name, // Use name as displayName
        description: validatedData.description,
        billingCycle: validatedData.billingCycle,
        isActive: validatedData.isActive,
        sortOrder: validatedData.sortOrder,
        // Marketing discount fields
        marketingDiscountPercent: validatedData.marketingDiscountPercent,
        showMarketingDiscount: validatedData.showMarketingDiscount || false,
        // Store free trial per-plan for all plans (monthly and yearly variants are independent)
        freeTrialDays: bodyTrialDays,
        freeMonthsPeriod: bodyTrialMonths,
        enableFreeTrial: bodyTrialDays > 0 || bodyTrialMonths > 0,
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
    })

    // Keep system settings in sync for backward-compat code that reads them
    // (per-plan fields saved above already fix the monthly/yearly isolation issue)
    if (isBasicBody) {
      try {
        if (bodyTrialDays > 0) {
          await setBasicPlanFreeTrialDays(bodyTrialDays)
          await setBasicPlanFreeMonths(0)
        } else if (bodyTrialMonths >= 0) {
          await setBasicPlanFreeMonths(bodyTrialMonths)
          await setBasicPlanFreeTrialDays(0)
        }
      } catch (error) {
        console.error("Error syncing system settings for Basic Plan free trial:", error)
      }
    }

    return NextResponse.json({ success: true, data: updatedPlan })
  } catch (error: any) {
    console.error("Error updating plan:", error)
    
    if (error.name === "ZodError") {
      return NextResponse.json(
        { 
          success: false,
          message: "Validation failed", 
          errors: error.flatten().fieldErrors 
        },
        { status: 400 }
      )
    }

    // Handle Prisma unique constraint error
    if (error.code === 'P2002') {
      return NextResponse.json(
        { 
          success: false,
          message: "Plan name already exists for this billing cycle. Please choose a different name or billing cycle.",
          error: "DUPLICATE_NAME_BILLING_CYCLE"
        },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { 
        success: false,
        message: "Failed to update plan" 
      }, 
      { status: 500 }
    )
  }
}
