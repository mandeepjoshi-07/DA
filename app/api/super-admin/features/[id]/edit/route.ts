import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdmin } from "@/lib/auth"

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authResult = await requireSuperAdmin(request)
    if (authResult instanceof NextResponse) return authResult

    const { id } = await params
    const body = await request.json()
    const { name, description, module, plans, limits } = body

    // Validation
    if (!name || !description) {
      return NextResponse.json(
        {
          message: "Missing required fields",
          errors: {
            name: !name ? ["Name is required"] : [],
            description: !description ? ["Description is required"] : [],
          },
        },
        { status: 400 },
      )
    }

    // Check if at least one plan is selected (handle dynamic plans)
    const selectedPlans = Object.entries(plans || {}).filter(([_, enabled]) => enabled)
    
    // Allow disabling all plans when feature is being disabled
    // This is handled by the frontend when toggling the main feature switch
    if (selectedPlans.length === 0) {
      // Check if this is a feature disable operation by looking at the feature's current enabled status
      const currentFeature = await prisma.feature.findUnique({
        where: { id },
        select: { enabled: true }
      })
      
      // If feature is currently enabled and we're trying to disable all plans, allow it
      if (currentFeature?.enabled) {
        // This is likely a feature disable operation, allow it
      } else {
        // Otherwise, require at least one plan
        return NextResponse.json(
          {
            message: "At least one plan must be selected",
            errors: {
              plans: ["At least one plan must be selected"],
            },
          },
          { status: 400 },
        )
      }
    }

    // Update the feature
    const updatedFeature = await prisma.feature.update({
      where: { id },
      data: {
        name,
        description,
        module: module || "", // Default to empty string if not provided
        category: "General", // Default category since we removed it from the UI
      },
    })

    // Delete existing feature-plan relationships
    await prisma.featurePlan.deleteMany({
      where: { featureId: id }
    })

    // Only create new feature-plan relationships if there are selected plans
    if (selectedPlans.length > 0) {
      // Get all plans to match by name and billing cycle
      const allPlans = await prisma.plan.findMany({
        select: { id: true, name: true, billingCycle: true }
      })

      // Create a mapping of plan name + billing cycle to ID
      const planKeyToId = allPlans.reduce((acc, plan) => {
        const key = `${plan.name}-${plan.billingCycle}`
        acc[key] = plan.id
        // Also add mapping for just plan name (fallback for old format)
        acc[plan.name] = plan.id
        return acc
      }, {} as Record<string, string>)

      // Debug logging
      console.log("API - Received selectedPlans:", selectedPlans)
      console.log("API - Available plan keys:", Object.keys(planKeyToId))

      // Create new feature-plan relationships
      const featurePlanData = selectedPlans
        .map(([planKey]) => {
          let planId = planKeyToId[planKey]

          // If not found with full key, try to find by plan name only
          if (!planId) {
            const planName = planKey.replace(/-(monthly|yearly)$/, "")
            planId = planKeyToId[planName]
          }

          if (!planId) {
            console.error(`Plan not found for key: ${planKey}`)
            console.error("Available keys:", Object.keys(planKeyToId))
          throw new Error(`Plan not found: ${planKey}`)
          }

          return {
            featureId: id,
            planId,
            limit: limits?.[planKey] || null,
          }
        })
        .filter((item): item is { featureId: string; planId: string; limit: string | null } => item !== null)

      // Remove duplicates from featurePlanData - keep the one with a limit if both exist
      const uniqueFeaturePlanData = featurePlanData.reduce((acc, current) => {
        const key = `${current.featureId}-${current.planId}`
        const existing = acc.get(key)
        
        if (!existing) {
          acc.set(key, current)
        } else if (current.limit !== null && existing.limit === null) {
          // If current has a limit and existing doesn't, replace it
          acc.set(key, current)
        }
        // Otherwise keep the existing one
        
        return acc
      }, new Map<string, any>())

      const finalFeaturePlanData = Array.from(uniqueFeaturePlanData.values())

      // Clear existing feature-plan relationships for this feature
      await prisma.featurePlan.deleteMany({
        where: { featureId: id }
      })

      // Create new feature-plan relationships
      if (finalFeaturePlanData.length > 0) {
        console.log("API - Creating feature-plan relationships:", finalFeaturePlanData)
        await prisma.featurePlan.createMany({
          data: finalFeaturePlanData
        })
      }
    }

    return NextResponse.json({ success: true, feature: updatedFeature })
  } catch (error) {
    console.error("Error editing feature:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
