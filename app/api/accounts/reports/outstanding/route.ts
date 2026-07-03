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
    const type = searchParams.get("type") || "all" // "debtors", "creditors", "all"

    // Get account heads for debtors (Sundry Debtors) and creditors (Sundry Creditors)
    const debtorHeads = await prisma.accountHead.findMany({
      where: {
        companyId: user.companyId,
        isActive: true,
        accountGroup: {
          name: {
            contains: "Sundry Debtors",
          },
        },
      },
      include: {
        accountGroup: true,
        ledger: true,
      },
    })

    const creditorHeads = await prisma.accountHead.findMany({
      where: {
        companyId: user.companyId,
        isActive: true,
        accountGroup: {
          name: {
            contains: "Sundry Creditors",
          },
        },
      },
      include: {
        accountGroup: true,
        ledger: true,
      },
    })

    const getOutstanding = async (accountHeads: any[]) => {
      return Promise.all(
        accountHeads.map(async (head) => {
          // Get all voucher entries for this account head
          const entries = await prisma.voucherEntry.findMany({
            where: {
              accountHeadId: head.id,
              voucher: {
                companyId: user.companyId,
                status: "approved",
              },
            },
            include: {
              voucher: {
                select: {
                  id: true,
                  voucherNumber: true,
                  date: true,
                  voucherType: true,
                  narration: true,
                },
              },
            },
            orderBy: {
              voucher: {
                date: "desc",
              },
            },
          })

          let balance = Number(head.openingBalance)
          if (head.openingBalanceType === "credit") {
            balance = -balance
          }

          entries.forEach((entry) => {
            if (entry.entryType === "debit") {
              balance += Number(entry.amount)
            } else {
              balance -= Number(entry.amount)
            }
          })

          return {
            accountHead: {
              id: head.id,
              name: head.name,
              code: head.code,
            },
            balance: Math.abs(balance),
            balanceType: balance >= 0 ? "debit" : "credit",
            lastTransactionDate: entries[0]?.voucher?.date || null,
            transactionCount: entries.length,
          }
        })
      )
    }

    let debtors: any[] = []
    let creditors: any[] = []

    if (type === "debtors" || type === "all") {
      debtors = await getOutstanding(debtorHeads)
      debtors = debtors.filter((d) => d.balance > 0 && d.balanceType === "debit")
    }

    if (type === "creditors" || type === "all") {
      creditors = await getOutstanding(creditorHeads)
      creditors = creditors.filter((c) => c.balance > 0 && c.balanceType === "credit")
    }

    const totalDebtors = debtors.reduce((sum, d) => sum + d.balance, 0)
    const totalCreditors = creditors.reduce((sum, c) => sum + c.balance, 0)

    return NextResponse.json({
      success: true,
      data: {
        debtors,
        creditors,
        summary: {
          totalDebtors,
          totalCreditors,
          netOutstanding: totalDebtors - totalCreditors,
        },
      },
    })
  } catch (error: any) {
    console.error("Error generating outstanding report:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

