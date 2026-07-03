import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    const worker = await getAuthenticatedWorker(request)
    if (!worker) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const q = new URL(request.url).searchParams.get("q")?.trim() || ""

    // Query actual Inventory stock records with available quantity
    const stocks = await prisma.inventory.findMany({
      where: {
        companyId: worker.companyId!,
        quantity: { gt: 0 },
        inventoryItem: {
          status: "active",
          ...(q ? { name: { contains: q } } : {}),
        },
      },
      select: {
        id: true,
        quantity: true,
        unitPrice: true,
        inventoryItem: {
          select: { id: true, name: true, category: true, unit: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    })

    // Deduplicate by inventoryItemId — keep latest record per item, sum quantities
    const itemMap = new Map<string, {
      inventoryItemId: string
      name: string
      category: string
      unit: string
      unitPrice: number
      availableQty: number
    }>()

    for (const s of stocks) {
      if (!s.inventoryItem) continue
      const key = s.inventoryItem.id
      if (itemMap.has(key)) {
        itemMap.get(key)!.availableQty += s.quantity
      } else {
        itemMap.set(key, {
          inventoryItemId: key,
          name: s.inventoryItem.name,
          category: s.inventoryItem.category,
          unit: s.inventoryItem.unit,
          unitPrice: s.unitPrice ?? 0,
          availableQty: s.quantity,
        })
      }
    }

    const data = Array.from(itemMap.values())
      .sort((a, b) => a.name.localeCompare(b.name))
      .slice(0, 15)

    return NextResponse.json({ success: true, data })
  } catch (error) {
    console.error("Associate inventory search error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
