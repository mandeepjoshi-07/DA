import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdmin } from "@/lib/auth"

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authResult = await requireSuperAdmin(request)
    if (authResult instanceof NextResponse) return authResult

    const { id } = await params
    const body = await request.json()
    const { enabled, plans, limits } = body

    // Update the feature's enabled status
    const updatedFeature = await prisma.feature.update({
      where: { id },
      data: {
        enabled,
      },
      include: {
        featurePlans: {
          include: {
            plan: true,
          },
        },
      },
    })

    // If feature is disabled, remove all plan relationships
    if (!enabled) {
      await prisma.featurePlan.deleteMany({
        where: { featureId: id },
      })
    } else if (plans) {
      // Update plan relationships
      const planUpdates = []
      
      // Get all plans to find their IDs
      const allPlans = await prisma.plan.findMany({
        select: { id: true, name: true },
      })
      
      const planMap = allPlans.reduce((acc, plan) => {
        acc[plan.name.toLowerCase()] = plan.id
        return acc
      }, {} as Record<string, string>)

      // Handle each plan
      for (const [planName, isEnabled] of Object.entries(plans)) {
        const planId = planMap[planName.toLowerCase()]
        if (!planId) continue

        const limit = limits?.[planName] || null

        if (isEnabled) {
          // Upsert the feature plan relationship
          planUpdates.push(
            prisma.featurePlan.upsert({
              where: {
                featureId_planId: {
                  featureId: id,
                  planId: planId,
                },
              },
              update: {
                limit,
              },
              create: {
                featureId: id,
                planId: planId,
                limit,
              },
            })
          )
        } else {
          // Remove the relationship if disabled
          planUpdates.push(
            prisma.featurePlan.deleteMany({
              where: {
                featureId: id,
                planId: planId,
              },
            })
          )
        }
      }

      // Execute all plan updates
      await Promise.all(planUpdates)
    }

    // Fetch the updated feature with all relationships
    const finalFeature = await prisma.feature.findUnique({
      where: { id },
      include: {
        featurePlans: {
          include: {
            plan: true,
          },
        },
      },
    })

    return NextResponse.json({ success: true, feature: finalFeature })
  } catch (error) {
    console.error("Error updating feature:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
