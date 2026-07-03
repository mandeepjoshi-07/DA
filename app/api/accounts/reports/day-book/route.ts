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

    const vouchers = await prisma.voucher.findMany({
      where: {
        companyId: user.companyId,
        date: {
          gte: startDate,
          lte: endDate,
        },
      },
      include: {
        entries: {
          include: {
            accountHead: {
              select: {
                id: true,
                name: true,
                code: true,
                accountGroup: {
                  select: {
                    id: true,
                    name: true,
                    type: true,
                  },
                },
              },
            },
          },
        },
        creator: {
          select: {
            firstName: true,
            lastName: true,
          },
        },
      },
      orderBy: {
        date: "asc",
      },
    })

    // Group by date
    const dayBook: Record<string, any[]> = {}
    vouchers.forEach((voucher) => {
      const dateKey = voucher.date.toISOString().split("T")[0]
      if (!dayBook[dateKey]) {
        dayBook[dateKey] = []
      }
      dayBook[dateKey].push(voucher)
    })

    // Calculate totals
    let totalDebit = 0
    let totalCredit = 0
    vouchers.forEach((voucher) => {
      voucher.entries.forEach((entry) => {
        if (entry.entryType === "debit") {
          totalDebit += Number(entry.amount)
        } else {
          totalCredit += Number(entry.amount)
        }
      })
    })

    return NextResponse.json({
      success: true,
      data: {
        dayBook,
        summary: {
          totalVouchers: vouchers.length,
          totalDebit,
          totalCredit,
          difference: totalDebit - totalCredit,
        },
        dateRange: {
          from: startDate.toISOString(),
          to: endDate.toISOString(),
        },
      },
    })
  } catch (error: any) {
    console.error("Error generating day book:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

