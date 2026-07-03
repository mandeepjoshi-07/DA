import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requireAuth } from "@/lib/auth"
import razorpay from "@/lib/razorpay"

// Razorpay SDK's normalizeError crashes with TypeError when err.response is undefined
// (network errors / timeouts). This wrapper converts all failures to proper Errors.
async function razorpayCall<T>(label: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn()
  } catch (err: any) {
    const statusCode = err?.statusCode ?? err?.response?.status ?? "network-error"
    const description = err?.error?.description ?? err?.error?.code ?? err?.message ?? String(err)
    throw new Error(`Razorpay ${label} failed [${statusCode}]: ${description}`)
  }
}

export async function POST(request: NextRequest) {
  try {
    const user: any = await requireAuth(request)
    if (!user || user instanceof Response) {
      return Response.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    if (!user.companyId) {
      return Response.json({ success: false, error: "User company not found" }, { status: 404 })
    }

    const body = await request.json()
    const { planId, billingCycle, amount, currency } = body

    if (!planId || !billingCycle || amount === undefined || !currency) {
      return Response.json({ success: false, error: "Missing required fields" }, { status: 400 })
    }

    if (amount <= 0) {
      return Response.json({ success: false, error: "Use create-order for zero-amount payments" }, { status: 400 })
    }

    const planRecord = await prisma.plan.findFirst({
      where: {
        OR: [
          { id: planId },
          { displayName: planId },
        ],
      },
      select: { id: true, displayName: true, name: true },
    })

    if (!planRecord) {
      return Response.json({ success: false, error: "Plan not found" }, { status: 404 })
    }

    const cycle = (billingCycle || "").toLowerCase()
    const period: "monthly" | "yearly" = (cycle === "yearly" || cycle === "annual") ? "yearly" : "monthly"
    const billingCycleLabel = period === "yearly" ? "Yearly" : "Monthly"

    // GST at 18% for INR only
    const GST_RATE = 0.18
    const baseAmount = amount
    const gstAmount = currency.toUpperCase() === "INR" ? Math.round(baseAmount * GST_RATE * 100) / 100 : 0
    const totalAmount = Math.round((baseAmount + gstAmount) * 100) / 100
    const amountInPaise = Math.round(totalAmount * 100)

    // Create a Razorpay Plan for this billing cycle
    const razorpayPlan: any = await razorpayCall("plans.create", () =>
      (razorpay as any).plans.create({
        period,
        interval: 1,
        item: {
          name: gstAmount > 0
            ? `${planRecord.displayName} - ${billingCycleLabel} (Base: Rs.${baseAmount.toFixed(2)} + GST 18%: Rs.${gstAmount.toFixed(2)})`
            : `${planRecord.displayName} - ${billingCycleLabel}`,
          amount: amountInPaise,
          currency: currency.toUpperCase(),
        },
        notes: {
          planId: planRecord.id,
          planName: planRecord.displayName,
          billingCycle: period,
          companyId: user.companyId,
        },
      })
    )

    // total_count: how many billing cycles before subscription ends
    const totalCount = period === "yearly" ? 10 : 120

    // Create the Razorpay Subscription
    const razorpaySubscription: any = await razorpayCall("subscriptions.create", () =>
      (razorpay as any).subscriptions.create({
        plan_id: razorpayPlan.id,
        customer_notify: 1,
        quantity: 1,
        total_count: totalCount,
        notes: {
          companyId: user.companyId,
          userId: user.id,
          planId: planRecord.id,
          planName: planRecord.displayName,
          billingCycle: period,
        },
      })
    )

    // Record the initiated subscription payment
    const payment = await prisma.subscriptionPayment.create({
      data: {
        companyId: user.companyId,
        amount: totalAmount,
        currency: currency.toUpperCase(),
        status: "initiated",
        orderId: razorpaySubscription.id, // sub_xxx stored as orderId
        subscriptionPlan: planRecord.displayName,
        billingCycle: billingCycleLabel,
        paymentDetails: JSON.stringify({
          subscriptionType: "recurring",
          razorpayPlanId: razorpayPlan.id,
          razorpaySubscriptionId: razorpaySubscription.id,
          planId: planRecord.id,
          billingCycle: period,
          baseAmount,
          gstAmount,
          totalAmount,
          currency,
        }),
      },
    })

    return Response.json({
      success: true,
      subscriptionId: razorpaySubscription.id,
      paymentId: payment.id,
      baseAmount,
      gstAmount,
      totalAmount,
      currency: currency.toUpperCase(),
    })
  } catch (error) {
    console.error("Error creating Razorpay subscription:", error)
    return Response.json(
      {
        success: false,
        error: "Failed to create subscription",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    )
  }
}
