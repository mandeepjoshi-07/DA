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
    const type = searchParams.get("type") || "debtors" // "debtors" or "creditors"
    const asOnDate = searchParams.get("asOnDate")

    const reportDate = asOnDate ? new Date(asOnDate) : new Date()

    // Get account heads
    const accountGroupName = type === "debtors" ? "Sundry Debtors" : "Sundry Creditors"
    const accountHeads = await prisma.accountHead.findMany({
      where: {
        companyId: user.companyId,
        isActive: true,
        accountGroup: {
          name: {
            contains: accountGroupName,
          },
        },
      },
      include: {
        accountGroup: true,
      },
    })

    const ageingReport = await Promise.all(
      accountHeads.map(async (head) => {
        // Get all transactions up to report date
        const entries = await prisma.voucherEntry.findMany({
          where: {
            accountHeadId: head.id,
            voucher: {
              companyId: user.companyId,
              status: "approved",
              date: {
                lte: reportDate,
              },
            },
          },
          include: {
            voucher: {
              select: {
                id: true,
                voucherNumber: true,
                date: true,
                voucherType: true,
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

        if (Math.abs(balance) < 0.01) {
          return null // Skip zero balance
        }

        // Calculate ageing buckets
        const now = reportDate.getTime()
        let current = 0
        let days30 = 0
        let days60 = 0
        let days90 = 0
        let days90Plus = 0

        entries.forEach((entry) => {
          const entryDate = entry.voucher.date.getTime()
          const daysDiff = Math.floor((now - entryDate) / (1000 * 60 * 60 * 24))
          const amount = Number(entry.amount)

          if (entry.entryType === "debit" && type === "debtors") {
            if (daysDiff <= 30) {
              current += amount
            } else if (daysDiff <= 60) {
              days30 += amount
            } else if (daysDiff <= 90) {
              days60 += amount
            } else {
              days90Plus += amount
            }
          } else if (entry.entryType === "credit" && type === "creditors") {
            if (daysDiff <= 30) {
              current += amount
            } else if (daysDiff <= 60) {
              days30 += amount
            } else if (daysDiff <= 90) {
              days60 += amount
            } else {
              days90Plus += amount
            }
          }
        })

        return {
          accountHead: {
            id: head.id,
            name: head.name,
            code: head.code,
          },
          totalOutstanding: Math.abs(balance),
          ageing: {
            current: Math.min(current, Math.abs(balance)),
            days30: Math.min(days30, Math.max(0, Math.abs(balance) - current)),
            days60: Math.min(days60, Math.max(0, Math.abs(balance) - current - days30)),
            days90: Math.min(days90, Math.max(0, Math.abs(balance) - current - days30 - days60)),
            days90Plus: Math.max(0, Math.abs(balance) - current - days30 - days60 - days90),
          },
          lastTransactionDate: entries[0]?.voucher?.date || null,
        }
      })
    )

    const filteredReport = ageingReport.filter((item) => item !== null)

    const totals = filteredReport.reduce(
      (acc, item) => {
        if (!item) return acc
        acc.total += item.totalOutstanding
        acc.current += item.ageing.current
        acc.days30 += item.ageing.days30
        acc.days60 += item.ageing.days60
        acc.days90 += item.ageing.days90
        acc.days90Plus += item.ageing.days90Plus
        return acc
      },
      {
        total: 0,
        current: 0,
        days30: 0,
        days60: 0,
        days90: 0,
        days90Plus: 0,
      }
    )

    return NextResponse.json({
      success: true,
      data: {
        type,
        asOnDate: reportDate.toISOString(),
        ageingReport: filteredReport,
        totals,
      },
    })
  } catch (error: any) {
    console.error("Error generating ageing report:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

