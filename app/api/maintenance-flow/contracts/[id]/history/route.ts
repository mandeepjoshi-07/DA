import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const { searchParams } = new URL(request.url)
    const limit = Math.min(Number(searchParams.get("limit") || "50"), 100)
    const cursor = searchParams.get("cursor") || undefined

    // Verify the contract belongs to this company
    const contract = await prisma.machineContract.findFirst({
      where: { id, companyId: user.companyId },
      select: { id: true },
    })
    if (!contract) {
      return NextResponse.json({ success: false, error: "Contract not found" }, { status: 404 })
    }

    const entries = await prisma.maintenanceHistory.findMany({
      where: { machineContractId: id, companyId: user.companyId },
      orderBy: { createdAt: "desc" },
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    })

    const hasMore = entries.length > limit
    return NextResponse.json({
      success: true,
      history: entries.slice(0, limit),
      nextCursor: hasMore ? entries[limit - 1].id : null,
    })
  } catch (error) {
    console.error("Get contract history error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
