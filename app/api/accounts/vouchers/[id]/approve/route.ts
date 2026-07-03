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
      include: {
        entries: true,
      },
    })

    if (!voucher) {
      return NextResponse.json(
        { success: false, error: "Voucher not found" },
        { status: 404 }
      )
    }

    // Can only approve draft vouchers
    if (voucher.status !== "draft") {
      return NextResponse.json(
        { success: false, error: `Can only approve draft vouchers. Current status: ${voucher.status}` },
        { status: 400 }
      )
    }

    // Validate debit = credit
    let totalDebit = 0
    let totalCredit = 0

    voucher.entries.forEach((entry) => {
      const amount = parseFloat(entry.amount.toString())
      if (entry.entryType === "debit") {
        totalDebit += amount
      } else {
        totalCredit += amount
      }
    })

    if (Math.abs(totalDebit - totalCredit) > 0.01) {
      return NextResponse.json(
        { success: false, error: `Voucher is not balanced. Debit: ${totalDebit}, Credit: ${totalCredit}` },
        { status: 400 }
      )
    }

    // Update voucher status
    const updated = await prisma.voucher.update({
      where: {
        id,
      },
      data: {
        status: "approved",
        approvedById: user.id,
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
      message: "Voucher approved successfully",
    })
  } catch (error) {
    console.error("Error approving voucher:", error)
    return NextResponse.json(
      { success: false, error: "Failed to approve voucher" },
      { status: 500 }
    )
  }
}

