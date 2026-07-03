import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requireAuth } from "@/lib/auth"
import razorpay from "@/lib/razorpay"

const GST_RATE = 0.18

function calcGst(baseAmount: number, currency: string) {
  if (currency.toUpperCase() !== "INR") {
    return { baseAmount, gstAmount: 0, totalAmount: baseAmount }
  }
  const gstAmount = Math.round(baseAmount * GST_RATE * 100) / 100
  const totalAmount = Math.round((baseAmount + gstAmount) * 100) / 100
  return { baseAmount, gstAmount, totalAmount }
}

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

    // Find the current active Razorpay recurring subscription (sub_xxx).
    // We do NOT cancel it here — cancellation happens in verify-subscription AFTER
    // the new payment is confirmed, so the user is never left without an active plan
    // if they abandon the checkout popup.
    const currentActiveSub = await prisma.subscriptionPayment.findFirst({
      where: {
        companyId: user.companyId,
        status: "completed",
        orderId: { startsWith: "sub_" },
      },
      orderBy: { createdAt: "desc" },
    })

    // Resolve plan record
    const planRecord = await prisma.plan.findFirst({
      where: { OR: [{ id: planId }, { displayName: planId }] },
      select: { id: true, displayName: true, name: true },
    })

    if (!planRecord) {
      return Response.json({ success: false, error: "Plan not found" }, { status: 404 })
    }

    const cycle = (billingCycle || "").toLowerCase()
    const period: "monthly" | "yearly" = cycle === "yearly" || cycle === "annual" ? "yearly" : "monthly"
    const billingCycleLabel = period === "yearly" ? "Yearly" : "Monthly"

    const { baseAmount, gstAmount, totalAmount } = calcGst(amount, currency)
    const amountInPaise = Math.round(totalAmount * 100)

    // Create new Razorpay Plan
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

    const totalCount = period === "yearly" ? 10 : 120

    // Create new Razorpay Subscription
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

    // Record initiated payment. previousSubscriptionId is used by verify-subscription
    // to cancel the old plan only after the new payment succeeds.
    const payment = await prisma.subscriptionPayment.create({
      data: {
        companyId: user.companyId,
        amount: totalAmount,
        currency: currency.toUpperCase(),
        status: "initiated",
        orderId: razorpaySubscription.id,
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
          previousSubscriptionId: currentActiveSub?.orderId || null,
          previousPaymentRecordId: currentActiveSub?.id || null,
          upgradedFrom: currentActiveSub?.subscriptionPlan || null,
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
    console.error("[upgrade-subscription] Error:", error)
    return Response.json(
      {
        success: false,
        error: "Failed to upgrade subscription",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    )
  }
}
