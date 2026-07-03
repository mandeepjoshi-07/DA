import type { NextRequest } from "next/server"
import { requireSuperAdmin } from "@/lib/auth"
import { prisma } from "@/lib/db"

function getRangeStart(range: string): { start: Date; unit: "day" | "month" } {
  const now = new Date()
  switch (range) {
    case "7d":
      return { start: new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6), unit: "day" }
    case "30d":
      return { start: new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29), unit: "day" }
    case "3m":
      return { start: new Date(now.getFullYear(), now.getMonth() - 2, 1), unit: "month" }
    case "12m":
    default:
      return { start: new Date(now.getFullYear(), now.getMonth() - 11, 1), unit: "month" }
  }
}

function formatLabel(date: Date, unit: "day" | "month") {
  if (unit === "day") {
    return date.toLocaleDateString(undefined, { month: "short", day: "2-digit" })
  }
  return date.toLocaleDateString(undefined, { month: "short" })
}

export async function GET(request: NextRequest) {
  const authResult = await requireSuperAdmin(request)
  if (authResult instanceof Response) return authResult

  try {
    const { searchParams } = new URL(request.url)
    const range = searchParams.get("range") || "12m"
    const { start, unit } = getRangeStart(range)
    const now = new Date()

    // Core data fetch
    const [
      invoices,
      companiesInRange,
      allCompanies,
      suspendedCompanies,
      users,
      userActivityLogs,
      projects,
      inventoryItems,
    ] = await Promise.all([
      prisma.invoice.findMany({
        where: { issueDate: { gte: start, lte: now } },
        select: { issueDate: true, total: true, companyId: true },
      }) as Promise<Array<{ issueDate: Date; total: any; companyId: string }>>,
      prisma.company.findMany({
        where: { createdAt: { gte: start, lte: now } },
        select: { id: true, createdAt: true },
      }) as Promise<Array<{ id: string; createdAt: Date }>>,
      prisma.company.findMany({ select: { id: true, subscriptionPlan: true } }) as Promise<
        Array<{ id: string; subscriptionPlan: string }>
      >,
      prisma.company.findMany({
        where: { status: "Suspended", updatedAt: { gte: start, lte: now } },
        select: { id: true, updatedAt: true },
      }) as Promise<Array<{ id: string; updatedAt: Date }>>,
      prisma.user.findMany({ select: { id: true, createdAt: true } }) as Promise<Array<{ id: string; createdAt: Date }>>,
      prisma.userActivityLog.findMany({
        where: { createdAt: { gte: new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29) } },
        select: { userId: true, createdAt: true },
      }) as Promise<Array<{ userId: string; createdAt: Date }>>,
      prisma.project.count(),
      prisma.inventoryItem.count(),
    ])

    // Build time buckets
    const buckets: { key: string; date: Date }[] = []
    if (unit === "day") {
      for (let d = new Date(start); d <= now; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
        buckets.push({ key: d.toISOString().slice(0, 10), date: d })
      }
    } else {
      for (
        let m = new Date(start.getFullYear(), start.getMonth(), 1);
        m <= now;
        m = new Date(m.getFullYear(), m.getMonth() + 1, 1)
      ) {
        buckets.push({ key: `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, "0")}`, date: m })
      }
    }

    const revenueByBucket: Record<string, number> = {}
    const tenantsByBucket: Record<string, number> = {}
    const churnByBucket: Record<string, number> = {}
    const mrrByBucket: Record<string, number> = {}
    for (const b of buckets) {
      revenueByBucket[b.key] = 0
      tenantsByBucket[b.key] = 0
      churnByBucket[b.key] = 0
      mrrByBucket[b.key] = 0
    }

    for (const inv of invoices) {
      const d = inv.issueDate
      const key =
        unit === "day"
          ? d.toISOString().slice(0, 10)
          : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
      if (revenueByBucket[key] !== undefined) revenueByBucket[key] += Number(inv.total)
    }

    for (const c of companiesInRange) {
      const d = c.createdAt
      const key =
        unit === "day"
          ? d.toISOString().slice(0, 10)
          : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
      if (tenantsByBucket[key] !== undefined) tenantsByBucket[key] += 1
    }

    for (const c of suspendedCompanies) {
      const d = c.updatedAt as unknown as Date
      const key =
        unit === "day"
          ? d.toISOString().slice(0, 10)
          : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
      if (churnByBucket[key] !== undefined) churnByBucket[key] += 1
    }

    const planColor: Record<string, string> = {
      Starter: "#8884d8",
      Professional: "#82ca9d",
      Enterprise: "#ffc658",
      Free: "#94a3b8",
    }

    // MRR/ARR + movements — separate try-catch so failures don't break core analytics
    type SubPaymentFull = { companyId: string; amount: any; billingCycle: string; createdAt: Date }
    type SubPlan = { name: string; monthlyPrice: any }
    type MRRMovement = {
      month: string
      newMRR: number
      expansionMRR: number
      contractionMRR: number
      churnedMRR: number
      netNewMRR: number
      nrr: number
      grr: number
    }

    type PlanRevenue = { name: string; companies: number; monthlyRevenue: number; pct: number; color: string }
    let planRevenueData: PlanRevenue[] = []
    let currentMRR = 0
    let arr = 0
    let mrrGrowth = 0
    let mrrMovementsData: MRRMovement[] = buckets.map((b) => ({
      month: formatLabel(b.date, unit),
      newMRR: 0, expansionMRR: 0, contractionMRR: 0, churnedMRR: 0, netNewMRR: 0,
      nrr: 100, grr: 100,
    }))

    try {
      // Go back 2 years for history; this covers plan-change detection for all range options
      const twoYearsAgo = new Date(now.getFullYear() - 2, now.getMonth(), 1)

      const [allHistoricalPayments, subscriptionPlansData, activeCompaniesForMRR] = await Promise.all([
        prisma.subscriptionPayment.findMany({
          where: { status: "captured", createdAt: { gte: twoYearsAgo } },
          select: { companyId: true, amount: true, billingCycle: true, createdAt: true },
          orderBy: { createdAt: "asc" },
        }) as Promise<SubPaymentFull[]>,
        prisma.subscriptionPlan.findMany({
          select: { name: true, monthlyPrice: true },
        }) as Promise<SubPlan[]>,
        prisma.company.findMany({
          where: { NOT: { status: "Suspended" } },
          select: { subscriptionPlan: true },
        }) as Promise<Array<{ subscriptionPlan: string }>>,
      ])

      const toMo = (p: { amount: any; billingCycle: string }) =>
        p.billingCycle?.toLowerCase() === "yearly" ? Number(p.amount) / 12 : Number(p.amount)

      // Aggregate mrrByBucket from payment history
      for (const sp of allHistoricalPayments) {
        const d = new Date(sp.createdAt)
        const key =
          unit === "day"
            ? d.toISOString().slice(0, 10)
            : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
        if (mrrByBucket[key] !== undefined) mrrByBucket[key] += toMo(sp)
      }

      // Pre-group payments by company (sorted asc by createdAt) for O(n) movement detection
      const paysByCompany = new Map<string, SubPaymentFull[]>()
      for (const p of allHistoricalPayments) {
        if (!paysByCompany.has(p.companyId)) paysByCompany.set(p.companyId, [])
        paysByCompany.get(p.companyId)!.push(p)
      }

      // Compute per-bucket MRR movements
      mrrMovementsData = buckets.map((bucket, bucketIdx) => {
        const bStart = new Date(bucket.date.getFullYear(), bucket.date.getMonth(), 1)
        const bEnd = new Date(bucket.date.getFullYear(), bucket.date.getMonth() + 1, 0, 23, 59, 59)

        let newMRR = 0,
          expansionMRR = 0,
          contractionMRR = 0,
          churnedMRR = 0

        // Classify each payment in this bucket
        for (const p of allHistoricalPayments) {
          const d = new Date(p.createdAt)
          if (d < bStart || d > bEnd) continue

          const monthly = toMo(p)
          const companyPays = paysByCompany.get(p.companyId) || []
          const priorPays = companyPays.filter((x) => new Date(x.createdAt) < bStart)

          if (priorPays.length === 0) {
            // First-ever payment from this company → New MRR
            newMRR += monthly
          } else {
            const lastPrior = priorPays[priorPays.length - 1]
            const prevMonthly = toMo(lastPrior)
            if (monthly > prevMonthly) {
              // Upgrade → Expansion MRR (delta only)
              expansionMRR += monthly - prevMonthly
            } else if (monthly < prevMonthly) {
              // Downgrade → Contraction MRR (delta only)
              contractionMRR += prevMonthly - monthly
            }
            // Same amount = renewal, no movement
          }
        }

        // Churned MRR: companies suspended in this bucket that previously paid
        for (const c of suspendedCompanies) {
          const d = new Date(c.updatedAt as unknown as Date)
          if (d < bStart || d > bEnd) continue
          const priorPays = (paysByCompany.get(c.id) || []).filter((x) => new Date(x.createdAt) < bStart)
          if (priorPays.length > 0) {
            churnedMRR += toMo(priorPays[priorPays.length - 1])
          }
        }

        // NRR / GRR — based on prior bucket's subscription payment total as "starting MRR"
        // GRR = (startMRR - churned - contraction) / startMRR  [capped at 100%]
        // NRR = (startMRR - churned - contraction + expansion) / startMRR  [can exceed 100%]
        const startingMRR = bucketIdx > 0 ? mrrByBucket[buckets[bucketIdx - 1].key] : 0
        const grr =
          startingMRR > 0
            ? Math.min(100, Math.round(((startingMRR - churnedMRR - contractionMRR) / startingMRR) * 100))
            : 100
        const nrr =
          startingMRR > 0
            ? Math.round(((startingMRR - churnedMRR - contractionMRR + expansionMRR) / startingMRR) * 100)
            : 100

        return {
          month: formatLabel(bucket.date, unit),
          newMRR: Math.round(newMRR),
          expansionMRR: Math.round(expansionMRR),
          contractionMRR: Math.round(contractionMRR),
          churnedMRR: Math.round(churnedMRR),
          netNewMRR: Math.round(newMRR + expansionMRR - contractionMRR - churnedMRR),
          nrr,
          grr,
        }
      })

      // Current MRR: active companies × plan monthly price
      const planPriceMap: Record<string, number> = {}
      for (const plan of subscriptionPlansData) {
        planPriceMap[plan.name] = Number(plan.monthlyPrice)
      }
      currentMRR = Math.round(
        activeCompaniesForMRR.reduce((sum, c) => sum + (planPriceMap[c.subscriptionPlan] || 0), 0)
      )
      arr = currentMRR * 12

      // Revenue by plan: active companies × plan monthly price
      const planGroups: Record<string, { companies: number; revenue: number }> = {}
      for (const c of activeCompaniesForMRR) {
        const plan = c.subscriptionPlan || "Unknown"
        if (!planGroups[plan]) planGroups[plan] = { companies: 0, revenue: 0 }
        planGroups[plan].companies += 1
        planGroups[plan].revenue += planPriceMap[plan] || 0
      }
      planRevenueData = Object.entries(planGroups)
        .map(([name, d]) => ({
          name,
          companies: d.companies,
          monthlyRevenue: Math.round(d.revenue),
          pct: currentMRR > 0 ? Math.round((d.revenue / currentMRR) * 100) : 0,
          color: planColor[name] || "#94a3b8",
        }))
        .sort((a, b) => b.monthlyRevenue - a.monthlyRevenue)

      // MRR growth: last bucket vs previous bucket (payment-based)
      const mrrVals = buckets.map((b) => mrrByBucket[b.key])
      const lastMRR = mrrVals[mrrVals.length - 1] || 0
      const prevMRR = mrrVals[mrrVals.length - 2] || 0
      mrrGrowth = prevMRR > 0 ? Math.round(((lastMRR - prevMRR) / prevMRR) * 100) : 0
    } catch (mrrError) {
      console.error("MRR query error (non-fatal):", mrrError)
    }

    // Trial-to-paid conversion — separate try-catch
    type TrialBucket = { month: string; started: number; converted: number; rate: number }
    let trialConversionData: TrialBucket[] = buckets.map((b) => ({
      month: formatLabel(b.date, unit),
      started: 0, converted: 0, rate: 0,
    }))
    let trialTotals = { activeTrials: 0, trialsStarted: 0, trialsConverted: 0, conversionRate: 0 }

    try {
      const [trialCompanies, convertedPayments] = await Promise.all([
        prisma.company.findMany({
          where: { trialStartDate: { not: null } },
          select: { id: true, trialStartDate: true, isFreeTrial: true },
        }) as Promise<Array<{ id: string; trialStartDate: Date | null; isFreeTrial: boolean }>>,
        prisma.subscriptionPayment.findMany({
          where: { status: "captured" },
          select: { companyId: true },
          distinct: ["companyId"],
        }) as Promise<Array<{ companyId: string }>>,
      ])

      const convertedSet = new Set(convertedPayments.map((p) => p.companyId))

      // Range-specific: trials started within the selected time window
      const trialsInRange = trialCompanies.filter((c) => {
        const d = new Date(c.trialStartDate!)
        return d >= start && d <= now
      })
      const trialsConvertedInRange = trialsInRange.filter((c) => convertedSet.has(c.id)).length

      trialTotals = {
        activeTrials: trialCompanies.filter((c) => c.isFreeTrial).length,
        trialsStarted: trialsInRange.length,
        trialsConverted: trialsConvertedInRange,
        conversionRate:
          trialsInRange.length > 0
            ? Math.round((trialsConvertedInRange / trialsInRange.length) * 100)
            : 0,
      }

      // Per-bucket trend
      trialConversionData = buckets.map((bucket) => {
        const bStart =
          unit === "day"
            ? new Date(bucket.date.getFullYear(), bucket.date.getMonth(), bucket.date.getDate())
            : new Date(bucket.date.getFullYear(), bucket.date.getMonth(), 1)
        const bEnd =
          unit === "day"
            ? new Date(bucket.date.getFullYear(), bucket.date.getMonth(), bucket.date.getDate(), 23, 59, 59)
            : new Date(bucket.date.getFullYear(), bucket.date.getMonth() + 1, 0, 23, 59, 59)

        const inBucket = trialCompanies.filter((c) => {
          const d = new Date(c.trialStartDate!)
          return d >= bStart && d <= bEnd
        })
        const converted = inBucket.filter((c) => convertedSet.has(c.id)).length
        return {
          month: formatLabel(bucket.date, unit),
          started: inBucket.length,
          converted,
          rate: inBucket.length > 0 ? Math.round((converted / inBucket.length) * 100) : 0,
        }
      })
    } catch (trialError) {
      console.error("Trial conversion query error (non-fatal):", trialError)
    }

    const revenueData = buckets.map((b) => ({
      month: formatLabel(b.date, unit),
      revenue: Math.round(revenueByBucket[b.key]),
      mrr: Math.round(mrrByBucket[b.key]),
      tenants: tenantsByBucket[b.key],
      churn: churnByBucket[b.key],
    }))

    // Subscription distribution
    const planCounts = allCompanies.reduce<Record<string, number>>(
      (acc: Record<string, number>, c: { subscriptionPlan: string }) => {
        const key = c.subscriptionPlan || "Starter"
        acc[key] = (acc[key] || 0) + 1
        return acc
      },
      {}
    )

    const mrrByCompany = invoices.reduce<Record<string, number>>(
      (acc: Record<string, number>, inv: { companyId: string; total: any }) => {
        acc[inv.companyId] = (acc[inv.companyId] || 0) + Number(inv.total)
        return acc
      },
      {}
    )
    const companyPlanMap = allCompanies.reduce<Record<string, string>>(
      (acc: Record<string, string>, c: { id: string; subscriptionPlan: string }) => {
        acc[c.id] = c.subscriptionPlan
        return acc
      },
      {}
    )
    const revenueByPlan = (Object.entries(mrrByCompany) as Array<[string, number]>).reduce<Record<string, number>>(
      (acc: Record<string, number>, [companyId, total]) => {
        const plan = companyPlanMap[companyId] || "Starter"
        acc[plan] = (acc[plan] || 0) + Number(total)
        return acc
      },
      {}
    )

    const subscriptionData = ["Starter", "Professional", "Enterprise"].map((name) => ({
      name,
      value: planCounts[name] || 0,
      color: planColor[name] || "#cccccc",
      revenue: Math.round(((revenueByPlan[name] || 0) / Math.max(1, buckets.length)) || 0),
    }))

    // Feature usage approximation
    const features = [
      { feature: "Project Management", count: projects },
      { feature: "Inventory Management", count: inventoryItems },
      { feature: "Advanced Reporting", count: invoices.length },
    ]
    const maxCount = Math.max(1, ...features.map((f) => f.count))
    const featureUsageData = features.map((f) => ({
      feature: f.feature,
      usage: Math.round((f.count / maxCount) * 100),
      tenants: f.count,
    }))

    // User activity: last 30 days (supports both DAU chart and MAU computation)
    const activityBuckets: { key: string; date: Date }[] = []
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
      activityBuckets.push({ key: d.toISOString().slice(0, 10), date: d })
    }
    const activeByDay: Record<string, Set<string>> = {}
    const newUsersByDay: Record<string, number> = {}
    for (const b of activityBuckets) {
      activeByDay[b.key] = new Set<string>()
      newUsersByDay[b.key] = 0
    }
    for (const log of userActivityLogs) {
      const key = (log.createdAt as unknown as Date).toISOString().slice(0, 10)
      activeByDay[key]?.add(log.userId)
    }
    for (const u of users) {
      const key = (u.createdAt as unknown as Date).toISOString().slice(0, 10)
      if (newUsersByDay[key] !== undefined) newUsersByDay[key] += 1
    }
    const userActivityData = activityBuckets.map((b) => ({
      day: b.date.toLocaleDateString(undefined, { month: "short", day: "2-digit" }),
      active: activeByDay[b.key]?.size || 0,
      new: newUsersByDay[b.key] || 0,
    }))

    // DAU: unique users active today
    const todayKey = now.toISOString().slice(0, 10)
    const dau = activeByDay[todayKey]?.size || 0

    // MAU: unique users active in last 30 days
    const mauSet = new Set<string>()
    for (const log of userActivityLogs) mauSet.add(log.userId)
    const mau = mauSet.size

    // Top tenants by revenue
    const revenueByCompanyEntries = Object.entries(mrrByCompany)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
    const companyIds = revenueByCompanyEntries.map(([id]) => id)
    const [companyDetails, companyUsers, companyProjects] = await Promise.all([
      prisma.company.findMany({
        where: { id: { in: companyIds } },
        select: { id: true, name: true, subscriptionPlan: true },
      }),
      prisma.user.findMany({ where: { companyId: { in: companyIds } }, select: { companyId: true } }),
      prisma.project.findMany({ where: { companyId: { in: companyIds } }, select: { companyId: true } }),
    ])
    const usersCountMap = companyUsers.reduce<Record<string, number>>(
      (acc: Record<string, number>, r: { companyId: string | null }) => {
        if (r.companyId) acc[r.companyId] = (acc[r.companyId] || 0) + 1
        return acc
      },
      {}
    )
    const projectsCountMap = companyProjects.reduce<Record<string, number>>(
      (acc: Record<string, number>, r: { companyId: string }) => {
        acc[r.companyId] = (acc[r.companyId] || 0) + 1
        return acc
      },
      {}
    )
    const topTenants = (revenueByCompanyEntries as Array<[string, number]>).map(([id, total]) => {
      const info = companyDetails.find((c) => c.id === id)
      return {
        id,
        name: info?.name || id,
        plan: info?.subscriptionPlan || "Starter",
        users: usersCountMap[id] || 0,
        projects: projectsCountMap[id] || 0,
        revenue: Math.round(Number(total) / Math.max(1, buckets.length)),
      }
    })

    const totalRevenue = invoices.reduce((sum: number, inv: { total: any }) => sum + Number(inv.total), 0)
    const totalTenants = allCompanies.length
    const avgChurn = revenueData.reduce((sum, r) => sum + r.churn, 0) / Math.max(1, revenueData.length)
    const totalUsers = users.length
    const arpu = totalUsers > 0 ? Math.round((currentMRR / totalUsers) * 100) / 100 : 0

    // Current-period MRR movements (last bucket)
    const lastMovements = mrrMovementsData[mrrMovementsData.length - 1] ?? {
      newMRR: 0, expansionMRR: 0, contractionMRR: 0, churnedMRR: 0, netNewMRR: 0, nrr: 100, grr: 100,
    }

    return Response.json({
      success: true,
      data: {
        range,
        revenueData,
        subscriptionData,
        featureUsageData,
        userActivityData,
        topTenants,
        mrrMovementsData,
        planRevenueData,
        trialConversionData,
        totals: {
          totalRevenue: Math.round(totalRevenue),
          totalTenants,
          avgChurn: Number(avgChurn.toFixed(2)),
          totalUsers,
          mrr: currentMRR,
          arr,
          mrrGrowth,
          newMRR: lastMovements.newMRR,
          expansionMRR: lastMovements.expansionMRR,
          contractionMRR: lastMovements.contractionMRR,
          churnedMRR: lastMovements.churnedMRR,
          netNewMRR: lastMovements.netNewMRR,
          nrr: lastMovements.nrr,
          grr: lastMovements.grr,
          arpu,
          dau,
          mau,
          activeTrials: trialTotals.activeTrials,
          trialsStarted: trialTotals.trialsStarted,
          trialsConverted: trialTotals.trialsConverted,
          conversionRate: trialTotals.conversionRate,
        },
      },
    })
  } catch (error) {
    console.error("Super-admin analytics error:", error)
    return Response.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
