import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { id } = await params
    const body = await request.json()
    const { label, rate } = body

    if (!label || typeof label !== "string" || !label.trim())
      return NextResponse.json({ success: false, error: "Label is required" }, { status: 400 })
    if (label.trim().length > 50)
      return NextResponse.json({ success: false, error: "Label must be 50 characters or less" }, { status: 400 })
    if (rate === undefined || rate === null || isNaN(Number(rate)) || Number(rate) < 0 || Number(rate) > 100)
      return NextResponse.json({ success: false, error: "Rate must be between 0 and 100" }, { status: 400 })

    const existing = await prisma.taxSlab.findFirst({ where: { id, companyId: user.companyId } })
    if (!existing) return NextResponse.json({ success: false, error: "Tax slab not found" }, { status: 404 })

    const duplicate = await prisma.taxSlab.findFirst({
      where: { companyId: user.companyId, taxType: existing.taxType, rate: Number(rate), NOT: { id } },
    })
    if (duplicate)
      return NextResponse.json({ success: false, error: `A slab with ${Number(rate)}% rate already exists for ${existing.taxType}` }, { status: 409 })

    const slab = await prisma.taxSlab.update({
      where: { id },
      data: { label: label.trim(), rate: Number(rate) },
      select: { id: true, taxType: true, label: true, rate: true, isDefault: true },
    })

    return NextResponse.json({ success: true, data: slab })
  } catch {
    return NextResponse.json({ success: false, error: "Failed to update tax slab" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { id } = await params

    const existing = await prisma.taxSlab.findFirst({ where: { id, companyId: user.companyId } })
    if (!existing) return NextResponse.json({ success: false, error: "Tax slab not found" }, { status: 404 })

    await prisma.taxSlab.delete({ where: { id } })

    return NextResponse.json({ success: true, message: "Tax slab deleted" })
  } catch {
    return NextResponse.json({ success: false, error: "Failed to delete tax slab" }, { status: 500 })
  }
}
