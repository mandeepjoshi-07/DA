import { type NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { SubscriptionStatus } from "@/lib/constants/plan-constants";

export async function GET(request: NextRequest) {
  try {
    // Get authenticated user
    const user = await requireAuth(request);
    if (!user || user instanceof Response) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    // Check if user has company
    if (!user.companyId) {
      return NextResponse.json(
        { success: false, error: "User company not found" },
        { status: 404 },
      );
    }

    // Get company subscription details
    const company = await prisma.company.findUnique({
      where: { id: user.companyId },
      select: {
        subscriptionPlan: true,
        planId: true,
        billingCycle: true,
        status: true,
        trialStartDate: true,
        trialEndDate: true,
        isFreeTrial: true,
        nextBillingDate: true,
      },
    });

    if (!company) {
      return NextResponse.json(
        { success: false, error: "Company not found" },
        { status: 404 },
      );
    }

    // Get latest subscription payment
    const latestSubscription = await prisma.subscriptionPayment.findFirst({
      where: {
        companyId: user.companyId,
        status: "completed",
      },
      orderBy: {
        endDate: "desc",
      },
    });

    const now = new Date();
    let subscriptionStatus = company.status;
    let isTrialExpired = false;
    let trialEndDate = null;
    let daysUntilExpiry = null;
    let requiresPayment = false;

    const isPaidSubscription =
      latestSubscription?.paymentMethod === "razorpay" ||
      latestSubscription?.paymentMethod === "razorpay_coupon" ||
      (latestSubscription?.paymentId !== null &&
        latestSubscription?.paymentId !== undefined &&
        latestSubscription?.paymentId !== "");

    // Detect free trial for ANY plan — via company flag, payment method, or legacy Basic-plan check
    const isBasicPlanCompany =
      company.subscriptionPlan?.toLowerCase().includes("basic") ||
      (company.planId && (await isBasicPlan(company.planId)));

    const isAnyFreeTrial =
      company.isFreeTrial === true ||
      latestSubscription?.paymentMethod === "free_trial" ||
      isBasicPlanCompany;

    // Compute override — but if it's in the past AND there's a valid future payment, the override
    // is stale (e.g. super-admin set it before tenant renewed). Auto-clear it so payment record wins.
    let nextBillingOverride = company.nextBillingDate ? new Date(company.nextBillingDate) : null
    if (
      nextBillingOverride &&
      nextBillingOverride < now &&
      latestSubscription?.endDate &&
      new Date(latestSubscription.endDate) > now
    ) {
      await prisma.company.update({
        where: { id: user.companyId },
        data: { nextBillingDate: null },
      })
      nextBillingOverride = null
    }

    if (isAnyFreeTrial && !isPaidSubscription) {
      // Free trial — any plan
      if (latestSubscription && (latestSubscription.endDate || nextBillingOverride)) {
        trialEndDate = nextBillingOverride ?? latestSubscription.endDate;
        const endDate = nextBillingOverride ?? new Date(latestSubscription.endDate!);

        if (now > endDate) {
          isTrialExpired = true;
          subscriptionStatus = SubscriptionStatus.TRIAL_EXPIRED;
          requiresPayment = true;
        } else {
          subscriptionStatus = SubscriptionStatus.FREE_TRIAL;
          daysUntilExpiry = Math.ceil(
            (endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
          );
        }
      } else if (company.trialEndDate) {
        trialEndDate = company.trialEndDate;
        const endDate = new Date(company.trialEndDate);

        if (now > endDate) {
          isTrialExpired = true;
          subscriptionStatus = SubscriptionStatus.TRIAL_EXPIRED;
          requiresPayment = true;
        } else {
          subscriptionStatus = SubscriptionStatus.FREE_TRIAL;
          daysUntilExpiry = Math.ceil(
            (endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
          );
        }
      }
    }
    // If isPaidSubscription, keep subscriptionStatus as company.status ("Active") — not a trial (any plan)

    // Update company status if trial expired
    if (isTrialExpired && company.status !== SubscriptionStatus.TRIAL_EXPIRED) {
      await prisma.company.update({
        where: { id: user.companyId },
        data: { status: SubscriptionStatus.TRIAL_EXPIRED },
      });
    }

    // Determine if subscription is active
    const isActive =
      !isTrialExpired &&
      (subscriptionStatus === SubscriptionStatus.ACTIVE ||
        subscriptionStatus === SubscriptionStatus.FREE_TRIAL ||
        company.status === "Active");

    // Super-admin override effective end date for response
    const overrideEndDate = nextBillingOverride
    const effectiveEndDate = overrideEndDate ?? latestSubscription?.endDate ?? trialEndDate

    // Calculate grace period and days remaining — use override date if set
    let gracePeriodDays = 0;
    let daysRemaining = 0;

    const effectiveEndForDays = overrideEndDate ?? (latestSubscription?.endDate ? new Date(latestSubscription.endDate) : null)
    if (effectiveEndForDays) {
      daysRemaining = Math.ceil(
        (effectiveEndForDays.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
      );

      if (daysRemaining < 0) {
        gracePeriodDays = Math.max(0, 7 + daysRemaining);
      }
    }

    // When super admin overrides billingCycle on Company, derive the effective billing cycle
    // and look up the correct price from plan_pricing so the billing card reflects the change.
    const companyBillingCycleRaw = company.billingCycle
    const effectiveBillingCycle = companyBillingCycleRaw || latestSubscription?.billingCycle || "Monthly"
    const companyBillingCycleNorm = (() => {
      const bc = effectiveBillingCycle.toLowerCase()
      return bc.includes("year") || bc === "annual" ? "yearly" : "monthly"
    })()
    const paymentBillingCycleNorm = latestSubscription?.billingCycle
      ? (() => {
          const bc = latestSubscription.billingCycle.toLowerCase()
          return bc.includes("year") || bc === "annual" ? "yearly" : "monthly"
        })()
      : null

    // If admin changed billing cycle, look up the new price from plan_pricing
    let overrideAmount: number | null = null
    if (
      latestSubscription &&
      company.planId &&
      paymentBillingCycleNorm &&
      companyBillingCycleNorm !== paymentBillingCycleNorm
    ) {
      try {
        const pricingRows: any[] = await prisma.$queryRawUnsafe(
          `SELECT currency, price FROM plan_pricing WHERE planId = '${company.planId}'`
        )
        const currency = latestSubscription.currency || "INR"
        const row = pricingRows.find((r: any) => r.currency === currency) ?? pricingRows[0]
        if (row) overrideAmount = Number(row.price)
      } catch {
        // plan_pricing lookup failed — keep original amount
      }
    }

    return NextResponse.json({
      success: true,
      subscription: {
        isActive,
        isExpired: isTrialExpired,
        plan: company.subscriptionPlan,
        planId: company.planId,
        status: subscriptionStatus,
        subscriptionId: latestSubscription?.id,
        billingCycle: effectiveBillingCycle,
        startDate: latestSubscription?.startDate || null,
        endDate: effectiveEndDate,
        daysRemaining,
        gracePeriodDays,
        isTrialExpired,
        trialEndDate,
        daysUntilExpiry,
        requiresPayment,
        latestPayment: latestSubscription
          ? {
              amount: overrideAmount !== null ? overrideAmount : latestSubscription.amount,
              currency: latestSubscription.currency,
              billingCycle: effectiveBillingCycle,
              startDate: latestSubscription.startDate,
              endDate: effectiveEndDate,
            }
          : null,
      },
    });
  } catch (error) {
    console.error("Subscription status check error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 },
    );
  }
}

// Helper function to check if a plan is Basic plan
async function isBasicPlan(planId: string): Promise<boolean> {
  try {
    const plan = await prisma.plan.findUnique({
      where: { id: planId },
      select: { name: true },
    });
    return plan?.name?.toLowerCase().includes("basic") || false;
  } catch {
    return false;
  }
}
