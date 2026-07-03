import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import razorpay from "@/lib/razorpay"
import crypto from "crypto"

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
      console.error("[webhook] Failed to cancel previous Razorpay subscription:", err)
    }
  }

  if (prevRecordId) {
    await prisma.subscriptionPayment.update({
      where: { id: prevRecordId },
      data: { status: "cancelled" },
    }).catch(() => {})
  }
  console.log(`[webhook] Cancelled previous subscription ${prevSubId}`)
}

function verifyWebhookSignature(body: string, signature: string, secret: string): boolean {
  const expected = crypto.createHmac("sha256", secret).update(body).digest("hex")
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
  } catch {
    return false
  }
}

export async function POST(request: NextRequest) {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET
  if (!webhookSecret) {
    console.error("RAZORPAY_WEBHOOK_SECRET not configured")
    return Response.json({ error: "Webhook not configured" }, { status: 500 })
  }

  const signature = request.headers.get("x-razorpay-signature")
  if (!signature) {
    return Response.json({ error: "Missing signature" }, { status: 400 })
  }

  const rawBody = await request.text()

  if (!verifyWebhookSignature(rawBody, signature, webhookSecret)) {
    return Response.json({ error: "Invalid signature" }, { status: 400 })
  }

  let event: any
  try {
    event = JSON.parse(rawBody)
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const eventType: string = event.event

  try {
    if (eventType === "payment.captured") {
      await handlePaymentCaptured(event.payload.payment.entity)
    } else if (eventType === "payment.failed") {
      await handlePaymentFailed(event.payload.payment.entity)
    } else if (eventType === "order.paid") {
      await handleOrderPaid(event.payload)
    } else if (eventType === "subscription.authenticated") {
      await handleSubscriptionAuthenticated(event.payload)
    } else if (eventType === "subscription.charged") {
      await handleSubscriptionCharged(event.payload)
    } else if (eventType === "subscription.completed") {
      await handleSubscriptionCompleted(event.payload)
    } else if (eventType === "subscription.cancelled") {
      await handleSubscriptionCancelled(event.payload)
    } else if (eventType === "subscription.halted") {
      await handleSubscriptionHalted(event.payload)
    } else if (eventType === "subscription.paused") {
      await handleSubscriptionPaused(event.payload)
    } else if (eventType === "subscription.resumed") {
      await handleSubscriptionResumed(event.payload)
    } else {
      console.log(`[Razorpay Webhook] Unhandled event type: ${eventType}`)
    }
  } catch (error) {
    console.error(`Error handling Razorpay webhook event ${eventType}:`, error)
    // Return 200 so Razorpay doesn't retry; log the failure for investigation
    return Response.json({ received: true, error: "Handler failed, logged for investigation" })
  }

  return Response.json({ received: true })
}

// ─── Payment Events ────────────────────────────────────────────────────────────

async function handlePaymentCaptured(payment: any) {
  const orderId: string | undefined = payment.order_id
  if (!orderId) return

  const existing = await prisma.subscriptionPayment.findFirst({
    where: { orderId },
  })
  if (!existing || existing.status === "completed") return

  const { startDate, endDate } = billingDates(existing.billingCycle)

  const planRecord = await resolvePlanRecord(existing.subscriptionPlan)

  await prisma.$transaction([
    prisma.subscriptionPayment.update({
      where: { id: existing.id },
      data: {
        status: "completed",
        paymentId: payment.id,
        startDate,
        endDate,
        paymentMethod: payment.method || "razorpay",
        paymentDetails: JSON.stringify({
          ...parseDetails(existing.paymentDetails),
          capturedViaWebhook: true,
          razorpayPayment: payment,
        }),
      },
    }),
    prisma.company.update({
      where: { id: existing.companyId },
      data: {
        subscriptionPlan: existing.subscriptionPlan,
        billingCycle: existing.billingCycle,
        status: "Active",
        ...(planRecord ? { planId: planRecord.id } : {}),
      },
    }),
  ])

  console.log(`[Razorpay Webhook] payment.captured: activated subscription for company ${existing.companyId}`)
}

async function handlePaymentFailed(payment: any) {
  // For subscription payments, order_id is the subscription ID stored in our DB as orderId.
  // For one-time orders, order_id is the Razorpay order ID.
  const orderId: string | undefined = payment.order_id || payment.subscription_id
  if (!orderId) return

  const existing = await prisma.subscriptionPayment.findFirst({
    where: { orderId, status: "initiated" },
  })
  if (!existing) return

  await prisma.subscriptionPayment.update({
    where: { id: existing.id },
    data: {
      status: "failed",
      paymentDetails: JSON.stringify({
        ...parseDetails(existing.paymentDetails),
        failedViaWebhook: true,
        failureReason: payment.error_description || payment.error_code,
        razorpayPayment: payment,
      }),
    },
  })

  console.log(`[Razorpay Webhook] payment.failed: order ${orderId} for company ${existing.companyId}`)
}

// Fired when a Razorpay Order is fully paid (one-time orders, coupon-discount flow).
// Acts as a safety net alongside payment.captured — idempotency guard prevents double-processing.
async function handleOrderPaid(payload: any) {
  const order = payload.order?.entity
  const payment = payload.payment?.entity
  if (!order || !payment) return

  const orderId: string = order.id

  const existing = await prisma.subscriptionPayment.findFirst({
    where: { orderId },
  })
  if (!existing || existing.status === "completed") return

  const { startDate, endDate } = billingDates(existing.billingCycle)
  const planRecord = await resolvePlanRecord(existing.subscriptionPlan)

  await prisma.$transaction([
    prisma.subscriptionPayment.update({
      where: { id: existing.id },
      data: {
        status: "completed",
        paymentId: payment.id,
        startDate,
        endDate,
        paymentMethod: payment.method || "razorpay",
        paymentDetails: JSON.stringify({
          ...parseDetails(existing.paymentDetails),
          capturedViaOrderPaidWebhook: true,
          razorpayPayment: payment,
        }),
      },
    }),
    prisma.company.update({
      where: { id: existing.companyId },
      data: {
        subscriptionPlan: existing.subscriptionPlan,
        billingCycle: existing.billingCycle,
        status: "Active",
        ...(planRecord ? { planId: planRecord.id } : {}),
      },
    }),
  ])

  console.log(`[Razorpay Webhook] order.paid: activated subscription for company ${existing.companyId}`)
}

// ─── Subscription Events ───────────────────────────────────────────────────────

// Fired when e-mandate / UPI autopay is successfully registered.
// The first charge hasn't happened yet — just note the mandate is ready.
async function handleSubscriptionAuthenticated(payload: any) {
  const subscription = payload.subscription?.entity
  if (!subscription) return

  const companyId: string | undefined = subscription.notes?.companyId
  if (!companyId) {
    console.warn("[Razorpay Webhook] subscription.authenticated: missing companyId in notes")
    return
  }

  const existing = await prisma.subscriptionPayment.findFirst({
    where: { orderId: subscription.id, companyId },
  })

  if (existing && existing.status === "initiated") {
    await prisma.subscriptionPayment.update({
      where: { id: existing.id },
      data: {
        paymentDetails: JSON.stringify({
          ...parseDetails(existing.paymentDetails),
          authenticatedAt: new Date().toISOString(),
          mandateRegistered: true,
        }),
      },
    })
  }

  console.log(`[Razorpay Webhook] subscription.authenticated: mandate registered for company ${companyId}`)
}

async function handleSubscriptionCharged(payload: any) {
  const subscription = payload.subscription?.entity
  const payment = payload.payment?.entity
  if (!subscription || !payment) return

  const companyId: string | undefined = subscription.notes?.companyId
  if (!companyId) {
    console.warn("[Razorpay Webhook] subscription.charged: missing companyId in notes")
    return
  }

  const paymentAmount: number | undefined = payment.amount
  const paymentCurrency: string | undefined = payment.currency
  if (paymentAmount == null || !paymentCurrency) {
    console.warn("[Razorpay Webhook] subscription.charged: missing payment.amount or payment.currency")
    return
  }

  const existing = await prisma.subscriptionPayment.findFirst({
    where: { orderId: subscription.id },
    orderBy: { createdAt: "desc" },
  })

  const company = await prisma.company.findUnique({
    where: { id: companyId },
    select: { subscriptionPlan: true, billingCycle: true, planId: true },
  })
  if (!company) return

  const subscriptionPlan = existing?.subscriptionPlan || company.subscriptionPlan
  const billingCycle = existing?.billingCycle || company.billingCycle || "Monthly"
  const { startDate, endDate } = billingDates(billingCycle)
  const planRecord = await resolvePlanRecord(subscriptionPlan)

  // Idempotency: skip if this payment was already recorded
  const alreadyRecorded = await prisma.subscriptionPayment.findFirst({
    where: { paymentId: payment.id },
    select: { id: true },
  })
  if (alreadyRecorded) {
    console.log(`[Razorpay Webhook] subscription.charged: paymentId ${payment.id} already recorded, skipping`)
    return
  }

  // First charge (paid_count === 1): update the "initiated" record in place.
  // Covers the "browser closed" case — webhook activates the subscription.
  if (subscription.paid_count === 1 && existing && existing.status === "initiated") {
    await prisma.$transaction([
      prisma.subscriptionPayment.update({
        where: { id: existing.id },
        data: {
          status: "completed",
          paymentId: payment.id,
          startDate,
          endDate,
          paymentMethod: payment.method || "razorpay_subscription",
          paymentDetails: JSON.stringify({
            ...parseDetails(existing.paymentDetails),
            activatedViaWebhook: true,
            razorpayPaymentId: payment.id,
          }),
        },
      }),
      prisma.company.update({
        where: { id: companyId },
        data: {
          status: "Active",
          subscriptionPlan,
          billingCycle,
          ...(planRecord ? { planId: planRecord.id } : {}),
        },
      }),
    ])
    await cancelPreviousSubscription(existing.paymentDetails)
    console.log(`[Razorpay Webhook] subscription.charged: first charge activated for company ${companyId}`)
    return
  }

  // Renewal charges: create a new SubscriptionPayment record.
  const renewalOrderId = `${subscription.id}_renew_${payment.id}`

  await prisma.$transaction([
    prisma.subscriptionPayment.create({
      data: {
        companyId,
        amount: paymentAmount / 100,
        currency: paymentCurrency,
        status: "completed",
        paymentId: payment.id,
        orderId: renewalOrderId,
        subscriptionPlan,
        billingCycle,
        startDate,
        endDate,
        paymentMethod: payment.method || "razorpay_subscription",
        paymentDetails: JSON.stringify({
          autoRenewal: true,
          razorpaySubscriptionId: subscription.id,
          razorpayPaymentId: payment.id,
        }),
      },
    }),
    prisma.company.update({
      where: { id: companyId },
      data: {
        status: "Active",
        subscriptionPlan,
        billingCycle,
        ...(planRecord ? { planId: planRecord.id } : {}),
      },
    }),
  ])

  console.log(`[Razorpay Webhook] subscription.charged: renewed ${billingCycle} for company ${companyId} until ${endDate.toISOString()}`)
}

// Fired when all billing cycles (total_count) are exhausted — subscription is fully done.
async function handleSubscriptionCompleted(payload: any) {
  const subscription = payload.subscription?.entity
  if (!subscription) return

  const companyId: string | undefined = subscription.notes?.companyId
  if (!companyId) {
    console.warn("[Razorpay Webhook] subscription.completed: missing companyId in notes")
    return
  }

  // The last charge was already handled by subscription.charged.
  // Mark company Expired so they must renew.
  await prisma.company.update({
    where: { id: companyId },
    data: { status: "Expired" },
  })

  console.log(`[Razorpay Webhook] subscription.completed: all cycles exhausted for company ${companyId}, marked Expired`)
}

async function handleSubscriptionCancelled(payload: any) {
  const subscription = payload.subscription?.entity
  if (!subscription) return

  const companyId: string | undefined = subscription.notes?.companyId
  if (!companyId) return

  // Only mark Cancelled if the company is not already on a newer active subscription.
  // (This event can fire for the OLD subscription during an upgrade flow.)
  const latestCompleted = await prisma.subscriptionPayment.findFirst({
    where: { companyId, status: "completed" },
    orderBy: { createdAt: "desc" },
  })

  const isOldSub = latestCompleted?.orderId !== subscription.id &&
    !latestCompleted?.orderId?.startsWith(`${subscription.id}_renew_`)

  if (isOldSub) {
    console.log(`[Razorpay Webhook] subscription.cancelled: sub ${subscription.id} is a previous/upgraded sub for company ${companyId}, skipping status change`)
    return
  }

  await prisma.company.update({
    where: { id: companyId },
    data: { status: "Cancelled" },
  })

  console.log(`[Razorpay Webhook] subscription.cancelled: company ${companyId} cancelled`)
}

// Fired when Razorpay exhausts all payment retries — move to grace period (Suspended).
async function handleSubscriptionHalted(payload: any) {
  const subscription = payload.subscription?.entity
  if (!subscription) return

  const companyId: string | undefined = subscription.notes?.companyId
  if (!companyId) return

  await prisma.company.update({
    where: { id: companyId },
    data: { status: "Suspended" },
  })

  console.log(`[Razorpay Webhook] subscription.halted: company ${companyId} suspended due to repeated payment failure`)
}

// Fired when a subscription is paused (via Razorpay dashboard or API).
async function handleSubscriptionPaused(payload: any) {
  const subscription = payload.subscription?.entity
  if (!subscription) return

  const companyId: string | undefined = subscription.notes?.companyId
  if (!companyId) return

  await prisma.company.update({
    where: { id: companyId },
    data: { status: "Suspended" },
  })

  console.log(`[Razorpay Webhook] subscription.paused: company ${companyId} subscription paused`)
}

// Fired when a paused subscription is resumed.
async function handleSubscriptionResumed(payload: any) {
  const subscription = payload.subscription?.entity
  if (!subscription) return

  const companyId: string | undefined = subscription.notes?.companyId
  if (!companyId) return

  await prisma.company.update({
    where: { id: companyId },
    data: { status: "Active" },
  })

  console.log(`[Razorpay Webhook] subscription.resumed: company ${companyId} reactivated`)
}

// ─── Shared helpers ────────────────────────────────────────────────────────────

function billingDates(billingCycle: string | null): { startDate: Date; endDate: Date } {
  const startDate = new Date()
  const endDate = new Date(startDate)
  if ((billingCycle || "").toLowerCase().includes("year")) {
    endDate.setMonth(endDate.getMonth() + 14) // 12 months paid + 2 months free
  } else {
    endDate.setMonth(endDate.getMonth() + 1)
  }
  return { startDate, endDate }
}

function parseDetails(raw: string | null): Record<string, any> {
  try { return JSON.parse(raw || "{}") } catch { return {} }
}

async function resolvePlanRecord(subscriptionPlan: string | null) {
  if (!subscriptionPlan) return null
  return prisma.plan.findFirst({
    where: {
      OR: [
        { displayName: subscriptionPlan },
        { name: subscriptionPlan.toLowerCase() },
      ],
    },
    select: { id: true },
  }).catch(() => null)
}
