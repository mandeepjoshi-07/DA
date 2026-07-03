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

    const startDate = fromDate ? new Date(fromDate) : new Date(new Date().setHours(0, 0, 0, 0))
    const endDate = toDate ? new Date(toDate) : new Date(new Date().setHours(23, 59, 59, 999))

    // Get cash account heads (typically under Current Assets)
    const cashAccountHeads = await prisma.accountHead.findMany({
      where: {
        companyId: user.companyId,
        isActive: true,
        accountGroup: {
          type: "assets",
          name: {
            contains: "Cash",
          },
        },
      },
      include: {
        accountGroup: true,
      },
    })

    if (cashAccountHeads.length === 0) {
      return NextResponse.json({
        success: true,
        data: {
          cashBook: [],
          summary: {
            openingBalance: 0,
            totalReceipts: 0,
            totalPayments: 0,
            closingBalance: 0,
          },
        },
      })
    }

    const accountHeadIds = cashAccountHeads.map((head) => head.id)

    // Get opening balance (before start date)
    const openingVouchers = await prisma.voucher.findMany({
      where: {
        companyId: user.companyId,
        date: {
          lt: startDate,
        },
        status: "approved",
        entries: {
          some: {
            accountHeadId: {
              in: accountHeadIds,
            },
          },
        },
      },
      include: {
        entries: {
          where: {
            accountHeadId: {
              in: accountHeadIds,
            },
          },
        },
      },
    })

    let openingBalance = 0
    cashAccountHeads.forEach((head) => {
      if (head.openingBalanceType === "debit") {
        openingBalance += Number(head.openingBalance)
      } else {
        openingBalance -= Number(head.openingBalance)
      }
    })

    openingVouchers.forEach((voucher) => {
      voucher.entries.forEach((entry) => {
        if (entry.entryType === "debit") {
          openingBalance += Number(entry.amount)
        } else {
          openingBalance -= Number(entry.amount)
        }
      })
    })

    // Get transactions in date range
    const vouchers = await prisma.voucher.findMany({
      where: {
        companyId: user.companyId,
        date: {
          gte: startDate,
          lte: endDate,
        },
        status: "approved",
        entries: {
          some: {
            accountHeadId: {
              in: accountHeadIds,
            },
          },
        },
      },
      include: {
        entries: {
          where: {
            accountHeadId: {
              in: accountHeadIds,
            },
          },
          include: {
            accountHead: {
              select: {
                id: true,
                name: true,
                code: true,
              },
            },
          },
        },
      },
      orderBy: {
        date: "asc",
      },
    })

    let totalReceipts = 0
    let totalPayments = 0
    let runningBalance = openingBalance

    const cashBook = vouchers.map((voucher) => {
      let receipt = 0
      let payment = 0

      voucher.entries.forEach((entry) => {
        if (entry.entryType === "debit") {
          receipt += Number(entry.amount)
          runningBalance += Number(entry.amount)
        } else {
          payment += Number(entry.amount)
          runningBalance -= Number(entry.amount)
        }
      })

      totalReceipts += receipt
      totalPayments += payment

      return {
        date: voucher.date,
        voucherNumber: voucher.voucherNumber,
        voucherType: voucher.voucherType,
        narration: voucher.narration,
        receipt,
        payment,
        balance: runningBalance,
      }
    })

    return NextResponse.json({
      success: true,
      data: {
        cashBook,
        summary: {
          openingBalance,
          totalReceipts,
          totalPayments,
          closingBalance: runningBalance,
        },
        dateRange: {
          from: startDate.toISOString(),
          to: endDate.toISOString(),
        },
      },
    })
  } catch (error: any) {
    console.error("Error generating cash book:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

