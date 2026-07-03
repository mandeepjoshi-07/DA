import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requireAuth } from "@/lib/auth"
import razorpay, { PLAN_PRICES } from "@/lib/razorpay"

export async function POST(request: NextRequest) {
  try {
    // Get authenticated user
    const user = await requireAuth(request)
    if (!user || user instanceof Response) {
      return Response.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Check if user has company
    if (!user.companyId) {
      return Response.json({ success: false, error: "User company not found" }, { status: 404 })
    }

    // Parse request body
    const body = await request.json()
    const { plan, billingCycle, amount, currency, couponId } = body

    if (!plan || !billingCycle || amount === undefined || !currency) {
      return Response.json(
        { success: false, error: "Missing required fields" },
        { status: 400 }
      )
    }

    // Validate coupon again at order creation to prevent race conditions
    if (couponId) {
      const coupon = await prisma.coupon.findUnique({
        where: { id: couponId },
        include: {
          usages: {
            where: { userId: user.id }
          },
          _count: {
            select: { usages: true }
          }
        }
      });

      if (!coupon || !coupon.isActive) {
        return Response.json(
          { success: false, error: "Coupon is no longer valid" },
          { status: 400 }
        );
      }

      // Check limits again
      if (coupon.maxUses && coupon._count.usages >= coupon.maxUses) {
        return Response.json(
          { success: false, error: "Coupon usage limit has been reached" },
          { status: 400 }
        );
      }

      if (coupon.maxUsesPerUser && coupon.usages.length >= coupon.maxUsesPerUser) {
        return Response.json(
          { success: false, error: "You have reached the usage limit for this coupon" },
          { status: 400 }
        );
      }
    }

    // Resolve plan from DB to standardize names
    let planRecord: any = null
    try {
      planRecord = await prisma.plan.findFirst({
        where: {
          OR: [
            { id: plan },
            { displayName: plan },
          ],
        },
        select: { id: true, displayName: true, billingCycle: true },
      })
    } catch (e) {
      // ignore lookup errors; we'll fall back to provided values
    }

    const resolvedPlanName = planRecord?.displayName
      || (plan === "free" ? "Free" : plan === "professional" ? "Professional" : plan === "enterprise" ? "Enterprise" : String(plan))

    // Always derive billing cycle from the user's explicit choice, not from the Plan record.
    // Plan.billingCycle is a plan-level attribute and must not override what the user selected.
    const cycleNorm = (billingCycle || "").toLowerCase()
    const resolvedBillingCycleHuman = (cycleNorm === "yearly" || cycleNorm === "annual") ? "Yearly" : "Monthly"

    // Handle zero amount - skip Razorpay order creation
    if (amount === 0) {
      const orderId = `free_${Date.now()}`
      
      // Get coupon details if coupon was applied
      let coupon = null
      if (couponId) {
        coupon = await prisma.coupon.findUnique({
          where: { id: couponId },
        })
      }
      
      // Note: Razorpay doesn't support zero-amount invoices (minimum INR 1.00 required)
      // Skip invoice creation for zero-amount transactions
      let invoiceId = null
      console.log("Skipping Razorpay invoice creation for zero-amount transaction with coupon")
      
      // Calculate subscription dates
      const startDate = new Date()
      const endDate = new Date(startDate)
      const cycleNorm = (billingCycle || "").toLowerCase()
      if (cycleNorm === "yearly" || cycleNorm === "annual") {
        endDate.setMonth(endDate.getMonth() + 14) // 12 months paid + 2 months free
      } else {
        endDate.setMonth(endDate.getMonth() + 1)
      }
      
      // Create a subscription payment record for zero amount
      let payment;
      
      try {
        // Record coupon usage if coupon exists
        let couponUsageId = null
        if (coupon && couponId) {
          const usage = await prisma.couponUsage.create({
            data: {
              couponId: couponId,
              userId: user.id,
              companyId: user.companyId!,
              orderId: orderId,
              discount: 0, // For zero amount, discount equals original amount
            }
          })
          couponUsageId = usage.id
          
          // Increment coupon usedCount atomically
          await prisma.coupon.update({
            where: { id: couponId },
            data: { usedCount: { increment: 1 } }
          })
        }
        
        payment = await prisma.subscriptionPayment.create({
          data: {
            companyId: user.companyId,
            amount: amount,
            currency,
            status: "completed", // Mark as completed for zero amount
            orderId: orderId,
            subscriptionPlan: resolvedPlanName,
            billingCycle: resolvedBillingCycleHuman,
            startDate,
            endDate,
            paymentMethod: "razorpay_coupon",
            paymentDetails: JSON.stringify({
              orderId: orderId,
              amount: amount,
              currency,
              status: "completed",
              method: "coupon_discount",
              couponId: couponId || null,
              couponCode: coupon?.code || null,
              invoiceId: invoiceId, // null for zero-amount transactions
              couponUsageId: couponUsageId,
              note: "Zero-amount transaction: No Razorpay invoice created (minimum INR 1.00 required)",
              plan: resolvedPlanName,
              billingCycle: resolvedBillingCycleHuman,
            }),
          },
        });
      } catch (error) {
        console.error("Error creating payment record for zero amount:", error);
        return Response.json(
          { success: false, error: "Failed to create payment record" },
          { status: 500 }
        );
      }

      return Response.json({
        success: true,
        orderId: orderId,
        paymentId: payment.id,
        isZeroAmount: true,
        invoiceId: invoiceId,
      })
    }

    // GST at 18% for INR only (matches create-subscription and upgrade-subscription)
    const GST_RATE = 0.18
    const baseAmount = amount
    const gstAmount = currency.toUpperCase() === "INR" ? Math.round(baseAmount * GST_RATE * 100) / 100 : 0
    const totalAmount = Math.round((baseAmount + gstAmount) * 100) / 100

    // Create Razorpay order for non-zero amounts
    const orderOptions = {
      amount: Math.round(totalAmount * 100), // Razorpay expects amount in paise, GST-inclusive
      currency,
      receipt: `order_${Date.now()}`,
      notes: {
        plan: plan,
        planName: resolvedPlanName,
        billingCycle: resolvedBillingCycleHuman,
        companyId: user.companyId,
        userId: user.id,
      },
    }

    const order = await razorpay.orders.create(orderOptions)

    // Create a subscription payment record
    let payment;

    try {
      payment = await prisma.subscriptionPayment.create({
        data: {
          companyId: user.companyId,
          amount: totalAmount,
          currency,
          status: "initiated",
          orderId: order.id,
          subscriptionPlan: resolvedPlanName,
          billingCycle: resolvedBillingCycleHuman,
          paymentDetails: JSON.stringify({
            ...order,
            couponId: couponId || null,
            baseAmount,
            gstAmount,
            totalAmount,
            originalAmount: amount,
            plan: plan,
            planName: resolvedPlanName,
            billingCycle: resolvedBillingCycleHuman,
            subscriptionPlan: resolvedPlanName,
            currency: currency,
            orderId: order.id,
          }),
        },
      });
    } catch (error) {
      console.error("Error creating payment record:", error);
      return Response.json(
        { success: false, error: "Failed to create payment record" },
        { status: 500 }
      );
    }

    return Response.json({
      success: true,
      orderId: order.id,
      paymentId: payment.id,
      baseAmount,
      gstAmount,
      totalAmount,
    })
  } catch (error) {
    console.error("Error creating payment order:", error)
    return Response.json(
      { 
        success: false, 
        error: "Failed to create payment order", 
        details: error instanceof Error ? error.message : String(error)
      },
      { status: 500 }
    )
  }
}