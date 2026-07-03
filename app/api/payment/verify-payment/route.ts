import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requireAuth } from "@/lib/auth"
import crypto from "crypto"
import razorpay from "@/lib/razorpay"
import { YEARLY_TOTAL_MONTHS } from "@/lib/constants/plan-constants"

export async function POST(request: NextRequest) {
  try {
    // Get authenticated user
    const user: any = await requireAuth(request)
    if (!user || user instanceof Response) {
      return Response.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Check if user has company
    if (!user.companyId) {
      return Response.json({ success: false, error: "User company not found" }, { status: 404 })
    }

    // Parse request body
    const body = await request.json()
    const { razorpay_payment_id, razorpay_order_id, razorpay_signature } = body

    if (!razorpay_payment_id || !razorpay_order_id || !razorpay_signature) {
      return Response.json(
        { success: false, error: "Missing payment verification details" },
        { status: 400 }
      )
    }

    // Find the payment record
    const payment = await prisma.subscriptionPayment.findFirst({
      where: { orderId: razorpay_order_id },
    });
    
    if (!payment) {
      return Response.json(
        { success: false, error: "Payment record not found" },
        { status: 404 }
      );
    }

    // Verify payment signature
    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET!)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (expectedSignature !== razorpay_signature) {
      return Response.json(
        { success: false, error: "Invalid payment signature" },
        { status: 400 }
      );
    }

    // Calculate subscription end date
    const startDate = new Date()
    const endDate = new Date(startDate)
    if (payment.billingCycle === "Monthly") {
      endDate.setMonth(endDate.getMonth() + 1)
    } else {
      endDate.setMonth(endDate.getMonth() + YEARLY_TOTAL_MONTHS) // 12 months validity
    }


    // Resolve planId from plan name so company.planId stays in sync
    const planRecord = await prisma.plan.findFirst({
      where: {
        OR: [
          { displayName: payment.subscriptionPlan },
          { name: payment.subscriptionPlan?.toLowerCase() },
        ],
      },
      select: { id: true },
    }).catch(() => null)

    // Parse payment details to get coupon information
    let couponId = null;
    let paymentDetails: any = {};
    let planName = null;
    let billingCycleInfo = null;
    try {
      paymentDetails = JSON.parse(payment.paymentDetails || "{}");
      couponId = paymentDetails.couponId;
      planName = paymentDetails.planName;
      billingCycleInfo = paymentDetails.billingCycle;
    } catch (error) {
      console.error("Error parsing payment details:", error);
    }

    // Capture payment and create Razorpay invoice for successful payment
    let invoiceId = null;
    let invoice:any = null;
    try {
      // Create or get customer in Razorpay
      let customer: any = null
      try {
        customer = await razorpay.customers.create({
          name: `${user.firstName} ${user.lastName}`,
          email: user.email,
          contact: user.phone || '',
        })
      } catch (error: any) {
        // Customer might already exist, try to fetch by email
        if (error.statusCode === 400 && error.error?.description?.includes('already exists')) {
          const customers = await razorpay.customers.all({ count: 100 })
          customer = customers.items.find((c: any) => c.email === user.email)
        } else {
          throw error
        }
      }
      
      if (!customer) {
        throw new Error("Failed to create or retrieve customer")
      }
      
      // Note: Payment is already auto-captured by Razorpay, no need to capture manually
      
      // Get coupon details if applied
      let couponDetails = null
      if (couponId) {
        couponDetails = await prisma.coupon.findUnique({
          where: { id: couponId },
        })
      }
      
      // Create invoice with payment and coupon details
      const amountInPaise = Number(payment.amount) * 100
      const invoiceOptions: any = {
        type: 'invoice',
        customer_id: customer.id,
        description: `${planName || 'Subscription'} Plan - ${billingCycleInfo || 'Monthly'} Subscription`,
        currency: payment.currency,
        line_items: [
          {
            name: `${planName || 'Subscription'} - ${billingCycleInfo || 'Monthly'}`,
            description: couponDetails ? `Subscription with ${couponDetails.code} coupon` : 'Subscription',
            amount: amountInPaise,
            quantity: 1,
            unit_amount: amountInPaise,
          }
        ],
        email_notify: false,
        invoice_number: `INV-${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}-${String(new Date().getHours()).padStart(2, '0')}-${String(new Date().getMinutes()).padStart(2, '0')}-${String(new Date().getSeconds()).padStart(2, '0')}`,
        receipt: `PAY-${razorpay_payment_id}`,
        notes: {
          orderId: razorpay_order_id,
          paymentId: razorpay_payment_id,
          plan: planName,
          billingCycle: billingCycleInfo,
          couponCode: couponDetails?.code || '',
          couponId: couponId || '',
          companyId: user.companyId,
          userId: user.id,
         
        }

      }
      
      invoice = await razorpay.invoices.create(invoiceOptions) as any;
      invoiceId = invoice?.id;
    } catch (error) {
      console.error("Error creating Razorpay invoice:", error);
      // Continue with payment verification even if invoice creation fails
    }
    console.log("Invoice ID:", invoiceId);
    // Update payment status and company subscription
    let updatedPayment;
    
    try {
      const operations: any[] = [
        prisma.subscriptionPayment.update({
          where: { id: payment.id },
          data: {
            status: "completed",
            paymentId: razorpay_payment_id,
            startDate,
            endDate,
            paymentMethod: "razorpay",
            paymentDetails: JSON.stringify({
              ...paymentDetails,
              invoiceId: invoiceId,
              invoice: invoice ? JSON.parse(JSON.stringify(invoice)) : null,
              invoiceUrl: invoice?.short_url,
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
      ];

      // Add coupon usage record if coupon was used
      if (couponId) {
        // Re-verify coupon limits atomically before recording usage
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

        if (!coupon) {
          throw new Error("Coupon not found during redemption");
        }

        if (!coupon.isActive) {
          throw new Error("Coupon is no longer active");
        }

        // Check max global uses
        if (coupon.maxUses && coupon._count.usages >= coupon.maxUses) {
          throw new Error("Coupon has reached its maximum usage limit");
        }

        // Check max uses per user
        if (coupon.maxUsesPerUser && coupon.usages.length >= coupon.maxUsesPerUser) {
          throw new Error("You have already used this coupon the maximum number of times");
        }

        const originalAmount = parseFloat(paymentDetails.originalAmount || payment.amount.toString());
        const discountAmount = originalAmount - Number(payment.amount);
        
        operations.push(
          prisma.couponUsage.create({
            data: {
              couponId,
              userId: user.id,
              companyId: user.companyId,
              orderId: razorpay_order_id,
              discount: discountAmount,
            },
          }),
          // CRITICAL: Increment usedCount atomically
          prisma.coupon.update({
            where: { id: couponId },
            data: {
              usedCount: {
                increment: 1
              }
            }
          })
        );
      }

      [updatedPayment] = await prisma.$transaction(operations, {
        isolationLevel: 'Serializable'
      });
    } catch (error) {
      console.error("Error updating payment and company:", error);
      return Response.json(
        { success: false, error: "Failed to update subscription after payment. Please contact support with your payment ID: " + razorpay_payment_id },
        { status: 500 }
      );
    }

    return Response.json({
      success: true,
      payment: updatedPayment,
      message: "Payment verified successfully",
    })
  } catch (error) {
    console.error("Error verifying payment:", error)
    return Response.json(
      { success: false, error: "Failed to verify payment" },
      { status: 500 }
    )
  }
}