import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const taxType = searchParams.get("taxType")

    const slabs = await prisma.taxSlab.findMany({
      where: {
        companyId: user.companyId,
        ...(taxType ? { taxType } : {}),
      },
      orderBy: { rate: "asc" },
      select: { id: true, taxType: true, label: true, rate: true, isDefault: true },
    })

    return NextResponse.json({ success: true, data: slabs })
  } catch {
    return NextResponse.json({ success: false, error: "Failed to fetch tax slabs" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const body = await request.json()
    const { taxType, label, rate } = body

    if (!taxType || typeof taxType !== "string" || !taxType.trim())
      return NextResponse.json({ success: false, error: "Tax type is required" }, { status: 400 })
    if (!label || typeof label !== "string" || !label.trim())
      return NextResponse.json({ success: false, error: "Label is required" }, { status: 400 })
    if (label.trim().length > 50)
      return NextResponse.json({ success: false, error: "Label must be 50 characters or less" }, { status: 400 })
    if (rate === undefined || rate === null || isNaN(Number(rate)) || Number(rate) < 0 || Number(rate) > 100)
      return NextResponse.json({ success: false, error: "Rate must be between 0 and 100" }, { status: 400 })

    const duplicate = await prisma.taxSlab.findFirst({
      where: { companyId: user.companyId, taxType: taxType.trim(), rate: Number(rate) },
    })
    if (duplicate)
      return NextResponse.json({ success: false, error: `A slab with ${Number(rate)}% rate already exists for ${taxType.trim()}` }, { status: 409 })

    const slab = await prisma.taxSlab.create({
      data: {
        companyId: user.companyId,
        taxType: taxType.trim(),
        label: label.trim(),
        rate: Number(rate),
      },
      select: { id: true, taxType: true, label: true, rate: true, isDefault: true },
    })

    return NextResponse.json({ success: true, data: slab }, { status: 201 })
  } catch {
    return NextResponse.json({ success: false, error: "Failed to create tax slab" }, { status: 500 })
  }
}
