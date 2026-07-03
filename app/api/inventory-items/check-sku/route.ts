import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const sku = searchParams.get("sku")
    const excludeId = searchParams.get("excludeId")

    if (!sku) {
      return NextResponse.json(
        { success: false, error: "SKU is required" },
        { status: 400 }
      )
    }

    const where: any = {
      sku,
      companyId: user.companyId,
    }

    if (excludeId) {
      where.id = { not: excludeId }
    }

    const existingItem = await prisma.inventoryItem.findFirst({ where })

    return NextResponse.json({
      success: true,
      data: { exists: !!existingItem },
    })
  } catch (error) {
    console.error("Check SKU error:", error)
    return NextResponse.json(
      { success: false, error: "Failed to check SKU" },
      { status: 500 }
    )
  }
}
