import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const isActive = searchParams.get("isActive")

    const where: any = {
      companyId: user.companyId,
    }

    if (isActive !== null) {
      where.isActive = isActive === "true"
    }

    const costCenters = await prisma.costCenter.findMany({
      where,
      include: {
        _count: {
          select: {
            entries: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    })

    return NextResponse.json({
      success: true,
      data: costCenters,
    })
  } catch (error: any) {
    console.error("Error fetching cost centers:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { name, code } = body

    if (!name) {
      return NextResponse.json(
        { success: false, error: "Name is required" },
        { status: 400 }
      )
    }

    const costCenter = await prisma.costCenter.create({
      data: {
        name,
        code: code || null,
        companyId: user.companyId,
      },
    })

    return NextResponse.json({
      success: true,
      data: costCenter,
    })
  } catch (error: any) {
    console.error("Error creating cost center:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

