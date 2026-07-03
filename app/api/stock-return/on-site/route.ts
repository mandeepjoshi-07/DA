import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

// Returns on-site quantities for Returnable inventory items
// on_site_qty = total_issued - total_returned  (per inventoryId)
export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const inventoryItemId = searchParams.get("inventoryItemId") || undefined

    // Sum issued quantities per inventoryId for Returnable items
    const issuedRaw = await prisma.stockOutItem.groupBy({
      by: ["inventoryId"],
      where: {
        companyId: user.companyId,
        inventory: {
          inventoryItem: { category: "Returnable" },
          ...(inventoryItemId ? { inventoryItemId } : {}),
        },
      },
      _sum: { quantity: true },
    })

    // Sum returned quantities per inventoryId
    const returnedRaw = await prisma.stockReturnItem.groupBy({
      by: ["inventoryId"],
      where: {
        companyId: user.companyId,
        inventory: {
          inventoryItem: { category: "Returnable" },
          ...(inventoryItemId ? { inventoryItemId } : {}),
        },
      },
      _sum: { quantity: true },
    })

    const returnedMap = new Map(
      returnedRaw.map(r => [r.inventoryId, r._sum.quantity ?? 0])
    )

    const onSiteMap: Record<string, number> = {}
    for (const issued of issuedRaw) {
      const returned = returnedMap.get(issued.inventoryId) ?? 0
      onSiteMap[issued.inventoryId] = Math.max(0, (issued._sum.quantity ?? 0) - returned)
    }

    return NextResponse.json({ success: true, data: onSiteMap })
  } catch (error) {
    console.error("GET /api/stock-return/on-site error:", error)
    return NextResponse.json({ success: false, error: "Failed to fetch on-site quantities" }, { status: 500 })
  }
}
