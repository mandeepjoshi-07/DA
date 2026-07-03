import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdmin } from "@/lib/auth"

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const authResult = await requireSuperAdmin(request)
    if (authResult instanceof NextResponse) return authResult

    const body = await request.json()
    const { companyName, ownerName, email, phone, address, plan, billingCycle, status } = body

    const updatedCompany = await prisma.company.update({
      where: { id: params.id },
      data: {
        name: companyName,
        email,
        phone,
        address,
        subscriptionPlan: plan,
        billingCycle,
        status,
      },
    })

    return NextResponse.json({ success: true, company: updatedCompany })
  } catch (error) {
    console.error("Error updating tenant:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const authResult = await requireSuperAdmin(request)
    if (authResult instanceof NextResponse) return authResult

    await prisma.company.delete({
      where: { id: params.id },
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Error deleting tenant:", error)

    if (error?.code === "P2003" || error?.code === "P2014" || error?.message?.includes("Foreign key constraint")) {
      return NextResponse.json(
        {
          success: false,
          message:
            "This tenant cannot be deleted because it still contains associated data. Please remove or reassign the related records before deleting the tenant.",
        },
        { status: 409 }
      )
    }

    if (error?.code === "P2025") {
      return NextResponse.json(
        { success: false, message: "Tenant not found." },
        { status: 404 }
      )
    }

    return NextResponse.json(
      { success: false, message: "An unexpected error occurred. Please try again." },
      { status: 500 }
    )
  }
}

// Server-compat: alias PUT as POST for proxies that block PUT
export { PUT as POST }
