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

    const ledger = await prisma.ledger.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
      include: {
        accountHead: {
          include: {
            accountGroup: {
              select: {
                id: true,
                name: true,
                code: true,
                type: true,
              },
            },
          },
        },
      },
    })

    if (!ledger) {
      return NextResponse.json(
        { success: false, error: "Ledger not found" },
        { status: 404 }
      )
    }

    // Calculate current balance
    const entries = await prisma.voucherEntry.findMany({
      where: {
        accountHeadId: ledger.accountHeadId,
        voucher: {
          companyId: user.companyId,
          status: { not: "cancelled" },
        },
      },
      select: {
        entryType: true,
        amount: true,
      },
    })

    let balance = parseFloat(ledger.openingBalance.toString())
    if (ledger.openingBalanceType === "credit") {
      balance = -balance
    }

    entries.forEach((entry) => {
      if (entry.entryType === "debit") {
        balance += parseFloat(entry.amount.toString())
      } else {
        balance -= parseFloat(entry.amount.toString())
      }
    })

    return NextResponse.json({
      success: true,
      data: {
        ...ledger,
        currentBalance: balance,
        balanceType: balance >= 0 ? "debit" : "credit",
      },
    })
  } catch (error) {
    console.error("Error fetching ledger:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch ledger" },
      { status: 500 }
    )
  }
}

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

    const body = await request.json()
    const { action, openingBalance, openingBalanceType, isActive } = body

    // Only update action is supported for ledgers
    if (action && action !== "update") {
      return NextResponse.json(
        { success: false, error: "Invalid action. Use 'update'" },
        { status: 400 }
      )
    }

    // Check if ledger exists
    const existing = await prisma.ledger.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Ledger not found" },
        { status: 404 }
      )
    }

    // Validate opening balance type if provided
    if (openingBalanceType) {
      const validBalanceTypes = ["debit", "credit"]
      if (!validBalanceTypes.includes(openingBalanceType)) {
        return NextResponse.json(
          { success: false, error: "Invalid opening balance type" },
          { status: 400 }
        )
      }
    }

    const updateData: any = {}
    if (openingBalance !== undefined) updateData.openingBalance = parseFloat(openingBalance)
    if (openingBalanceType !== undefined) updateData.openingBalanceType = openingBalanceType
    if (isActive !== undefined) updateData.isActive = isActive

    const ledger = await prisma.ledger.update({
      where: {
        id,
      },
      data: updateData,
      include: {
        accountHead: {
          include: {
            accountGroup: {
              select: {
                id: true,
                name: true,
                code: true,
                type: true,
              },
            },
          },
        },
      },
    })

    return NextResponse.json({
      success: true,
      data: ledger,
    })
  } catch (error) {
    console.error("Error updating ledger:", error)
    return NextResponse.json(
      { success: false, error: "Failed to update ledger" },
      { status: 500 }
    )
  }
}

