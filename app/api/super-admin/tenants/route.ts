import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdmin, verifyToken } from "@/lib/auth"
import { copyMasterTemplatesToCompany } from "@/lib/utils/maintenance-template-master"

function addMonths(date: Date, months: number): Date {
  const d = new Date(date)
  d.setMonth(d.getMonth() + months)
  return d
}

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireSuperAdmin(request)
    if (authResult instanceof Response) return authResult

    const [tenants, latestPayments] = await Promise.all([
      prisma.company.findMany({
        include: {
          users: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              role: true,
              lastLogin: true,
            },
          },
          projects: {
            select: {
              id: true,
              name: true,
              status: true,
            },
          },
          _count: {
            select: {
              users: true,
              projects: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      // Fetch latest successful SubscriptionPayment per company (same status as billing page)
      prisma.subscriptionPayment.findMany({
        where: { status: "completed", endDate: { not: null } },
        orderBy: { endDate: "desc" },
        select: { companyId: true, endDate: true },
      }),
    ])

    // Build a map: companyId → latest endDate
    const latestEndDateByCompany = latestPayments.reduce<Record<string, Date>>((acc, p) => {
      if (!acc[p.companyId] && p.endDate) acc[p.companyId] = p.endDate
      return acc
    }, {})

    const formattedTenants = tenants.map((tenant: any) => {
      // Priority: super-admin override → real payment endDate → computed fallback
      let nextBillingDate: string
      if (tenant.nextBillingDate) {
        nextBillingDate = tenant.nextBillingDate.toISOString().split("T")[0]
      } else if (latestEndDateByCompany[tenant.id]) {
        nextBillingDate = latestEndDateByCompany[tenant.id].toISOString().split("T")[0]
      } else {
        const billingCycle = tenant.billingCycle || "Monthly"
        const months = billingCycle === "Annual" ? 12 : 1
        nextBillingDate = addMonths(tenant.createdAt, months).toISOString().split("T")[0]
      }

      return {
        id: tenant.id,
        companyName: tenant.name,
        ownerName: (() => {
          const ownerUser =
            tenant.users.find((u: any) => u.role === "owner") ||
            tenant.users.find((u: any) => u.role === "admin")
          return ownerUser
            ? `${ownerUser.firstName} ${ownerUser.lastName}`.trim()
            : ""
        })(),
        email: tenant.email,
        phone: tenant.phone || "",
        address: tenant.address || "",
        plan: tenant.subscriptionPlan || "Starter",
        status: tenant.status || "Active",
        users: tenant._count.users,
        projects: tenant._count.projects,
        monthlyRevenue:
          tenant.subscriptionPlan === "Starter" ? 0 : tenant.subscriptionPlan === "Professional" ? 100 : 200,
        joinDate: tenant.createdAt.toISOString().split("T")[0],
        lastLogin: tenant.users[0]?.lastLogin?.toISOString().split("T")[0] || "Never",
        billingCycle: tenant.billingCycle || "Monthly",
        nextBilling: nextBillingDate,
        features: getFeaturesByPlan(tenant.subscriptionPlan || "Starter"),
        userLimit: tenant.userLimit ?? null,
      }
    })

    return NextResponse.json(formattedTenants)
  } catch (error) {
    console.error("Error fetching tenants:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireSuperAdmin(request)
    if (authResult instanceof Response) return authResult

    const body = await request.json()
    const { companyName, ownerName, email, phone, address, plan, users, billingCycle } = body

    // Create company
    const company = await prisma.company.create({
      data: {
        name: companyName,
        email,
        phone,
        address,
        subscriptionPlan: plan,
        billingCycle,
        status: plan === "Starter" ? "Trial" : "Active",
      },
    })

    // Create owner user
    const [firstName, ...lastNameParts] = ownerName.split(" ")
    const lastName = lastNameParts.join(" ")

    const owner = await prisma.user.create({
      data: {
        email,
        firstName,
        lastName: lastName || "",
        password: "$2b$12$defaultpassword", // Default password, should be changed
        role: "owner",
        companyId: company.id,
        phone,
      },
    })

    // Run post-creation tasks in background (do not block response)
    Promise.all([
      copyMasterTemplatesToCompany(company.id, owner.id)
        .then(() => console.log(`Master maintenance templates copied to company: ${company.name}`))
        .catch((err: any) => console.error("Error copying master maintenance templates to new company:", err)),
      import("@/lib/utils/account-seed")
        .then(({ seedDefaultAccountGroups }) => seedDefaultAccountGroups(company.id))
        .then(() => console.log(`Default account groups seeded for company: ${company.name}`))
        .catch((err: any) => console.error("Error seeding default account groups to new company:", err)),
    ])

    return NextResponse.json({ success: true, company })
  } catch (error: any) {
    console.error("Error creating tenant:", error)

    if (error?.code === "P2002") {
      return NextResponse.json(
        { success: false, message: "A tenant with this email address already exists. Please use a different email." },
        { status: 409 }
      )
    }

    return NextResponse.json(
      { success: false, message: "An unexpected error occurred. Please try again." },
      { status: 500 }
    )
  }
}

function getFeaturesByPlan(plan: string): string[] {
  const features = {
    Starter: ["Heat Load Calculator", "Basic Duct Layout"],
    Professional: [
      "Heat Load Calculator",
      "Duct Layout",
      "AC Recommendations",
      "Project Management",
      "Invoice Tracking",
    ],
    Enterprise: [
      "Heat Load Calculator",
      "Duct Layout",
      "AC Recommendations",
      "Project Management",
      "Invoice Tracking",
      "Worker Tracking",
      "Advanced Analytics",
    ],
  }
  return features[plan as keyof typeof features] || features.Starter
}
