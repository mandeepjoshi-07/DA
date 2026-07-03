import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requireAuth } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    // Get authenticated user
    const user = await requireAuth(request) as any;
    if (!user) {
      return Response.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Check if user has company
    if (!user.companyId) {
      return Response.json({ success: false, error: "User company not found" }, { status: 404 })
    }

    // Get company subscription details
    const company = await prisma.company.findUnique({
      where: { id: user.companyId },
    })

    if (!company) {
      return Response.json({ success: false, error: "Company not found" }, { status: 404 })
    }

    // Try to get subscription payments if the model exists
    let payments = [] as any;

    try {
      if (prisma.subscriptionPayment) {
        payments = await prisma.subscriptionPayment.findMany({
          where: { companyId: user.companyId },
          orderBy: { createdAt: "desc" },
        });
      }
    } catch (error) {
      console.error("Error fetching subscription payments:", error);

      // Create mock payment data if the model doesn't exist
      if (company.subscriptionPlan !== "Starter") {
        const mockPayment = {
          id: `mock_payment_${Date.now()}`,
          companyId: user.companyId,
          amount: company.subscriptionPlan === "Enterprise" ? "15000" : "7500",
          currency: "INR",
          status: "completed",
          paymentId: `pay_mock_${Date.now()}`,
          orderId: `order_mock_${Date.now()}`,
          subscriptionPlan: company.subscriptionPlan,
          billingCycle: company.billingCycle,
          startDate: new Date(new Date().setMonth(new Date().getMonth() - 1)),
          endDate: new Date(new Date().setMonth(new Date().getMonth() + (company.billingCycle === "Annual" ? 11 : 0))),
          createdAt: new Date(new Date().setMonth(new Date().getMonth() - 1)),
          updatedAt: new Date(new Date().setMonth(new Date().getMonth() - 1)),
          paymentMethod: "razorpay",
        };

        payments = [mockPayment];
      }
    }

    // Calculate next billing date and additional subscription metrics
    let nextBillingDate = null
    const latestPayment = payments.length > 0 ? payments[0] : null

    if (latestPayment && latestPayment.endDate) {
      nextBillingDate = latestPayment.endDate
    }

    // Super-admin override: if nextBillingDate is set on the company, use it for display
    if (company.nextBillingDate) {
      nextBillingDate = company.nextBillingDate
      // Also override the latestPayment endDate in the response so billing page picks it up
      if (latestPayment) {
        latestPayment.endDate = company.nextBillingDate
      }
    }

    // Normalize plan name to handle case inconsistencies
    const normalizedPlan = company.subscriptionPlan.toLowerCase();

    // Get usage statistics (mock data for now)
    const usageStats = {
      projects: {
        used: normalizedPlan === "starter" ? 2 : 12,
        limit: normalizedPlan === "starter" ? 3 : null, // null means unlimited
        percentage: normalizedPlan === "starter" ? 66.7 : null,
      },
      users: {
        used: normalizedPlan === "starter" ? 1 :
          normalizedPlan === "professional" ? 4 : 15,
        limit: normalizedPlan === "starter" ? 1 :
          normalizedPlan === "professional" ? 10 : null,
        percentage: normalizedPlan === "professional" ? 40 : null,
      },
      storage: {
        used: normalizedPlan === "starter" ? 0.5 :
          normalizedPlan === "professional" ? 3.2 : 25,
        limit: normalizedPlan === "starter" ? 1 :
          normalizedPlan === "professional" ? 10 : null,
        percentage: normalizedPlan === "starter" ? 50 :
          normalizedPlan === "professional" ? 32 : null,
        unit: "GB"
      }
    };

    // Calculate subscription duration
    const subscriptionStart = latestPayment?.startDate || company.createdAt;
    const subscriptionEnd = latestPayment?.endDate || null;

    const subscription = {
      plan: company.subscriptionPlan,
      billingCycle: company.billingCycle,
      status: company.status,
      nextBillingDate,
      startDate: subscriptionStart,
      endDate: subscriptionEnd,
      autoRenew: true, // Mock data - in a real app this would come from the database
      payments,
      usage: usageStats,
      features: getFeaturesByPlan(company.subscriptionPlan)
    }

    // Helper function to get features by plan
    function getFeaturesByPlan(plan: string) {
      // Normalize plan name to handle case inconsistencies
      const normalizedPlan = plan.toLowerCase();

      const baseFeatures = {
        projects: normalizedPlan === "starter" ? 3 : "Unlimited",
        users: normalizedPlan === "starter" ? 1 : (normalizedPlan === "professional" ? 10 : "Unlimited"),
        storage: normalizedPlan === "starter" ? "1GB" : (normalizedPlan === "professional" ? "10GB" : "Unlimited"),
        support: normalizedPlan === "starter" ? "Email" : (normalizedPlan === "professional" ? "Priority" : "Dedicated"),
        advancedCalculator: normalizedPlan !== "starter",
        workerTracking: normalizedPlan === "enterprise",
        customIntegrations: normalizedPlan === "enterprise",
        whiteLabel: normalizedPlan === "enterprise",
      };

      return baseFeatures;
    }

    return Response.json({
      success: true,
      subscription,
    })
  } catch (error) {
    console.error("Error fetching subscription:", error)
    return Response.json(
      { success: false, error: "Failed to fetch subscription details" },
      { status: 500 }
    )
  }
}