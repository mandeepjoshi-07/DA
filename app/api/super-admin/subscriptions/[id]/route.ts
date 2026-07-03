import type { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdmin } from "@/lib/auth"

// GET subscription details for a tenant/company
export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const authResult = await requireSuperAdmin(request)
  if (authResult instanceof Response) return authResult

  try {
    const companyId = params.id
    const company = await prisma.company.findUnique({
      where: { id: companyId },
      select: {
        id: true,
        name: true,
        email: true,
        subscriptionPlan: true,
        billingCycle: true,
        status: true,
        createdAt: true,
        users: { select: { id: true } },
        projects: { select: { id: true } },
      },
    })

    if (!company) {
      return Response.json({ success: false, message: "Company not found" }, { status: 404 })
    }

    const invoices = await prisma.invoice.findMany({
      where: { companyId },
      select: {
        id: true,
        invoiceNumber: true,
        status: true,
        issueDate: true,
        dueDate: true,
        total: true,
        paymentDate: true,
        paymentMethod: true,
        paymentReference: true,
      },
      orderBy: { issueDate: "desc" },
      take: 12,
    })

    const totalPaid = invoices
      .filter((i) => i.status === "paid")
      .reduce((sum, i) => sum + Number(i.total), 0)

    const details = {
      id: company.id,
      tenant: company.name,
      email: company.email,
      plan: company.subscriptionPlan,
      billingCycle: company.billingCycle,
      status: company.status,
      users: company.users.length,
      projects: company.projects.length,
      startDate: company.createdAt,
      totalPaid: Math.round(totalPaid),
      recentInvoices: invoices,
    }

    return Response.json({ success: true, data: details })
  } catch (error) {
    console.error("Get subscription details error:", error)
    return Response.json({ success: false, message: "Failed to fetch subscription details" }, { status: 500 })
  }
}

// Update subscription (plan/billingCycle/status)
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const authResult = await requireSuperAdmin(request)
  if (authResult instanceof Response) return authResult

  try {
    const companyId = params.id
    const body = await request.json()
    const { action, plan, billingCycle, status } = body as { action: string; plan?: string; billingCycle?: string; status?: string }

    if (action !== 'update') {
      return Response.json(
        { success: false, message: "Invalid action. Must be 'update'" },
        { status: 400 }
      )
    }

    const updated = await prisma.company.update({
      where: { id: companyId },
      data: {
        ...(plan ? { subscriptionPlan: plan } : {}),
        ...(billingCycle ? { billingCycle } : {}),
        ...(status ? { status } : {}),
      },
      select: { id: true, subscriptionPlan: true, billingCycle: true, status: true },
    })

    return Response.json({ success: true, data: updated, message: "Subscription updated" })
  } catch (error) {
    console.error("Update subscription error:", error)
    return Response.json({ success: false, message: "Failed to update subscription" }, { status: 500 })
  }
}


