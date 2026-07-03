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
    const fromDate = searchParams.get("fromDate")
    const toDate = searchParams.get("toDate")

    // Default to current date if not provided
    const endDate = toDate ? new Date(toDate) : new Date()
    const startDate = fromDate ? new Date(fromDate) : new Date(new Date().getFullYear(), 0, 1) // Start of year

    // Get all account heads with their ledgers
    const accountHeads = await prisma.accountHead.findMany({
      where: {
        companyId: user.companyId,
        isActive: true,
      },
      include: {
        accountGroup: {
          select: {
            id: true,
            name: true,
            type: true,
          },
        },
        ledger: true,
      },
      orderBy: {
        accountGroup: {
          name: "asc",
        },
      },
    })

    // Calculate balances for each account head
    const trialBalanceEntries = await Promise.all(
      accountHeads.map(async (head) => {
        // Get opening balance
        let openingBalance = parseFloat(head.openingBalance.toString())
        if (head.openingBalanceType === "credit") {
          openingBalance = -openingBalance
        }

        // Get ledger opening balance if exists
        if (head.ledger) {
          let ledgerOpening = parseFloat(head.ledger.openingBalance.toString())
          if (head.ledger.openingBalanceType === "credit") {
            ledgerOpening = -ledgerOpening
          }
          openingBalance += ledgerOpening
        }

        // Get all voucher entries up to the date
        const entries = await prisma.voucherEntry.findMany({
          where: {
            accountHeadId: head.id,
            voucher: {
              companyId: user.companyId,
              status: { not: "cancelled" },
              date: {
                lte: endDate,
                ...(fromDate ? { gte: startDate } : {}),
              },
            },
          },
          select: {
            entryType: true,
            amount: true,
          },
        })

        // Calculate current balance
        let balance = openingBalance
        let totalDebit = 0
        let totalCredit = 0

        entries.forEach((entry) => {
          const amount = parseFloat(entry.amount.toString())
          if (entry.entryType === "debit") {
            balance += amount
            totalDebit += amount
          } else {
            balance -= amount
            totalCredit += amount
          }
        })

        return {
          accountHeadId: head.id,
          accountHeadName: head.name,
          accountHeadCode: head.code,
          accountGroupName: head.accountGroup.name,
          accountGroupType: head.accountGroup.type,
          openingBalance: openingBalance,
          debit: totalDebit,
          credit: totalCredit,
          closingBalance: balance,
          balanceType: balance >= 0 ? "debit" : "credit",
        }
      })
    )

    // Filter out zero balances (optional - can be made configurable)
    const nonZeroEntries = trialBalanceEntries.filter(
      (entry) => Math.abs(entry.closingBalance) > 0.01
    )

    // Calculate totals
    const totals = {
      openingDebit: trialBalanceEntries
        .filter((e) => e.openingBalance >= 0)
        .reduce((sum, e) => sum + e.openingBalance, 0),
      openingCredit: Math.abs(
        trialBalanceEntries
          .filter((e) => e.openingBalance < 0)
          .reduce((sum, e) => sum + e.openingBalance, 0)
      ),
      debit: trialBalanceEntries.reduce((sum, e) => sum + e.debit, 0),
      credit: trialBalanceEntries.reduce((sum, e) => sum + e.credit, 0),
      closingDebit: trialBalanceEntries
        .filter((e) => e.closingBalance >= 0)
        .reduce((sum, e) => sum + e.closingBalance, 0),
      closingCredit: Math.abs(
        trialBalanceEntries
          .filter((e) => e.closingBalance < 0)
          .reduce((sum, e) => sum + e.closingBalance, 0)
      ),
    }

    return NextResponse.json({
      success: true,
      data: {
        fromDate: startDate.toISOString(),
        toDate: endDate.toISOString(),
        entries: nonZeroEntries,
        totals,
        isBalanced: Math.abs(totals.closingDebit - totals.closingCredit) < 0.01,
      },
    })
  } catch (error) {
    console.error("Error generating trial balance:", error)
    return NextResponse.json(
      { success: false, error: "Failed to generate trial balance" },
      { status: 500 }
    )
  }
}

