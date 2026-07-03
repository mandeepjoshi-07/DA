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

    // Default to current month if not provided
    const endDate = toDate ? new Date(toDate) : new Date()
    const startDate = fromDate
      ? new Date(fromDate)
      : new Date(new Date().getFullYear(), new Date().getMonth(), 1) // Start of month

    // Get income account groups
    const incomeGroups = await prisma.accountGroup.findMany({
      where: {
        companyId: user.companyId,
        type: "income",
      },
      include: {
        accountHeads: {
          where: {
            isActive: true,
          },
          include: {
            ledger: true,
          },
        },
      },
    })

    // Get expense account groups
    const expenseGroups = await prisma.accountGroup.findMany({
      where: {
        companyId: user.companyId,
        type: "expenses",
      },
      include: {
        accountHeads: {
          where: {
            isActive: true,
          },
          include: {
            ledger: true,
          },
        },
      },
    })

    // Calculate income
    const calculateGroupTotal = async (group: any) => {
      let groupTotal = 0
      const headDetails: any[] = []

      for (const head of group.accountHeads) {
        // Get opening balance
        let openingBalance = parseFloat(head.openingBalance.toString())
        if (head.openingBalanceType === "credit") {
          openingBalance = -openingBalance
        }

        if (head.ledger) {
          let ledgerOpening = parseFloat(head.ledger.openingBalance.toString())
          if (head.ledger.openingBalanceType === "credit") {
            ledgerOpening = -ledgerOpening
          }
          openingBalance += ledgerOpening
        }

        // Get voucher entries
        const entries = await prisma.voucherEntry.findMany({
          where: {
            accountHeadId: head.id,
            voucher: {
              companyId: user.companyId,
              status: { not: "cancelled" },
              date: {
                gte: startDate,
                lte: endDate,
              },
            },
          },
          select: {
            entryType: true,
            amount: true,
          },
        })

        let balance = openingBalance
        entries.forEach((entry) => {
          const amount = parseFloat(entry.amount.toString())
          if (entry.entryType === "debit") {
            balance += amount
          } else {
            balance -= amount
          }
        })

        // For income: credit increases, debit decreases
        // For expenses: debit increases, credit decreases
        const amount = group.type === "income" ? -balance : balance
        if (Math.abs(amount) > 0.01) {
          headDetails.push({
            accountHeadId: head.id,
            accountHeadName: head.name,
            accountHeadCode: head.code,
            amount: Math.abs(amount),
          })
          groupTotal += Math.abs(amount)
        }
      }

      return {
        groupId: group.id,
        groupName: group.name,
        groupCode: group.code,
        total: groupTotal,
        heads: headDetails,
      }
    }

    const incomeData = await Promise.all(incomeGroups.map(calculateGroupTotal))
    const expenseData = await Promise.all(expenseGroups.map(calculateGroupTotal))

    const totalIncome = incomeData.reduce((sum, g) => sum + g.total, 0)
    const totalExpenses = expenseData.reduce((sum, g) => sum + g.total, 0)
    const grossProfit = totalIncome - totalExpenses
    const netProfit = grossProfit // Can be extended for other income/expenses

    return NextResponse.json({
      success: true,
      data: {
        fromDate: startDate.toISOString(),
        toDate: endDate.toISOString(),
        income: {
          groups: incomeData,
          total: totalIncome,
        },
        expenses: {
          groups: expenseData,
          total: totalExpenses,
        },
        grossProfit,
        netProfit,
      },
    })
  } catch (error) {
    console.error("Error generating profit & loss statement:", error)
    return NextResponse.json(
      { success: false, error: "Failed to generate profit & loss statement" },
      { status: 500 }
    )
  }
}

