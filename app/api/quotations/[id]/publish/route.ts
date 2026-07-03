import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await getAuthenticatedUser(request)
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const quotation = await prisma.quotation.findFirst({ where: { id, companyId: user.companyId } })
    if (!quotation) return NextResponse.json({ success: false, error: "Quotation not found" }, { status: 404 })
    if (quotation.status !== "draft") {
      return NextResponse.json({ success: false, error: "Quotation is already published" }, { status: 400 })
    }

    const updated = await prisma.quotation.update({
      where: { id },
      data: { status: "sent" },
    })

    return NextResponse.json({ success: true, data: updated, message: "Quotation published successfully" })
  } catch (error: any) {
    console.error("Error publishing quotation:", error)
    return NextResponse.json({ success: false, error: "Failed to publish quotation" }, { status: 500 })
  }
}
