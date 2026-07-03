import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const page   = Math.max(1, Number(searchParams.get("page") || "1"))
    const limit  = Math.min(Number(searchParams.get("limit") || "20"), 100)
    const event  = searchParams.get("event") || undefined
    const search = searchParams.get("search") || undefined

    const where: any = { companyId: user.companyId! }
    if (event) where.event = event
    if (search) {
      where.OR = [
        { performedByName: { contains: search } },
        { note: { contains: search } },
        { amc: { contractNo: { contains: search } } },
        { amc: { contactPerson: { contains: search } } },
        { amc: { clientCompanyName: { contains: search } } },
      ]
    }

    const [entries, totalCount] = await Promise.all([
      prisma.amcHistory.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          amc: {
            select: {
              contractNo: true,
              contactPerson: true,
              clientCompanyName: true,
              client: { select: { name: true } },
            },
          },
        },
      }),
      prisma.amcHistory.count({ where }),
    ])

    return NextResponse.json({
      success: true,
      history: entries,
      pagination: {
        page, limit, totalCount,
        totalPages: Math.ceil(totalCount / limit),
        hasNext: page * limit < totalCount,
        hasPrev: page > 1,
      },
    })
  } catch (error) {
    console.error("Get AMC history error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
