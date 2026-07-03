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
    const asOnDate = searchParams.get("asOnDate")

    // Default to current date if not provided
    const date = asOnDate ? new Date(asOnDate) : new Date()

    // Get assets account groups
    const assetGroups = await prisma.accountGroup.findMany({
      where: {
        companyId: user.companyId,
        type: "assets",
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

    // Get liabilities account groups
    const liabilityGroups = await prisma.accountGroup.findMany({
      where: {
        companyId: user.companyId,
        type: "liabilities",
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

    // Get capital account groups
    const capitalGroups = await prisma.accountGroup.findMany({
      where: {
        companyId: user.companyId,
        type: "capital",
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

    // Calculate group balance
    const calculateGroupBalance = async (group: any) => {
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

        // Get voucher entries up to date
        const entries = await prisma.voucherEntry.findMany({
          where: {
            accountHeadId: head.id,
            voucher: {
              companyId: user.companyId,
              status: { not: "cancelled" },
              date: {
                lte: date,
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

        // For assets: debit balance is positive
        // For liabilities/capital: credit balance is positive
        const amount =
          group.type === "assets" ? balance : -balance

        if (Math.abs(amount) > 0.01) {
          headDetails.push({
            accountHeadId: head.id,
            accountHeadName: head.name,
            accountHeadCode: head.code,
            amount: Math.abs(amount),
            balanceType: amount >= 0 ? "debit" : "credit",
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

    const assetData = await Promise.all(assetGroups.map(calculateGroupBalance))
    const liabilityData = await Promise.all(liabilityGroups.map(calculateGroupBalance))
    const capitalData = await Promise.all(capitalGroups.map(calculateGroupBalance))

    const totalAssets = assetData.reduce((sum, g) => sum + g.total, 0)
    const totalLiabilities = liabilityData.reduce((sum, g) => sum + g.total, 0)
    const totalCapital = capitalData.reduce((sum, g) => sum + g.total, 0)
    const totalLiabilitiesAndCapital = totalLiabilities + totalCapital

    // Calculate profit/loss from income and expenses
    const incomeExpenseGroups = await prisma.accountGroup.findMany({
      where: {
        companyId: user.companyId,
        type: { in: ["income", "expenses"] },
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

    let profitLoss = 0
    for (const group of incomeExpenseGroups) {
      for (const head of group.accountHeads) {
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

        const entries = await prisma.voucherEntry.findMany({
          where: {
            accountHeadId: head.id,
            voucher: {
              companyId: user.companyId,
              status: { not: "cancelled" },
              date: {
                lte: date,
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

        // Income: credit increases, Expenses: debit increases
        if (group.type === "income") {
          profitLoss += -balance // Credit balance is income
        } else {
          profitLoss -= balance // Debit balance is expense
        }
      }
    }

    // Add profit/loss to capital
    const adjustedCapital = totalCapital + profitLoss
    const adjustedLiabilitiesAndCapital = totalLiabilities + adjustedCapital

    return NextResponse.json({
      success: true,
      data: {
        asOnDate: date.toISOString(),
        assets: {
          groups: assetData,
          total: totalAssets,
        },
        liabilities: {
          groups: liabilityData,
          total: totalLiabilities,
        },
        capital: {
          groups: capitalData,
          total: totalCapital,
        },
        profitLoss,
        adjustedCapital,
        totalLiabilitiesAndCapital: adjustedLiabilitiesAndCapital,
        isBalanced: Math.abs(totalAssets - adjustedLiabilitiesAndCapital) < 0.01,
      },
    })
  } catch (error) {
    console.error("Error generating balance sheet:", error)
    return NextResponse.json(
      { success: false, error: "Failed to generate balance sheet" },
      { status: 500 }
    )
  }
}

