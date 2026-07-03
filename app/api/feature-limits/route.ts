import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { FeatureModule } from "@/lib/enums/feature-module"

export async function GET(request: NextRequest) {
  try {
    // Get authenticated user
    const user = await getAuthenticatedUser(request)

    if (!user?.companyId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      )
    }

    // Get query parameters for specific modules
    const { searchParams } = new URL(request.url)
    const modulesParam = searchParams.get('modules')

    // Parse modules from query string (comma-separated)
    const requestedModules = modulesParam
      ? modulesParam.split(',').map(m => m.trim()) as FeatureModule[]
      : Object.values(FeatureModule) // If no modules specified, return all

    // Validate modules
    const validModules = requestedModules.filter(module =>
      Object.values(FeatureModule).includes(module)
    )

    if (validModules.length === 0) {
      return NextResponse.json(
        { success: false, error: "No valid modules specified" },
        { status: 400 }
      )
    }

    // Get user with company info
    const userWithCompany = await prisma.user.findUnique({
      where: { id: user.id },
      include: {
        company: {
          include: {
            plan: {
              include: {
                featurePlans: {
                  include: {
                    feature: true
                  }
                }
              }
            }
          }
        }
      }
    })


    if (!userWithCompany?.company?.plan) {

      return NextResponse.json(
        { success: false, error: "Company or plan not found" },
        { status: 404 }
      )
    }

    const company = userWithCompany.company
    const plan = company.plan

    // Build dynamic count queries only for requested modules
    const countPromises: Promise<number>[] = []
    const countKeys: string[] = []

    // Only add count queries for modules that are actually requested
    if (validModules.includes(FeatureModule.PROJECTS)) {
      countPromises.push(
        prisma.project.count({ where: { companyId: company.id } })
      )
      countKeys.push(FeatureModule.PROJECTS)
    }

    if (validModules.includes(FeatureModule.MANAGEMENT)) {
      countPromises.push(
        prisma.user.count({ where: { companyId: company.id, id: { not: user.id } } })
      )
      countKeys.push(FeatureModule.MANAGEMENT)
    }

    if (validModules.includes(FeatureModule.ENQUIRIES)) {
      countPromises.push(
        prisma.enquiry.count({ where: { companyId: company.id } })
      )
      countKeys.push(FeatureModule.ENQUIRIES)
    }

    if (validModules.includes(FeatureModule.INVENTORY)) {
      countPromises.push(
        prisma.inventoryItem.count({ where: { companyId: company.id } })
      )
      countKeys.push(FeatureModule.INVENTORY)
    }

    if (validModules.includes(FeatureModule.SUPPLIERS)) {
      countPromises.push(
        prisma.supplier.count({ where: { companyId: company.id } })
      )
      countKeys.push(FeatureModule.SUPPLIERS)
    }

    if (validModules.includes(FeatureModule.PURCHASE_ORDERS)) {
      countPromises.push(
        prisma.purchaseOrder.count({ where: { companyId: company.id } })
      )
      countKeys.push(FeatureModule.PURCHASE_ORDERS)
    }

    if (validModules.includes(FeatureModule.RECEIVING)) {
      // company id in purchase order
      countPromises.push(
        prisma.receiving.count({ where: { purchaseOrder: { companyId: company.id } } })
      )
      countKeys.push(FeatureModule.RECEIVING)
    }

    if (validModules.includes(FeatureModule.FINANCIAL)) {
      countPromises.push(
        prisma.invoice.count({ where: { companyId: company.id } })
      )
      countKeys.push(FeatureModule.FINANCIAL)
    }

    // Execute only the necessary count queries
    const counts = await Promise.all(countPromises)

    // Create a map of counts for easy access
    const countMap: Record<string, number> = {}
    countKeys.forEach((key, index) => {
      countMap[key.toString()] = counts[index]
    })

    // Process feature limits only for requested modules
    const limits: { [key: string]: { limit: number | null, current: number } } = {}



    if (plan?.featurePlans) {
      plan.featurePlans.forEach((fp: any) => {
        const module = fp.feature.module as FeatureModule

        // Only process if this module was requested and module is not empty
        if (module && module.trim() !== '' && validModules.includes(module)) {
          const limit = fp.limit ? parseInt(fp.limit) : null
          let current = 0

          if (module === FeatureModule.PROJECTS) {
            current = countMap[FeatureModule.PROJECTS] || 0
          } else if (module === FeatureModule.MANAGEMENT) {
            current = countMap[FeatureModule.MANAGEMENT] || 0
          } else if (module === FeatureModule.ENQUIRIES) {
            current = countMap[FeatureModule.ENQUIRIES] || 0
          } else if (module === FeatureModule.INVENTORY) {
            current = countMap[FeatureModule.INVENTORY] || 0
          } else if (module === FeatureModule.SUPPLIERS) {
            current = countMap[FeatureModule.SUPPLIERS] || 0
          } else if (module === FeatureModule.PURCHASE_ORDERS) {
            current = countMap[FeatureModule.PURCHASE_ORDERS] || 0
          } else if (module === FeatureModule.RECEIVING) {
            current = countMap[FeatureModule.RECEIVING] || 0
          } else if (module === FeatureModule.FINANCIAL) {
            current = countMap[FeatureModule.FINANCIAL] || 0
          }


          limits[module?.toString()] = {
            limit,
            current
          }
        }
      })
    }

    // Ensure all requested modules have entries, even if no feature plan exists
    validModules.forEach(module => {
      if (!limits[module?.toString()]) {
        limits[module?.toString()] = {
          limit: null,
          current: null as any
        }
      }
    })

    return NextResponse.json({
      success: true,
      data: {
        limits,
        requestedModules: validModules,
        companyId: company.id,
        planId: plan?.id || null
      }
    })

  } catch (error) {
    console.error("Error fetching feature limits:", error)
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch feature limits",
        details: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    )
  }
}
