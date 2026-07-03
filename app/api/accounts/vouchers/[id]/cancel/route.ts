import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const voucher = await prisma.voucher.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!voucher) {
      return NextResponse.json(
        { success: false, error: "Voucher not found" },
        { status: 404 }
      )
    }

    // Can only cancel approved vouchers
    if (voucher.status !== "approved") {
      return NextResponse.json(
        { success: false, error: `Can only cancel approved vouchers. Current status: ${voucher.status}` },
        { status: 400 }
      )
    }

    // Update voucher status
    const updated = await prisma.voucher.update({
      where: {
        id,
      },
      data: {
        status: "cancelled",
      },
      include: {
        creator: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        approver: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        entries: {
          include: {
            accountHead: {
              select: {
                id: true,
                name: true,
                code: true,
                accountType: true,
              },
            },
          },
        },
      },
    })

    return NextResponse.json({
      success: true,
      data: updated,
      message: "Voucher cancelled successfully",
    })
  } catch (error) {
    console.error("Error cancelling voucher:", error)
    return NextResponse.json(
      { success: false, error: "Failed to cancel voucher" },
      { status: 500 }
    )
  }
}

