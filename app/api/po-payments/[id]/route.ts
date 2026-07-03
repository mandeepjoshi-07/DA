import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { id } = await params

    const payment = await (prisma as any).poPayment.findFirst({
      where: { id, companyId: user.companyId },
    })
    if (!payment) return NextResponse.json({ success: false, error: "Payment not found" }, { status: 404 })

    await (prisma as any).poPayment.delete({ where: { id } })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("DELETE /api/po-payments/[id] error:", error)
    return NextResponse.json({ success: false, error: "Failed to delete" }, { status: 500 })
  }
}
