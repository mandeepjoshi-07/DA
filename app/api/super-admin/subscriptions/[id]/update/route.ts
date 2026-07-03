import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdmin } from "@/lib/auth"

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const authResult = await requireSuperAdmin(request)
  if (authResult instanceof Response) return authResult

  try {
    const companyId = params.id
    const body = await request.json()
    const { plan, billingCycle, status } = body as { plan?: string; billingCycle?: string; status?: string }

    const updated = await prisma.company.update({
      where: { id: companyId },
      data: {
        ...(plan ? { subscriptionPlan: plan } : {}),
        ...(billingCycle ? { billingCycle } : {}),
        ...(status ? { status } : {}),
      },
      select: { id: true, subscriptionPlan: true, billingCycle: true, status: true },
    })

    return NextResponse.json({ success: true, data: updated, message: "Subscription updated" })
  } catch (error) {
    console.error("Update subscription error:", error)
    return NextResponse.json({ success: false, message: "Failed to update subscription" }, { status: 500 })
  }
}
