import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const { label, days } = body

    if (!label || typeof label !== "string" || !label.trim()) {
      return NextResponse.json({ success: false, error: "Label is required" }, { status: 400 })
    }
    if (!days || typeof days !== "number" || days <= 0 || !Number.isInteger(days)) {
      return NextResponse.json({ success: false, error: "Days must be a positive integer" }, { status: 400 })
    }

    const existing = await prisma.paymentTerm.findFirst({
      where: { id, companyId: user.companyId },
    })
    if (!existing) {
      return NextResponse.json({ success: false, error: "Payment term not found" }, { status: 404 })
    }

    const term = await prisma.paymentTerm.update({
      where: { id },
      data: { label: label.trim(), days },
      select: { id: true, label: true, days: true },
    })

    return NextResponse.json({ success: true, data: term })
  } catch {
    return NextResponse.json({ success: false, error: "Failed to update payment term" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params

    const existing = await prisma.paymentTerm.findFirst({
      where: { id, companyId: user.companyId },
    })
    if (!existing) {
      return NextResponse.json({ success: false, error: "Payment term not found" }, { status: 404 })
    }

    await prisma.paymentTerm.delete({ where: { id } })

    return NextResponse.json({ success: true, message: "Payment term deleted" })
  } catch {
    return NextResponse.json({ success: false, error: "Failed to delete payment term" }, { status: 500 })
  }
}
