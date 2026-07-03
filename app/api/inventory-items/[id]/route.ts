import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"


export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user:any = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const item = await prisma.inventoryItem.findFirst({
      where: {
        id: params.id,
        companyId: user.companyId as any,
      },
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    if (!item) {
      return NextResponse.json(
        { success: false, error: "Inventory item not found" },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      data: item,
    })
  } catch (error) {
    console.error("Get inventory item error:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch inventory item" },
      { status: 500 }
    )
  }
}




