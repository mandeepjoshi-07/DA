import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { getCurrencySymbol } from "@/lib/utils/currency-utils"
import { detectCountryFromPhone } from "@/lib/country-utils"
import { getBasicPlanFreeMonths, getBasicPlanFreeTrialDays } from "@/lib/utils/system-settings"

// Helper function to detect country from IP address
async function detectCountryFromIP(request: NextRequest): Promise<string | null> {
  try {
    // Get client IP from various headers
    const forwarded = request.headers.get('x-forwarded-for')
    const realIP = request.headers.get('x-real-ip')
    const clientIP = forwarded?.split(',')[0] || realIP || '127.0.0.1'
    
    // Skip localhost/private IPs
    if (clientIP === '127.0.0.1' || clientIP === '::1' || clientIP.startsWith('192.168.') || clientIP.startsWith('10.')) {
      return null
    }
    
    // Use ipapi.co for IP geolocation
    const response = await fetch(`https://ipapi.co/${clientIP}/json/`)
    if (!response.ok) return null
    
    const data = await response.json()
    return data.country_code || null
  } catch (error) {
    console.warn('Failed to detect country from IP:', error)
    return null
  }
}



export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const phone = searchParams.get('phone')
    const currency = searchParams.get('currency')
    const billingCycle = searchParams.get('billingCycle') || 'monthly'
    
    // Detect currency from phone number, explicit currency, or IP address
    // Only support INR, USD, AED; otherwise default to USD
    const SUPPORTED = new Set(['USD', 'INR', 'AED'])
    let targetCurrency = 'USD' // Default
    
    if (phone) {
      // Priority 1: Use phone number for currency detection
      const countrySettings: any = detectCountryFromPhone(phone)
      if (countrySettings?.currency && SUPPORTED.has(countrySettings.currency)) {
        targetCurrency = countrySettings.currency
      }
    } else if (currency && SUPPORTED.has(currency)) {
      // Priority 2: Use explicit currency parameter
      targetCurrency = currency
    } else {
      // Priority 3: Detect country from IP address
      try {
        const countryCode = await detectCountryFromIP(request)
        if (countryCode) {
          // Map country codes to supported currencies
          const countryToCurrency: Record<string, string> = {
            'IN': 'INR',    // India
            'US': 'USD',    // United States
            'AE': 'AED',    // UAE
            'SA': 'AED',    // Saudi Arabia
            'BH': 'AED',    // Bahrain
            'KW': 'AED',    // Kuwait
            'QA': 'AED',    // Qatar
            'OM': 'AED',    // Oman
          }
          
          const detectedCurrency = countryToCurrency[countryCode]
          if (detectedCurrency && SUPPORTED.has(detectedCurrency)) {
            targetCurrency = detectedCurrency
          }
        }
      } catch (error) {
        console.warn('Failed to detect country from IP, using default USD:', error)
      }
    }

    // Fetch active plans ordered by sortOrder, include pricing relation
    const plans = await prisma.plan.findMany({
      where: { 
        isActive: true,
        billingCycle: billingCycle as 'monthly' | 'yearly'
      },
      orderBy: [
        { sortOrder: "asc" },
        { createdAt: "asc" }
      ],
      include: {
        featurePlans: {
          include: {
            feature: true
          }
        },
        pricing: true // Include pricing for multi-currency support
      }
    })

    // // Always include the Basic plan (Free plan) if it's not already in the results
    // // This ensures Free plan users can see their current plan
    // const hasBasicPlan = plans.some(plan => plan.id === "cmgp2vsad0000lhwwqh9zo57o")
    // if (!hasBasicPlan) {
    //   const basicPlan = await prisma.plan.findUnique({
    //     where: { id: "cmgp2vsad0000lhwwqh9zo57o" },
    //     include: {
    //       featurePlans: {
    //         include: {
    //           feature: true
    //         }
    //       }
    //     }
    //   })
      
    //   if (basicPlan) {
    //     plans.unshift(basicPlan) // Add to beginning of array
    //   }
    // }

   

    // Try to load multi-currency pricing from plan_pricing if table exists
    const planIdList = plans.map((p: any) => `'${p.id}'`).join(',')
    let planPricingMap: Record<string, Record<string, number>> = {}
    try {
      if (planIdList.length > 0) {
        const rows: any[] = await prisma.$queryRawUnsafe(
          `SELECT planId as planId, currency, price FROM plan_pricing WHERE planId IN (${planIdList})`
        )
        for (const row of rows) {
          if (!planPricingMap[row.planId]) planPricingMap[row.planId] = {}
          planPricingMap[row.planId][row.currency] = Number(row.price)
        }
      }
    } catch (_e) {
      // table may not exist yet; silently fall back
      planPricingMap = {}
    }

    // Get Basic Plan free trial duration configured by Super Admin
    const [basicPlanFreeMonths, basicPlanFreeTrialDays] = await Promise.all([
      getBasicPlanFreeMonths(),
      getBasicPlanFreeTrialDays(),
    ])

    // Transform to match frontend expected format
    const transformedPlans = plans.map((plan: any) => {
      const pricingForPlan = planPricingMap[plan.id] || {}
      const hasPricing = Object.keys(pricingForPlan).length > 0
      const pickedPrice = hasPricing
        ? (pricingForPlan[targetCurrency] ?? pricingForPlan['USD'] ?? Object.values(pricingForPlan)[0] ?? 0)
        : 0
      // Fallback to legacy single price if no pricing relation
      const monthlyPrice = hasPricing ? Number(pickedPrice) : (plan.price ? Number(plan.price) : 0)
      const effectiveCurrency = hasPricing ? (pricingForPlan[targetCurrency] ? targetCurrency : (pricingForPlan['USD'] ? 'USD' : (Object.keys(pricingForPlan)[0] || (plan.currency || 'USD')))) : (plan.currency || 'USD')
      
      // Extract features with limits from featurePlans relationship
      const features = plan.featurePlans?.map((fp: any) => ({
        name: fp.feature?.name,
        limit: fp.limit || null
      })).filter((fp: any) => fp.name) || []
      
      // Helper function to check if a plan is free (handles null, undefined, empty string, and numeric values)
      const isFreePlan = (price: any) => {
        if (price === null || price === undefined || price === "") return true
        const numericPrice = parseFloat(price) || 0
        return numericPrice < 0.1
      }

      // For yearly plans, the price is already the yearly price
      // For monthly plans, we can calculate a yearly equivalent if needed
      const yearlyPrice = isFreePlan(monthlyPrice)
        ? 0
        : (plan.billingCycle === 'yearly'
            ? monthlyPrice
            : Math.round(monthlyPrice * 12))
      
      const isBasicPlan = plan.name?.toLowerCase() === 'basic' || plan.displayName?.toLowerCase() === 'basic'

      // Resolve free trial for all plans: use per-plan fields when configured,
      // fall back to global system settings only for Basic plan (backward compat)
      let effectiveFreeTrialDays = 0
      let effectiveFreeTrialMonths = 0
      const perPlanDays = plan.freeTrialDays
      const perPlanMonths = plan.freeMonthsPeriod ?? 0
      const isExplicitlyConfigured = plan.enableFreeTrial === true || perPlanMonths > 0 ||
        (perPlanDays !== null && perPlanDays !== 30 && perPlanDays !== null)

      if (isExplicitlyConfigured) {
        effectiveFreeTrialDays = perPlanDays ?? 0
        effectiveFreeTrialMonths = perPlanMonths
      } else if (isBasicPlan) {
        // Fall back to global system settings only for Basic plan
        effectiveFreeTrialDays = basicPlanFreeTrialDays
        effectiveFreeTrialMonths = basicPlanFreeMonths
      }

      return {
        name: plan.displayName,
        price: isFreePlan(monthlyPrice) ? "Free" : `${getCurrencySymbol(effectiveCurrency)} ${monthlyPrice}/${plan.billingCycle}`,
        yearlyPrice: yearlyPrice,
        monthlyPrice: monthlyPrice,
        originalMonthlyPrice: monthlyPrice,
        originalYearlyPrice: yearlyPrice,
        originalCurrency: effectiveCurrency,
        currency: effectiveCurrency,
        description: plan.description || '',
        features: features,
        limitations: [],
        buttonText: monthlyPrice === 0 ? "Get Started" : "Let's Get You In",
        popular: false,
        planId: plan.id,
        maxUsers: null,
        maxProjects: null,
        storageLimit: null,
        marketingDiscountPercent: plan.marketingDiscountPercent,
        showMarketingDiscount: plan.showMarketingDiscount,
        marketingOriginalPriceMultiplier: plan.marketingOriginalPriceMultiplier,
        freeTrialDays: effectiveFreeTrialDays,
        freeTrialMonths: effectiveFreeTrialMonths,
        hasFreeTrial: effectiveFreeTrialDays > 0 || effectiveFreeTrialMonths > 0,
        freeTrialText: effectiveFreeTrialDays > 0
          ? `${effectiveFreeTrialDays} Day${effectiveFreeTrialDays !== 1 ? 's' : ''} Free Trial`
          : effectiveFreeTrialMonths > 0
            ? `${effectiveFreeTrialMonths} Month${effectiveFreeTrialMonths !== 1 ? 's' : ''} Free Trial`
            : null,
      }
    })

    // Check if yearly plans exist
    const yearlyPlansCount = await prisma.plan.count({
      where: { 
        isActive: true,
        billingCycle: 'yearly'
      }
    })

    return Response.json({
      success: true,
      plans: transformedPlans,
      hasYearlyPlans: yearlyPlansCount > 0,
      basicPlanFreeMonths: basicPlanFreeMonths, // Include global Basic Plan free trial info
    })
  } catch (error) {
    console.error("Error fetching plans:", error)
    return Response.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
