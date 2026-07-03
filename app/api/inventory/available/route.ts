import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    const { searchParams } = new URL(request.url)
    const search = searchParams.get('search') || ''
    const category = searchParams.get('category') || ''

    // Build where clause
    const where: any = {
      companyId: user.companyId!,
      status: 'active',
      quantity: {
        gt: 0 // Only items with available quantity
      }
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
        { brand: { contains: search, mode: 'insensitive' } },
        { model: { contains: search, mode: 'insensitive' } }
      ]
    }

    if (category && category !== 'all') {
      where.category = category
    }

    // Get available inventory items
    const inventoryItems = await prisma.inventoryItem.findMany({
      where,
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
          }
        }
      },
      orderBy: {
        name: 'asc'
      },
      take: 100 // Limit results
    })

    return NextResponse.json({
      success: true,
      data: inventoryItems,
    })
  } catch (error) {
    console.error("Error fetching available inventory items:", error)
    return NextResponse.json(
      { success: false, message: "Failed to fetch available inventory items" },
      { status: 500 }
    )
  }
}
