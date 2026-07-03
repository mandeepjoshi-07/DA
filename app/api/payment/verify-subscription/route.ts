import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requireAuth } from "@/lib/auth"
import razorpay from "@/lib/razorpay"
import crypto from "crypto"
import { YEARLY_TOTAL_MONTHS } from "@/lib/constants/plan-constants"

async function cancelPreviousSubscription(paymentDetails: string | null) {
  if (!paymentDetails) return
  let details: any
  try { details = JSON.parse(paymentDetails) } catch { return }

  const prevSubId: string | undefined = details.previousSubscriptionId
  const prevRecordId: string | undefined = details.previousPaymentRecordId
  if (!prevSubId) return

  try {
    await (razorpay as any).subscriptions.cancel(prevSubId, { cancel_at_cycle_end: 0 })
  } catch (err: any) {
    const msg: string = err?.error?.description || err?.message || ""
    if (!msg.toLowerCase().includes("cancelled") && !msg.toLowerCase().includes("not found")) {
      console.error("[verify-subscription] Failed to cancel previous Razorpay subscription:", err)
    }
  }

  if (prevRecordId) {
    await prisma.subscriptionPayment.update({
      where: { id: prevRecordId },
      data: { status: "cancelled" },
    }).catch(() => {})
  }
  console.log(`[verify-subscription] Cancelled previous subscription ${prevSubId}`)
}

export async function POST(request: NextRequest) {
  let razorpay_payment_id = ""
  try {
    const user: any = await requireAuth(request)
    if (!user || user instanceof Response) {
      return Response.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    if (!user.companyId) {
      return Response.json({ success: false, error: "User company not found" }, { status: 404 })
    }

    const body = await request.json()
    let razorpay_subscription_id: string, razorpay_signature: string
    ;({ razorpay_payment_id, razorpay_subscription_id, razorpay_signature } = body)

    if (!razorpay_payment_id || !razorpay_subscription_id || !razorpay_signature) {
      return Response.json(
        { success: false, error: "Missing verification details" },
        { status: 400 }
      )
    }

    // Razorpay subscription signature: HMAC(payment_id|subscription_id)
    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET!)
      .update(`${razorpay_payment_id}|${razorpay_subscription_id}`)
      .digest("hex")

    if (expectedSignature !== razorpay_signature) {
      return Response.json({ success: false, error: "Invalid payment signature" }, { status: 400 })
    }

    // The subscription ID is stored as orderId in our DB.
    // Filter by companyId to prevent one tenant from verifying another's payment.
    const payment = await prisma.subscriptionPayment.findFirst({
      where: { orderId: razorpay_subscription_id, companyId: user.companyId },
    })

    if (!payment) {
      return Response.json({ success: false, error: "Payment record not found" }, { status: 404 })
    }

    if (payment.status === "completed") {
      return Response.json({ success: true, payment, message: "Already verified" })
    }

    const startDate = new Date()
    const endDate = new Date(startDate)
    if (payment.billingCycle === "Yearly") {
      endDate.setMonth(endDate.getMonth() + YEARLY_TOTAL_MONTHS) // 12 months validity
    } else {
      endDate.setMonth(endDate.getMonth() + 1)
    }


    const planRecord = await prisma.plan.findFirst({
      where: {
        OR: [
          { displayName: payment.subscriptionPlan },
          { name: payment.subscriptionPlan?.toLowerCase() },
        ],
      },
      select: { id: true },
    }).catch(() => null)

    const [updatedPayment] = await prisma.$transaction([
      prisma.subscriptionPayment.update({
        where: { id: payment.id },
        data: {
          status: "completed",
          paymentId: razorpay_payment_id,
          startDate,
          endDate,
          paymentMethod: "razorpay_subscription",
          paymentDetails: JSON.stringify({
            ...JSON.parse(payment.paymentDetails || "{}"),
            razorpay_payment_id,
            razorpay_subscription_id,
            verifiedAt: new Date().toISOString(),
          }),
        },
      }),
      prisma.company.update({
        where: { id: user.companyId },
        data: {
          subscriptionPlan: payment.subscriptionPlan,
          billingCycle: payment.billingCycle,
          status: "Active",
          nextBillingDate: null, // clear super-admin override so actual payment endDate takes effect
          ...(planRecord ? { planId: planRecord.id } : {}),
        },
      }),
    ])

    // Cancel the previous Razorpay subscription now that the new one is confirmed.
    // Run after transaction so the user is never briefly left without a plan.
    await cancelPreviousSubscription(payment.paymentDetails)

    return Response.json({
      success: true,
      payment: updatedPayment,
      message: "Subscription verified successfully",
    })
  } catch (error) {
    console.error("Error verifying subscription:", error)
    return Response.json(
      {
        success: false,
        error: `Failed to verify subscription. Please contact support with your payment ID: ${razorpay_payment_id || "unknown"}`,
      },
      { status: 500 }
    )
  }
}
