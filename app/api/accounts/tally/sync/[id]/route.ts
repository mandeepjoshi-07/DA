import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const sync = await prisma.tallySync.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
      include: {
        connection: {
          select: {
            id: true,
            connectionName: true,
            connectionType: true,
          },
        },
      },
    })

    if (!sync) {
      return NextResponse.json(
        { success: false, error: "Sync not found" },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      data: sync,
    })
  } catch (error) {
    console.error("Error fetching sync status:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch sync status" },
      { status: 500 }
    )
  }
}

