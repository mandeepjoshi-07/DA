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

    const { searchParams } = new URL(request.url)
    const fromDate = searchParams.get("fromDate")
    const toDate = searchParams.get("toDate")
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "50")
    const skip = (page - 1) * limit

    // Get ledger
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

    // Build date filter
    const dateFilter: any = {}
    if (fromDate) {
      dateFilter.gte = new Date(fromDate)
    }
    if (toDate) {
      dateFilter.lte = new Date(toDate)
    }

    // Get voucher entries
    const where: any = {
      accountHeadId: ledger.accountHeadId,
      voucher: {
        companyId: user.companyId,
        status: { not: "cancelled" },
      },
    }

    if (fromDate || toDate) {
      where.voucher.date = dateFilter
    }

    const [entries, totalCount] = await Promise.all([
      prisma.voucherEntry.findMany({
        where,
        include: {
          voucher: {
            select: {
              id: true,
              voucherNumber: true,
              voucherType: true,
              date: true,
              narration: true,
              referenceNo: true,
            },
          },
        },
        orderBy: {
          voucher: {
            date: "desc",
          },
        },
        skip,
        take: limit,
      }),
      prisma.voucherEntry.count({ where }),
    ])

    // Calculate opening balance (before fromDate if provided)
    // Start with account head opening balance
    let openingBalance = parseFloat(ledger.accountHead.openingBalance.toString())
    if (ledger.accountHead.openingBalanceType === "credit") {
      openingBalance = -openingBalance
    }

    // Add ledger opening balance
    let ledgerOpening = parseFloat(ledger.openingBalance.toString())
    if (ledger.openingBalanceType === "credit") {
      ledgerOpening = -ledgerOpening
    }
    openingBalance += ledgerOpening

    // Add all transactions before fromDate (if date filter is applied)
    if (fromDate) {
      const previousEntries = await prisma.voucherEntry.findMany({
        where: {
          accountHeadId: ledger.accountHeadId,
          voucher: {
            companyId: user.companyId,
            status: { not: "cancelled" },
            date: { lt: new Date(fromDate) },
          },
        },
        select: {
          entryType: true,
          amount: true,
        },
      })

      previousEntries.forEach((entry) => {
        if (entry.entryType === "debit") {
          openingBalance += parseFloat(entry.amount.toString())
        } else {
          openingBalance -= parseFloat(entry.amount.toString())
        }
      })
    }

    // Calculate running balance
    let runningBalance = openingBalance
    const statementEntries = entries.map((entry) => {
      const amount = parseFloat(entry.amount.toString())
      if (entry.entryType === "debit") {
        runningBalance += amount
      } else {
        runningBalance -= amount
      }

      return {
        id: entry.id,
        voucherId: entry.voucher.id,
        voucherNumber: entry.voucher.voucherNumber,
        voucherType: entry.voucher.voucherType,
        date: entry.voucher.date,
        narration: entry.narration || entry.voucher.narration,
        referenceNo: entry.voucher.referenceNo,
        entryType: entry.entryType,
        amount: entry.amount,
        balance: runningBalance,
        balanceType: runningBalance >= 0 ? "debit" : "credit",
      }
    })

    // Calculate closing balance
    const closingBalance = runningBalance

    return NextResponse.json({
      success: true,
      data: {
        ledger: {
          id: ledger.id,
          accountHead: ledger.accountHead,
          openingBalance: ledger.openingBalance,
          openingBalanceType: ledger.openingBalanceType,
        },
        openingBalance,
        closingBalance,
        entries: statementEntries,
        pagination: {
          page,
          limit,
          total: totalCount,
          totalPages: Math.ceil(totalCount / limit),
        },
      },
    })
  } catch (error) {
    console.error("Error fetching ledger statement:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch ledger statement" },
      { status: 500 }
    )
  }
}

