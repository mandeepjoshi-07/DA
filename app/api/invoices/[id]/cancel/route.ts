import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params

    const invoice = await prisma.invoice.findFirst({
      where: { id, companyId: user.companyId! },
    })

    if (!invoice) {
      return NextResponse.json({ success: false, error: "Invoice not found" }, { status: 404 })
    }

    if (invoice.status === "cancelled") {
      return NextResponse.json({ success: false, error: "Invoice is already cancelled" }, { status: 400 })
    }

    if (invoice.status === "paid") {
      return NextResponse.json({ success: false, error: "Paid invoices cannot be cancelled" }, { status: 400 })
    }

    await prisma.invoice.update({
      where: { id },
      data: { status: "cancelled" },
    })

    return NextResponse.json({ success: true, message: "Invoice cancelled successfully" })
  } catch (error: any) {
    console.error("Error cancelling invoice:", error)
    return NextResponse.json({ success: false, error: "Failed to cancel invoice" }, { status: 500 })
  }
}
