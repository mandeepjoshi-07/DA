import { prisma } from "./db"

export interface SubscriptionStatus {
  isActive: boolean
  isExpired: boolean
  plan: string
  billingCycle: string
  startDate: Date | null
  endDate: Date | null
  daysRemaining: number
  gracePeriodDays: number
}

export class SubscriptionService {
  static readonly GRACE_PERIOD_DAYS = 7 // Grace period after subscription expires

  /**
   * Check if a company's subscription is active and valid
   */
  static async checkSubscriptionStatus(companyId: string): Promise<SubscriptionStatus> {
    try {
      // Get company with current subscription info
      const company = await prisma.company.findUnique({
        where: { id: companyId },
        select: {
          subscriptionPlan: true,
          billingCycle: true,
          status: true
        }
      })

      if (!company) {
        throw new Error("Company not found")
      }

      // If company is on starter plan, it's always active
      if (company.subscriptionPlan === "Starter") {
        return {
          isActive: true,
          isExpired: false,
          plan: "Starter",
          billingCycle: "Monthly",
          startDate: null,
          endDate: null,
          daysRemaining: -1, // Unlimited
          gracePeriodDays: 0
        }
      }

      // Get the latest successful payment for this company
      const latestPayment = await prisma.subscriptionPayment.findFirst({
        where: {
          companyId: companyId,
          status: "completed"
        },
        orderBy: {
          endDate: "desc"
        }
      })

      const now = new Date()

      if (!latestPayment || !latestPayment.endDate) {
        // No valid subscription found
        return {
          isActive: false,
          isExpired: true,
          plan: company.subscriptionPlan,
          billingCycle: company.billingCycle,
          startDate: latestPayment?.startDate || null,
          endDate: null,
          daysRemaining: 0,
          gracePeriodDays: this.GRACE_PERIOD_DAYS
        }
      }

      const endDate = new Date(latestPayment.endDate)
      const gracePeriodEnd = new Date(endDate)
      gracePeriodEnd.setDate(gracePeriodEnd.getDate() + this.GRACE_PERIOD_DAYS)

      const isExpired = now > endDate
      const isInGracePeriod = isExpired && now <= gracePeriodEnd
      const isActive = now <= endDate || isInGracePeriod

      const daysRemaining = isExpired
        ? 0
        : Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))

      return {
        isActive,
        isExpired,
        plan: latestPayment.subscriptionPlan,
        billingCycle: latestPayment.billingCycle,
        startDate: latestPayment.startDate,
        endDate: latestPayment.endDate,
        daysRemaining,
        gracePeriodDays: isInGracePeriod
          ? Math.ceil((gracePeriodEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
          : 0
      }
    } catch (error) {
      console.error("Error checking subscription status:", error)

      // Default to inactive on error
      return {
        isActive: false,
        isExpired: true,
        plan: "Unknown",
        billingCycle: "Monthly",
        startDate: null,
        endDate: null,
        daysRemaining: 0,
        gracePeriodDays: 0
      }
    }
  }

  /**
   * Check if a user has access to a specific feature based on their subscription
   */
  static async hasFeatureAccess(companyId: string, feature: string): Promise<boolean> {
    const status = await this.checkSubscriptionStatus(companyId)

    if (!status.isActive) {
      return false
    }

    // Feature access rules based on plan
    const featureAccess: { [plan: string]: string[] } = {
      "Starter": [
        "basic_projects",
        "basic_calculator",
        "basic_inventory",
        "email_support"
      ],
      "Professional": [
        "unlimited_projects",
        "advanced_calculator",
        "duct_planning",
        "full_inventory",
        "invoicing",
        "priority_support",
        "advanced_reporting",
        "multi_user"
      ],
      "Enterprise": [
        "unlimited_projects",
        "advanced_calculator",
        "duct_planning",
        "full_inventory",
        "invoicing",
        "worker_tracking",
        "geofencing",
        "mobile_app",
        "analytics",
        "integrations",
        "dedicated_support",
        "unlimited_users",
        "white_label"
      ]
    }

    const planFeatures = featureAccess[status.plan] || []
    return planFeatures.includes(feature)
  }

  /**
   * Get usage limits for a company based on their subscription plan
   */
  static async getUsageLimits(companyId: string): Promise<{
    maxUsers: number | null
    maxProjects: number | null
    storageLimit: string | null
  }> {
    const status = await this.checkSubscriptionStatus(companyId)

    let plan = null
    try {
      // Get plan limits from database if plan exists
      plan = await prisma.subscriptionPlan.findFirst({
        where: {
          name: status.plan,
          isActive: true
        },
        select: {
          maxUsers: true,
          maxProjects: true,
          storageLimit: true
        }
      })
    } catch (error: any) {
      // If table doesn't exist (P2021), ignore and use defaults
      if (error.code !== 'P2021') {
        console.error("Error fetching subscription plan:", error)
      }
    }

    if (plan) {
      return {
        maxUsers: plan.maxUsers,
        maxProjects: plan.maxProjects,
        storageLimit: plan.storageLimit
      }
    }

    // Fallback to default limits if plan not found in database
    const defaultLimits: { [plan: string]: any } = {
      "Starter": {
        maxUsers: 1,
        maxProjects: 3,
        storageLimit: "1GB"
      },
      "Professional": {
        maxUsers: 10,
        maxProjects: null, // unlimited
        storageLimit: "10GB"
      },
      "Enterprise": {
        maxUsers: null, // unlimited
        maxProjects: null, // unlimited
        storageLimit: null // unlimited
      }
    }

    return defaultLimits[status.plan] || defaultLimits["Starter"]
  }

  /**
   * Update company status based on subscription
   */
  static async updateCompanyStatus(companyId: string): Promise<void> {
    const status = await this.checkSubscriptionStatus(companyId)

    let companyStatus = "Active"
    if (!status.isActive) {
      companyStatus = status.gracePeriodDays > 0 ? "Trial" : "Suspended"
    }

    await prisma.company.update({
      where: { id: companyId },
      data: { status: companyStatus }
    })
  }

  /**
   * Get companies with expiring subscriptions (for notifications)
   */
  static async getExpiringSubscriptions(daysAhead: number = 7): Promise<any[]> {
    const futureDate = new Date()
    futureDate.setDate(futureDate.getDate() + daysAhead)

    const expiringPayments = await prisma.subscriptionPayment.findMany({
      where: {
        status: "completed",
        endDate: {
          gte: new Date(),
          lte: futureDate
        }
      },
      include: {
        company: {
          select: {
            name: true,
            email: true
          }
        }
      },
      orderBy: {
        endDate: "asc"
      }
    })

    return expiringPayments
  }
}
