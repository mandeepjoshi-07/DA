import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { FeatureModule } from "@/lib/enums/feature-module"
import { detectCountryFromPhone } from "@/lib/country-utils"

export async function GET(request: NextRequest) {
  try {
    // Get authenticated user using the same auth method as other endpoints
    const user = await getAuthenticatedUser(request)
    
    if (!user?.companyId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      )
    }

    // Get user with company info
    const userWithCompany = await prisma.user.findUnique({
      where: { id: user.id },
      include: {
        company: true
      }
    })

    if (!userWithCompany?.company) {
      return NextResponse.json(
        { success: false, error: "Company not found" },
        { status: 404 }
      )
    }

    // Get the most recent active subscription payment for this company
    const currentSubscription = await prisma.subscriptionPayment.findFirst({
      where: {
        companyId: userWithCompany.company.id,
        status: "completed" // Only get completed payments
      },
      orderBy: {
        createdAt: "desc" // Get the most recent one
      }
    })

    if (!currentSubscription) {
      // If no subscription payment found, create a default subscription based on user creation date
      const userCreatedAt = userWithCompany.createdAt
      const startDate = new Date(userCreatedAt)
      
      // Set default billing cycle to monthly
      const defaultBillingCycle = "monthly"
      
      // Determine currency based on user's phone number using the same logic as plans API
      const getUserCurrency = (): string => {
        const phoneNumber = userWithCompany.phone || userWithCompany.company?.phone
        if (!phoneNumber) return "USD" // Default if no phone number
        
        const countrySettings = detectCountryFromPhone(phoneNumber)
        const SUPPORTED = new Set(['USD', 'INR', 'AED'])
        
        if (SUPPORTED.has(countrySettings.currency)) {
          return countrySettings.currency
        }
        
        return "USD" // Default fallback
      }
      
      const userCurrency = getUserCurrency()
      
      // Calculate end date based on monthly billing cycle
      let endDate = new Date(startDate)
      endDate.setMonth(endDate.getMonth() + 1)

      // Super-admin override: if nextBillingDate is set on the company, use it
      if (userWithCompany.company.nextBillingDate) {
        endDate = new Date(userWithCompany.company.nextBillingDate)
      }

      // Check if subscription is still active
      const now = new Date()
      const isActive = now <= endDate

      // nextBilling = actual end date (in the past if expired)
      const nextBilling = endDate
      
      // Get feature limits for default plan
      let featureLimits = {}
      
      if (userWithCompany.company.planId) {
        try {
          const plan = await prisma.plan.findUnique({
            where: { id: userWithCompany.company.planId },
            include: {
              featurePlans: {
                include: {
                  feature: true
                }
              }
            }
          })

          if (plan) {
            // Count current usage for Projects, Users, Enquiries, Items, Suppliers, and Invoices
            const [projectsCount, usersCount, enquiriesCount, itemsCount, suppliersCount, invoicesCount] = await Promise.all([
              prisma.project.count({
                where: { companyId: userWithCompany.company.id }
              }),
              prisma.user.count({
                where: { companyId: userWithCompany.company.id }
              }),
              prisma.enquiry.count({
                where: { companyId: userWithCompany.company.id }
              }),
              prisma.inventoryItem.count({
                where: { companyId: userWithCompany.company.id }
              }),
              prisma.supplier.count({
                where: { companyId: userWithCompany.company.id }
              }),
              prisma.invoice.count({
                where: { companyId: userWithCompany.company.id }
              })
            ])

            // Process feature limits
            const limits: { [key: string]: { limit: number | null, current: number } } = {}
            
          plan.featurePlans.forEach((fp:any) => {
            const module = fp.feature.module as FeatureModule
            if (module === FeatureModule.PROJECTS || module === FeatureModule.ENQUIRIES || module === FeatureModule.FINANCIAL) {
              const limit = fp.limit ? parseInt(fp.limit) : null
              let current = 0
              
            
              
              limits[module?.toString()] = {
                limit,
                current
              }
            }
          })

            featureLimits = limits
          }
        } catch (error) {
          console.error("Error fetching feature limits:", error)
          // Continue without feature limits if there's an error
        }
      }

      // Get plan details for default subscription
      let planDetails = null
      if (userWithCompany.company.planId) {
        try {
          const plan = await prisma.plan.findUnique({
            where: { id: userWithCompany.company.planId },
            include: {
              featurePlans: {
                include: {
                  feature: true
                }
              }
            }
          })

          if (plan) {
            planDetails = {
              id: plan.id,
              name: plan.displayName,
              description: plan.description,
              monthlyPrice: 0, // Free plan
              yearlyPrice: 0, // Free plan
              currency: userCurrency,
              features: plan.featurePlans?.map((fp: any) => ({
                name: fp.feature?.name,
                limit: fp.limit || null,
                module: fp.feature?.module
              })).filter((fp: any) => fp.name) || [],
              isPopular: false,
              maxUsers: null,
              maxProjects: null,
              storageLimit: null,
              supportLevel: 'email'
            }
          }
        } catch (error) {
          console.error("Error fetching plan details for default subscription:", error)
        }
      }

      return NextResponse.json({
        success: true,
        subscription: {
          planName: userWithCompany.company.subscriptionPlan || "Free",
          planId: userWithCompany.company.planId, // Include planId
          billingCycle: defaultBillingCycle,
          status: isActive ? "active" : "expired",
          amount: 0, // Default amount for free/default plan
          currency: userCurrency, // Currency based on phone number
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
          paymentId: null,
          paymentMethod: null,
          nextBilling: nextBilling.toISOString(),
          source: "user_created_default",
          featureLimits: featureLimits as Record<string, { limit: number | null, current: number }>,
          planDetails // Include detailed plan information
        }
      })
    }

    // Calculate subscription period based on billing cycle and start date
    const startDate = new Date(currentSubscription.startDate)
    let endDate = null

    if (currentSubscription.endDate) {
      endDate = new Date(currentSubscription.endDate)
    } else {
      // Calculate end date based on billing cycle
      endDate = new Date(startDate)
      if (currentSubscription.billingCycle.toLowerCase() === 'monthly') {
        endDate.setMonth(endDate.getMonth() + 1)
      } else if (currentSubscription.billingCycle.toLowerCase() === 'annual' || currentSubscription.billingCycle.toLowerCase() === 'yearly') {
        endDate.setFullYear(endDate.getFullYear() + 1)
      }
    }

    // Super-admin override: if nextBillingDate is set on the company, use it
    if (userWithCompany.company.nextBillingDate) {
      endDate = new Date(userWithCompany.company.nextBillingDate)
    }
    // Check if subscription is still active
    const now = new Date()
    const isActive = endDate ? now <= endDate : true

    // Get plan details with proper pricing based on user's phone number
    let planDetails = null
    let currentAmount = parseFloat(currentSubscription.amount.toString())
    let currentCurrency = currentSubscription.currency
    // Super-admin may override subscriptionPlan/billingCycle on the Company record.
    // Always prefer Company fields so edits via Edit Tenant are immediately reflected.
    const companyBillingCycleRaw = userWithCompany.company.billingCycle
    const companyBillingCycleNorm = companyBillingCycleRaw
      ? (() => {
          const bc = companyBillingCycleRaw.toLowerCase()
          return bc.includes("year") || bc === "annual" ? "yearly" : "monthly"
        })()
      : null
    let planBillingCycle = companyBillingCycleNorm || currentSubscription.billingCycle

    if (userWithCompany.company.planId) {
      try {
        // Get the plan details
        const plan = await prisma.plan.findUnique({
          where: { id: userWithCompany.company.planId },
          include: {
            featurePlans: {
              include: {
                feature: true
              }
            }
          }
        })


        if (plan) {
          // Get currency based on user's phone number
          const phoneNumber = userWithCompany.phone || userWithCompany.company?.phone
          let targetCurrency = 'USD'
          
          if (phoneNumber) {
            const countrySettings = detectCountryFromPhone(phoneNumber)
            const SUPPORTED = new Set(['USD', 'INR', 'AED'])
            
            if (SUPPORTED.has(countrySettings.currency)) {
              targetCurrency = countrySettings.currency
            }
          }

          // Try to get pricing from plan_pricing table
          let planPricingMap: Record<string, number> = {}
          try {
            const pricingRows: any[] = await prisma.$queryRawUnsafe(
              `SELECT currency, price FROM plan_pricing WHERE planId = '${plan.id}'`
            )
            for (const row of pricingRows) {
              planPricingMap[row.currency] = Number(row.price)
            }
          } catch (error) {
            console.warn('Plan pricing table not available, using legacy pricing')
          }

          // Get the correct price for the user's currency
          if (Object.keys(planPricingMap).length > 0) {
            const price = planPricingMap[targetCurrency] ?? planPricingMap['USD'] ?? Object.values(planPricingMap)[0] ?? 0
            currentAmount = Number(price)
            currentCurrency = targetCurrency
          } else {
            // Fallback to legacy pricing - plan doesn't have price/currency fields in current schema
            currentAmount = 0 // Default to 0 for free plans
            currentCurrency = targetCurrency
          }

          // Do NOT override planBillingCycle with plan.billingCycle — the user's actual billing cycle
          // comes from their SubscriptionPayment record, not from the Plan definition.
          // planBillingCycle already holds currentSubscription.billingCycle (the source of truth).

          // company.planId may point to a monthly plan even when the user is on a yearly subscription.
          // The DB has separate Plan records per billing cycle (monthly vs yearly).
          // So we look up the opposite variant by displayName to get the correct price for each cycle.
          const planPricesYearly = plan.billingCycle === 'yearly'
          let monthlyPrice = planPricesYearly ? currentAmount / 12 : currentAmount
          let yearlyPriceCalc = planPricesYearly ? currentAmount : Math.round(currentAmount * 12)

          try {
            if (!planPricesYearly) {
              // company has monthly plan — find yearly variant by same display name for correct yearly price
              const yearlyVariant = await prisma.plan.findFirst({
                where: { displayName: plan.displayName, billingCycle: 'yearly', isActive: true }
              })
              if (yearlyVariant) {
                const yearlyRows: any[] = await prisma.$queryRawUnsafe(
                  `SELECT currency, price FROM plan_pricing WHERE planId = '${yearlyVariant.id}'`
                )
                const yearlyMap: Record<string, number> = {}
                for (const row of yearlyRows) yearlyMap[row.currency] = Number(row.price)
                const yp = yearlyMap[targetCurrency] ?? yearlyMap['USD'] ?? 0
                if (yp > 0) yearlyPriceCalc = yp
              }
            } else {
              // company has yearly plan — find monthly variant by same display name for correct monthly price
              const monthlyVariant = await prisma.plan.findFirst({
                where: { displayName: plan.displayName, billingCycle: 'monthly', isActive: true }
              })
              if (monthlyVariant) {
                const monthlyRows: any[] = await prisma.$queryRawUnsafe(
                  `SELECT currency, price FROM plan_pricing WHERE planId = '${monthlyVariant.id}'`
                )
                const monthlyMap: Record<string, number> = {}
                for (const row of monthlyRows) monthlyMap[row.currency] = Number(row.price)
                const mp = monthlyMap[targetCurrency] ?? monthlyMap['USD'] ?? 0
                if (mp > 0) monthlyPrice = mp
              }
            }
          } catch {
            // variant lookup failed — fall back to computed values above
          }
          planDetails = {
            id: plan.id,
            name: plan.displayName,
            description: plan.description,
            monthlyPrice,
            yearlyPrice: yearlyPriceCalc,
            currency: currentCurrency,
            features: plan.featurePlans?.map((fp: any) => ({
              name: fp.feature?.name,
              limit: fp.limit || null
            })).filter((fp: any) => fp.name) || [],
            isPopular: false,
            maxUsers: null,
            maxProjects: null,
            storageLimit: null,
            supportLevel: 'email'
          }
        }
      } catch (error) {
        console.error("Error fetching plan details:", error)
      }
    }

    // Get feature limits for the current plan
    let featureLimits = {}
    
    if (userWithCompany.company.planId) {
      try {
        const plan = await prisma.plan.findUnique({
          where: { id: userWithCompany.company.planId },
          include: {
            featurePlans: {
              include: {
                feature: true
              }
            }
          }
        })

        if (plan) {
          // Count current usage for Projects, Users, Enquiries, Items, Suppliers, and Invoices
          const [projectsCount, usersCount, enquiriesCount, itemsCount, suppliersCount, invoicesCount] = await Promise.all([
            prisma.project.count({
              where: { companyId: userWithCompany.company.id }
            }),
            prisma.user.count({
              where: { companyId: userWithCompany.company.id }
            }),
            prisma.enquiry.count({
              where: { companyId: userWithCompany.company.id }
            }),
            prisma.inventoryItem.count({
              where: { companyId: userWithCompany.company.id }
            }),
            prisma.supplier.count({
              where: { companyId: userWithCompany.company.id }
            }),
            prisma.invoice.count({
              where: { companyId: userWithCompany.company.id }
            })
          ])

          // Process feature limits
          const limits: { [key: string]: { limit: number | null, current: number } } = {}
          
          plan.featurePlans.forEach((fp:any) => {
            const module = fp.feature.module as FeatureModule
            if (module === FeatureModule.PROJECTS ||  module === FeatureModule.ENQUIRIES || module === FeatureModule.FINANCIAL || module === FeatureModule.MANAGEMENT) {
              const limit = fp.limit ? parseInt(fp.limit) : null
              let current = 0
              
              if (module === FeatureModule.PROJECTS) {
                current = projectsCount
              } else if ( module === FeatureModule.MANAGEMENT) {
                current = usersCount
              } else if (module === FeatureModule.ENQUIRIES) {
                current = enquiriesCount
              }  else if (module === FeatureModule.FINANCIAL) {
                current = invoicesCount
              }
              
              limits[module] = {
                limit,
                current
              }
            }
          })

          featureLimits = limits
        }
      } catch (error) {
        console.error("Error fetching feature limits:", error)
        // Continue without feature limits if there's an error
      }
    }

    return NextResponse.json({
      success: true,
      subscription: {
        planName: userWithCompany.company.subscriptionPlan || currentSubscription.subscriptionPlan,
        planId: userWithCompany.company.planId, // Include planId from company
        billingCycle: planBillingCycle,
        status: isActive ? "active" : "expired",
        amount: currentAmount, // Use the calculated amount based on user's currency
        currency: currentCurrency, // Use the calculated currency based on user's phone
        startDate: currentSubscription.startDate.toISOString(),
        endDate: endDate?.toISOString() || null,
        paymentId: currentSubscription.paymentId,
        paymentMethod: currentSubscription.paymentMethod,
        nextBilling: endDate?.toISOString() || null,
        source: "subscription_payment",
        featureLimits,
        planDetails // Include detailed plan information
      }
    })

  } catch (error) {
    console.error("Error fetching current subscription:", error)
    return NextResponse.json(
      { 
        success: false, 
        error: "Failed to fetch subscription details",
        details: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    )
  }
}
