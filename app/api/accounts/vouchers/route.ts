import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

// Helper function to generate voucher number
async function generateVoucherNumber(
  voucherType: string,
  companyId: string
): Promise<string> {
  const prefix = voucherType.toUpperCase().substring(0, 3) // PAY, REC, JOU, etc.
  const today = new Date()
  const year = today.getFullYear()

  // Get count of vouchers of this type for this year
  const count = await prisma.voucher.count({
    where: {
      companyId,
      voucherType,
      date: {
        gte: new Date(`${year}-01-01`),
        lt: new Date(`${year + 1}-01-01`),
      },
    },
  })

  const sequence = String(count + 1).padStart(4, "0")
  return `${prefix}-${year}-${sequence}`
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const voucherType = searchParams.get("voucherType")
    const status = searchParams.get("status")
    const fromDate = searchParams.get("fromDate")
    const toDate = searchParams.get("fromDate")
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "50")
    const skip = (page - 1) * limit

    const where: any = {
      companyId: user.companyId,
    }

    if (voucherType) {
      where.voucherType = voucherType
    }

    if (status) {
      where.status = status
    }

    if (fromDate || toDate) {
      where.date = {}
      if (fromDate) where.date.gte = new Date(fromDate)
      if (toDate) where.date.lte = new Date(toDate)
    }

    const [vouchers, totalCount] = await Promise.all([
      prisma.voucher.findMany({
        where,
        include: {
          creator: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          approver: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          entries: {
            include: {
              accountHead: {
                select: {
                  id: true,
                  name: true,
                  code: true,
                  accountType: true,
                },
              },
            },
          },
          _count: {
            select: {
              entries: true,
            },
          },
        },
        orderBy: {
          date: "desc",
        },
        skip,
        take: limit,
      }),
      prisma.voucher.count({ where }),
    ])

    return NextResponse.json({
      success: true,
      data: vouchers,
      pagination: {
        page,
        limit,
        total: totalCount,
        totalPages: Math.ceil(totalCount / limit),
      },
    })
  } catch (error) {
    console.error("Error fetching vouchers:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch vouchers" },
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
    const {
      voucherType,
      date,
      referenceNo,
      narration,
      entries,
    } = body

    // Validation
    if (!voucherType || !date || !entries || !Array.isArray(entries)) {
      return NextResponse.json(
        { success: false, error: "Voucher type, date, and entries are required" },
        { status: 400 }
      )
    }

    // Validate voucher type
    const validTypes = ["payment", "receipt", "journal", "contra", "sales", "purchase"]
    if (!validTypes.includes(voucherType)) {
      return NextResponse.json(
        { success: false, error: "Invalid voucher type" },
        { status: 400 }
      )
    }

    // Validate entries
    if (entries.length < 2) {
      return NextResponse.json(
        { success: false, error: "At least 2 entries are required" },
        { status: 400 }
      )
    }

    // Validate debit = credit
    let totalDebit = 0
    let totalCredit = 0

    for (const entry of entries) {
      if (!entry.accountHeadId || !entry.entryType || !entry.amount) {
        return NextResponse.json(
          { success: false, error: "Each entry must have accountHeadId, entryType, and amount" },
          { status: 400 }
        )
      }

      // Validate entry type
      if (!["debit", "credit"].includes(entry.entryType)) {
        return NextResponse.json(
          { success: false, error: "Entry type must be 'debit' or 'credit'" },
          { status: 400 }
        )
      }

      // Validate account head exists and belongs to company
      const accountHead = await prisma.accountHead.findFirst({
        where: {
          id: entry.accountHeadId,
          companyId: user.companyId,
          isActive: true,
        },
      })

      if (!accountHead) {
        return NextResponse.json(
          { success: false, error: `Account head ${entry.accountHeadId} not found or inactive` },
          { status: 400 }
        )
      }

      const amount = parseFloat(entry.amount)
      if (isNaN(amount) || amount <= 0) {
        return NextResponse.json(
          { success: false, error: "Amount must be a positive number" },
          { status: 400 }
        )
      }

      if (entry.entryType === "debit") {
        totalDebit += amount
      } else {
        totalCredit += amount
      }
    }

    if (Math.abs(totalDebit - totalCredit) > 0.01) {
      return NextResponse.json(
        { success: false, error: `Debit (${totalDebit}) and Credit (${totalCredit}) must be equal` },
        { status: 400 }
      )
    }

    // Generate voucher number
    const voucherNumber = await generateVoucherNumber(voucherType, user.companyId)

    // Create voucher with entries
    const voucher = await prisma.voucher.create({
      data: {
        voucherNumber,
        voucherType,
        date: new Date(date),
        referenceNo: referenceNo || null,
        narration: narration || null,
        totalAmount: totalDebit,
        companyId: user.companyId,
        createdById: user.id,
        status: "draft",
        entries: {
          create: entries.map((entry: any) => ({
            accountHeadId: entry.accountHeadId,
            entryType: entry.entryType,
            amount: parseFloat(entry.amount),
            narration: entry.narration || null,
          })),
        },
      },
      include: {
        creator: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        entries: {
          include: {
            accountHead: {
              select: {
                id: true,
                name: true,
                code: true,
                accountType: true,
              },
            },
          },
        },
      },
    })

    return NextResponse.json({
      success: true,
      data: voucher,
    }, { status: 201 })
  } catch (error) {
    console.error("Error creating voucher:", error)
    return NextResponse.json(
      { success: false, error: "Failed to create voucher" },
      { status: 500 }
    )
  }
}

