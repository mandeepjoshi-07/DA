import { NextRequest, NextResponse } from "next/server"
import { SubscriptionService } from "@/lib/subscription"
import { getAuthenticatedUser } from "@/lib/auth"
import { clearAuthCookies, createAuthErrorResponse } from "@/lib/cookie-utils"
import { 
  validateServerToken, 
  createServerErrorResponse,
  apiTokenValidationMiddleware,
  validateTokenForRoute
} from "@/lib/server-token-validation"

export interface PlanCheckResult {
  allowed: boolean
  error?: string
  status?: number
  clearCookies?: boolean
}

/**
 * Check if user's plan allows creating new records
 * This checks both plan expiration and feature limits
 */
export async function checkPlanLimits(
  request: NextRequest,
  feature?: string
): Promise<PlanCheckResult> {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return {
        allowed: false,
        error: "Unauthorized",
        status: 401,
        clearCookies: true
      }
    }

    // Check if user has a company
    if (!user.companyId) {
      return {
        allowed: false,
        error: "User is not associated with a company",
        status: 403
      }
    }

    // Check subscription status first
    const subscriptionStatus = await SubscriptionService.checkSubscriptionStatus(user.companyId)
    
    // If plan is expired (not active), block all creation actions
    if (!subscriptionStatus.isActive) {
      const message = subscriptionStatus.gracePeriodDays > 0
        ? `Your plan expired ${Math.abs(subscriptionStatus.daysRemaining)} days ago.`
        : "Your plan is expired. Please renew to continue adding new items."
      
      return {
        allowed: false,
        error: message,
        status: 403
      }
    }

    // If feature is specified, check feature access
    if (feature) {
      const hasFeatureAccess = await SubscriptionService.hasFeatureAccess(user.companyId, feature)
      if (!hasFeatureAccess) {
        return {
          allowed: false,
          error: `Your current plan does not include access to ${feature}. Please upgrade to continue.`,
          status: 403
        }
      }
    }

    // Check usage limits for specific features
    const limits = await SubscriptionService.getUsageLimits(user.companyId)
    
    // Check project limits
    if (feature === "projects" && limits.maxProjects !== null) {
      const projectCount = await (await import("@/lib/db")).prisma.project.count({
        where: { companyId: user.companyId }
      })
      
      if (projectCount >= limits.maxProjects) {
        return {
          allowed: false,
          error: `You have reached your plan's project limit (${limits.maxProjects}). Please upgrade to add more projects.`,
          status: 403
        }
      }
    }

    // Check user limits
    if (feature === "users" && limits.maxUsers !== null) {
      const userCount = await (await import("@/lib/db")).prisma.user.count({
        where: { companyId: user.companyId, isActive: true }
      })
      
      if (userCount >= limits.maxUsers) {
        return {
          allowed: false,
          error: `You have reached your plan's user limit (${limits.maxUsers}). Please upgrade to add more users.`,
          status: 403
        }
      }
    }

    return { allowed: true }
  } catch (error) {
    console.error("Error checking plan limits:", error)
    return {
      allowed: false,
      error: "Unable to verify plan status. Please try again.",
      status: 500
    }
  }
}

/**
 * Middleware wrapper for API routes that create new records
 */
export function withPlanCheck(feature?: string) {
  return async function(
    request: NextRequest,
    handler: (request: NextRequest) => Promise<NextResponse>
  ): Promise<NextResponse> {
    // Only check for POST requests (creation)
    if (request.method === "POST") {
      const planCheck = await checkPlanLimits(request, feature)
      
      if (!planCheck.allowed) {
        // Create response with error and clear cookies if unauthorized
        if (planCheck.clearCookies) {
          return createAuthErrorResponse(
            planCheck.status || 403,
            planCheck.error || "Access denied",
            { planExpired: planCheck.status === 403 }
          )
        } else {
          return NextResponse.json(
            { 
              success: false, 
              error: planCheck.error,
              planExpired: planCheck.status === 403
            }, 
            { status: planCheck.status || 403 }
          )
        }
      }
    }

    return handler(request)
  }
}

/**
 * Simple function to check and return error response if plan doesn't allow action
 */
export async function requireActivePlan(request: NextRequest, feature?: string): Promise<NextResponse | null> {
  const planCheck = await checkPlanLimits(request, feature)
  
  if (!planCheck.allowed) {
    // Create response with error and clear cookies if unauthorized
    if (planCheck.clearCookies) {
      return createAuthErrorResponse(
        planCheck.status || 403,
        planCheck.error || "Access denied",
        { planExpired: true }
      )
    } else {
      return NextResponse.json(
        { 
          success: false, 
          error: planCheck.error,
          planExpired: true
        }, 
        { status: planCheck.status || 403 }
      )
    }
  }
  
  return null // No error, continue
}