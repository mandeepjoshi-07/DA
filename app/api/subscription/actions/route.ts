import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requireAuth } from "@/lib/auth"

export async function POST(request: NextRequest) {
  try {
    // Get authenticated user
    const user = await requireAuth(request)
    if (!user) {
      return Response.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Check if user has company
    if (!user.companyId) {
      return Response.json({ success: false, error: "User company not found" }, { status: 404 })
    }

    // Parse request body
    const body = await request.json()
    const { action, data } = body

    if (!action) {
      return Response.json(
        { success: false, error: "Action is required" },
        { status: 400 }
      )
    }

    // Get company details
    const company = await prisma.company.findUnique({
      where: { id: user.companyId },
    })

    if (!company) {
      return Response.json({ success: false, error: "Company not found" }, { status: 404 })
    }

    let result;

    // Handle different subscription actions
    switch (action) {
      case 'cancel':
        // In a real implementation, this would cancel the subscription with the payment provider
        // For now, we'll just update the company status
        result = await prisma.company.update({
          where: { id: user.companyId },
          data: {
            status: "Cancelled",
          },
        });
        break;

      case 'change_billing_cycle':
        if (!data?.billingCycle || !['Monthly', 'Annual'].includes(data.billingCycle)) {
          return Response.json(
            { success: false, error: "Invalid billing cycle" },
            { status: 400 }
          );
        }

        // In a real implementation, this would update the subscription with the payment provider
        result = await prisma.company.update({
          where: { id: user.companyId },
          data: {
            billingCycle: data.billingCycle,
          },
        });
        break;

      case 'toggle_auto_renew':
        // In a real implementation, this would update the subscription with the payment provider
        // For now, we'll just return a success message
        result = {
          autoRenew: !data?.autoRenew,
          message: `Auto-renewal has been ${!data?.autoRenew ? 'enabled' : 'disabled'}`
        };
        break;

      case 'change_plan':
        if (!data?.plan || !['Starter', 'Professional', 'Enterprise'].includes(data.plan)) {
          return Response.json(
            { success: false, error: "Invalid plan" },
            { status: 400 }
          );
        }

        // In a real implementation, this would update the subscription with the payment provider
        result = await prisma.company.update({
          where: { id: user.companyId },
          data: {
            subscriptionPlan: data.plan,
          },
        });
        break;

      default:
        return Response.json(
          { success: false, error: "Invalid action" },
          { status: 400 }
        );
    }

    return Response.json({
      success: true,
      data: result,
      message: `Subscription ${action} processed successfully`,
    });
  } catch (error) {
    console.error("Error processing subscription action:", error);
    return Response.json(
      { success: false, error: "Failed to process subscription action" },
      { status: 500 }
    );
  }
}
