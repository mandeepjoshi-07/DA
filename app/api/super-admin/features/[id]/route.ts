import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdmin } from "@/lib/auth"

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const authResult = await requireSuperAdmin(request)
    if (authResult instanceof NextResponse) return authResult

    const body = await request.json()
    const { enabled, plans, limits } = body

    const updatedFeature = await prisma.feature.update({
      where: { id: params.id },
      data: {
        enabled,
        starterEnabled: plans?.starter,
        professionalEnabled: plans?.professional,
        enterpriseEnabled: plans?.enterprise,
        starterLimit: limits?.starter || null,
        professionalLimit: limits?.professional || null,
        enterpriseLimit: limits?.enterprise || null,
      },
    })

    return NextResponse.json({ success: true, feature: updatedFeature })
  } catch (error) {
    console.error("Error updating feature:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const authResult = await requireSuperAdmin(request)
    if (authResult instanceof NextResponse) return authResult

    await prisma.feature.delete({
      where: { id: params.id },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting feature:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// Server-compat: alias PUT as POST for proxies that block PUT
export { PUT as POST }
