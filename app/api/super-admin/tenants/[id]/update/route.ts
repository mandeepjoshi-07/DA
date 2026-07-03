import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdmin } from "@/lib/auth"

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const authResult = await requireSuperAdmin(request)
    if (authResult instanceof Response) return authResult

    const body = await request.json()
    const { companyName, ownerName, email, phone, address, plan, billingCycle, status, userLimit, nextBillingDate, freeTrialOption } = body

    // Fetch dynamic user limits from SUPPLIERS feature (used as per-plan user limit controller)
    const suppliersFeature = await prisma.feature.findFirst({
      where: { module: "SUPPLIERS" },
      include: {
        featurePlans: {
          include: { plan: true },
        },
      },
    })

    const getFeatureMax = (planName: string): number | null => {
      if (!suppliersFeature) return null
      const fps = suppliersFeature.featurePlans.filter(
        (fp: any) => (fp.plan?.displayName || fp.plan?.name)?.toLowerCase() === planName.toLowerCase()
      )
      const limits = fps.map((fp: any) => parseInt(fp.limit)).filter((n: number) => !isNaN(n) && n > 0)
      return limits.length > 0 ? Math.max(...limits) : null
    }

    // Validate and resolve userLimit per plan using dynamic limits from Feature Management
    let validatedUserLimit: number | null = null
    if (userLimit !== undefined && userLimit !== null && userLimit !== "") {
      const limit = Number(userLimit)
      if (!isNaN(limit)) {
        const effectivePlan = plan || "Starter"
        if (effectivePlan === "Professional") {
          const maxPro = getFeatureMax("Professional") ?? 10
          if (limit >= 0 && limit <= maxPro) validatedUserLimit = limit
        } else if (effectivePlan === "Enterprise") {
          const maxEnt = getFeatureMax("Enterprise") ?? 50
          if (limit >= 10 && limit <= maxEnt) validatedUserLimit = limit
        }
      }
    }

    // Auto-resolve status: if nextBillingDate is set to a future date, reactivate the tenant
    let resolvedStatus = status
    if (nextBillingDate) {
      const newDate = new Date(nextBillingDate)
      if (newDate > new Date()) {
        resolvedStatus = "Active"
      }
    }

    // Resolve planId from name + billingCycle so pricing lookups stay correct
    let resolvedPlanId: string | undefined = undefined
    if (plan && billingCycle) {
      const bc = billingCycle.toLowerCase()
      const normalizedCycle = bc.includes("year") || bc === "annual" ? "yearly" : "monthly"
      const matchingPlan = await prisma.plan.findFirst({
        where: { name: plan, billingCycle: normalizedCycle, isActive: true },
        select: { id: true },
      })
      if (matchingPlan) resolvedPlanId = matchingPlan.id
    }

    // Compute free trial dates if admin is granting a trial
    // freeTrialOption format: "30d" (days) or "2m" (months)
    let trialFields: Record<string, any> = {}
    if (freeTrialOption && freeTrialOption !== "none") {
      const now = new Date()
      let trialDays = 0
      const opt = String(freeTrialOption)
      if (opt.endsWith("m")) trialDays = parseInt(opt) * 30
      else if (opt.endsWith("d")) trialDays = parseInt(opt)

      if (trialDays > 0) {
        // Extend from current subscription end date if still active, otherwise from today
        const [existingCompany, latestPayment] = await Promise.all([
          prisma.company.findUnique({ where: { id }, select: { nextBillingDate: true } }),
          prisma.subscriptionPayment.findFirst({
            where: { companyId: id, status: "completed" },
            orderBy: { endDate: "desc" },
            select: { endDate: true },
          }),
        ])
        const currentEnd = existingCompany?.nextBillingDate || latestPayment?.endDate
        const baseDate = currentEnd && new Date(currentEnd) > now ? new Date(currentEnd) : now
        const trialEnd = new Date(baseDate.getTime() + trialDays * 24 * 60 * 60 * 1000)

        trialFields = {
          isFreeTrial: true,
          trialStartDate: now,
          trialEndDate: trialEnd,
          nextBillingDate: trialEnd, // ensures paid users see the extension via overrideEndDate
        }
        console.error("[UpdateTenant] trialFields computed:", { trialDays, baseDate, trialEnd })
      }
    }
    console.error("[UpdateTenant] final trialFields:", trialFields)

    // Update company record
    const updatedCompany = await prisma.company.update({
      where: { id },
      data: {
        name: companyName,
        email,
        phone,
        address,
        subscriptionPlan: plan,
        billingCycle,
        status: resolvedStatus,
        userLimit: validatedUserLimit,
        nextBillingDate: nextBillingDate ? new Date(nextBillingDate) : undefined,
        ...(resolvedPlanId ? { planId: resolvedPlanId } : {}),
        ...trialFields,
      },
    })

    // Update owner/admin user's name if ownerName was provided
    if (ownerName && ownerName.trim()) {
      const nameParts = ownerName.trim().split(" ")
      const firstName = nameParts[0] || ""
      const lastName = nameParts.slice(1).join(" ") || ""

      // Try owner role first (super-admin created tenants), fall back to admin (self-registered)
      const ownerUser = await prisma.user.findFirst({
        where: { companyId: id, role: { in: ["owner", "admin"] } },
        orderBy: { createdAt: "asc" }, // oldest user = the original owner
      })

      if (ownerUser) {
        await prisma.user.update({
          where: { id: ownerUser.id },
          data: { firstName, lastName },
        })
      }
    }

    return NextResponse.json({ success: true, company: updatedCompany })
  } catch (error) {
    console.error("Error updating tenant:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
