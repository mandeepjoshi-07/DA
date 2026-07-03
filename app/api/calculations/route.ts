import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const page = Number.parseInt(searchParams.get("page") || "1")
    const limit = Number.parseInt(searchParams.get("limit") || "10")
    const search = searchParams.get("search")
    const projectId = searchParams.get("projectId")

    const skip = (page - 1) * limit

    // Build where clause for calculations through ductProject relation
    const where: any = {
      ductProject: {
        companyId: user.companyId,
      },
    }

    if (search) {
      where.OR = [
        { ductProject: { name: { contains: search } } },
        { productName: { contains: search } },
      ]
    }

    if (projectId) {
      where.projectId = projectId
    }

    // Get calculations with pagination
    const [calculations, totalCount] = await Promise.all([
      prisma.ductCalculation.findMany({
        where,
        include: {
          ductProject: {
            select: {
              id: true,
              name: true,
              companyId: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.ductCalculation.count({ where }),
    ])

    const totalPages = Math.ceil(totalCount / limit)

    return NextResponse.json({
      success: true,
      data: {
        calculations,
        pagination: {
          page,
          limit,
          totalCount,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1,
        },
      },
    })
  } catch (error) {
    console.error("Get calculations error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}