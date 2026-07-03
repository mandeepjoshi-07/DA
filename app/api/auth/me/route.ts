import { type NextRequest } from "next/server"
import { getAuthenticatedUser } from "../../../../lib/auth"
import { getDefaultPermissions } from "../../../../lib/constants/role-permissions"
import { getCompanyRolePermissions } from "../../../../lib/db"

export async function GET(request: NextRequest) {
  try {
    const user:any = await getAuthenticatedUser(request)

    if (!user) {
      return Response.json({ success: false, error: "Authentication required" }, { status: 401 })
    }

    // Normalize company payload
    const company = user.company
      ? {
          id: user.company.id,
          name: user.company.name,
          email: user.company.email,
          phone: user.company.phone,
          address: user.company.address,
          city: user.company.city,
          state: user.company.state,
          zipCode: user.company.zipCode,
          website: user.company.website,
          logoUrl: user.company.logoUrl,
          subscriptionPlan: user.company.subscriptionPlan,
          billingCycle: user.company.billingCycle,
          status: user.company.status,
          onboardingCompleted: user.company.onboardingCompleted,
        }
      : null

    // Derive plan details & features for client-side gating
    const featureMatrix: Record<string, string[]> = {
      starter: ["projects", "calculator", "basic-inventory"],
      professional: [
        "projects",
        "calculator",
        "basic-inventory",
        "layout",
        "recommendations",
        "invoices",
        "reports",
      ],
      enterprise: [
        "projects",
        "calculator",
        "basic-inventory",
        "layout",
        "recommendations",
        "invoices",
        "reports",
        "tracking",
        "geofencing",
      ],
    }

    const planKey = (company?.subscriptionPlan || "Starter").toLowerCase()
    const statusKey = (company?.status || "Active").toLowerCase()

    const plan = company
      ? {
          name: company.subscriptionPlan,
          billingCycle: company.billingCycle,
          status: company.status,
          isActive: statusKey === "active" || statusKey === "trial",
          features: featureMatrix[planKey] || [],
        }
      : null

    // Parse permissions from JSON if it exists
    let permissions: string[] = []
    if (user.permissions) {
      try {
        permissions = Array.isArray(user.permissions) ? user.permissions : JSON.parse(user.permissions as string)
      } catch (e) {
        permissions = []
      }
    }

    // Fallback if empty
    if (permissions.length === 0 && user.companyId) {
      // 1. Try company-specific role defaults
      const companyDefaults = await getCompanyRolePermissions(user.role, user.companyId);
      if (companyDefaults && companyDefaults.length > 0) {
        permissions = companyDefaults;
      } else {
        // 2. Fallback to system defaults
        permissions = getDefaultPermissions(user.role);
      }
    }

    return Response.json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          phone: user.phone,
          role: user.role,
          isActive: user.isActive,
          permissions: permissions,
        },
        company,
        plan,
      },
    })
  } catch (error) {
    console.error("Get user error:", error)
    return Response.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
