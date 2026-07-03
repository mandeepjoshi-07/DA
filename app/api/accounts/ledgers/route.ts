import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { Prisma } from "@prisma/client"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const isActive = searchParams.get("isActive")
    const search = searchParams.get("search") || ""

    const where: any = {
      companyId: user.companyId,
    }

    if (isActive !== null) {
      where.isActive = isActive === "true"
    }

    if (search) {
      where.accountHead = {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { code: { contains: search, mode: "insensitive" } },
        ],
      }
    }

    const ledgers = await prisma.ledger.findMany({
      where,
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
      orderBy: {
        accountHead: {
          name: "asc",
        },
      },
    })

    // Calculate current balance for each ledger
    const ledgersWithBalance = await Promise.all(
      ledgers.map(async (ledger) => {
        // Get all voucher entries for this account head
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

        // Calculate balance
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

        return {
          ...ledger,
          currentBalance: balance,
          balanceType: balance >= 0 ? "debit" : "credit",
        }
      })
    )

    return NextResponse.json({
      success: true,
      data: ledgersWithBalance,
    })
  } catch (error) {
    console.error("Error fetching ledgers:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch ledgers" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { accountHeadId, openingBalance, openingBalanceType } = body

    // Validation
    if (!accountHeadId) {
      return NextResponse.json(
        { success: false, error: "Account head ID is required" },
        { status: 400 }
      )
    }

    // Check if account head exists and belongs to company
    const accountHead = await prisma.accountHead.findFirst({
      where: {
        id: accountHeadId,
        companyId: user.companyId,
      },
    })

    if (!accountHead) {
      return NextResponse.json(
        { success: false, error: "Account head not found" },
        { status: 400 }
      )
    }

    // Check if ledger already exists for this account head
    const existingLedger = await prisma.ledger.findUnique({
      where: {
        accountHeadId,
      },
    })

    if (existingLedger) {
      return NextResponse.json(
        { success: false, error: "Ledger already exists for this account head" },
        { status: 400 }
      )
    }

    // Validate opening balance type
    const validBalanceTypes = ["debit", "credit"]
    const balanceType = openingBalanceType || "debit"
    if (openingBalanceType && !validBalanceTypes.includes(openingBalanceType)) {
      return NextResponse.json(
        { success: false, error: "Invalid opening balance type" },
        { status: 400 }
      )
    }

    const ledger = await prisma.ledger.create({
      data: {
        accountHeadId,
        companyId: user.companyId,
        openingBalance: openingBalance ? parseFloat(openingBalance) : 0,
        openingBalanceType: balanceType,
        isActive: true,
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

    return NextResponse.json({
      success: true,
      data: ledger,
    }, { status: 201 })
  } catch (error) {
    console.error("Error creating ledger:", error)
    return NextResponse.json(
      { success: false, error: "Failed to create ledger" },
      { status: 500 }
    )
  }
}

