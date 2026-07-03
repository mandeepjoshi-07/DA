import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const projectId = searchParams.get("projectId")

    if (projectId) {
      // Return AC Systems items installed in this project via StockOut — deduplicated by inventoryItemId
      const stockOutItems = await prisma.stockOutItem.findMany({
        where: {
          companyId: user.companyId,
          stockOut: { projectId },
          inventory: {
            inventoryItem: { category: "AC Systems" },
          },
        },
        select: {
          id: true,
          serialNumber: true,
          inventory: {
            select: {
              inventoryItem: {
                select: {
                  id: true,
                  name: true,
                  brand: true,
                  model: true,
                  category: true,
                  capacity: true,
                  unit: true,
                },
              },
            },
          },
        },
      })

      // Deduplicate by inventoryItemId, collect serial numbers and count
      const map = new Map<string, any>()
      for (const si of stockOutItems) {
        const item = si.inventory?.inventoryItem
        if (!item) continue
        if (!map.has(item.id)) {
          map.set(item.id, {
            inventoryItemId: item.id,
            name: item.name,
            brand: item.brand,
            model: item.model,
            category: item.category,
            capacity: item.capacity,
            unit: item.unit,
            serialNumbers: [],
            count: 0,
          })
        }
        const entry = map.get(item.id)
        entry.count += 1
        if (si.serialNumber) entry.serialNumbers.push(si.serialNumber)
      }

      const machines = Array.from(map.values()).map(m => ({
        ...m,
        serialNumber: m.serialNumbers.length > 0 ? m.serialNumbers.join(', ') : null,
      }))

      return NextResponse.json({ success: true, data: machines })
    } else {
      // Return all AC Systems InventoryItems for the company
      const items = await prisma.inventoryItem.findMany({
        where: {
          companyId: user.companyId,
          category: "AC Systems",
          status: "active",
        },
        select: {
          id: true,
          name: true,
          brand: true,
          model: true,
          category: true,
          capacity: true,
          unit: true,
          inventory: {
            where: { isSoldOut: false },
            select: { serialNumber: true },
            take: 1,
          },
        },
        orderBy: { name: "asc" },
      })

      const machines = items.map(item => ({
        inventoryItemId: item.id,
        name: item.name,
        brand: item.brand,
        model: item.model,
        category: item.category,
        capacity: item.capacity,
        unit: item.unit,
        serialNumber: item.inventory[0]?.serialNumber || null,
        stockOutItemId: null,
      }))

      return NextResponse.json({ success: true, data: machines })
    }
  } catch (error) {
    console.error("GET /api/amc/machines error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
