import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const { searchParams } = new URL(request.url)
    const fromDate = searchParams.get("fromDate")
    const toDate = searchParams.get("toDate")
    const isReconciled = searchParams.get("isReconciled")
    const type = searchParams.get("type")

    // Verify bank account belongs to company
    const bankAccount = await prisma.bankAccount.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!bankAccount) {
      return NextResponse.json(
        { success: false, error: "Bank account not found" },
        { status: 404 }
      )
    }

    const where: any = {
      bankAccountId: id,
      companyId: user.companyId,
    }

    if (fromDate || toDate) {
      where.transactionDate = {}
      if (fromDate) {
        where.transactionDate.gte = new Date(fromDate)
      }
      if (toDate) {
        where.transactionDate.lte = new Date(toDate)
      }
    }

    if (isReconciled !== null) {
      where.isReconciled = isReconciled === "true"
    }

    if (type) {
      where.type = type
    }

    const transactions = await prisma.bankTransaction.findMany({
      where,
      include: {
        voucher: {
          select: {
            id: true,
            voucherNumber: true,
            voucherType: true,
            date: true,
          },
        },
      },
      orderBy: {
        transactionDate: "desc",
      },
    })

    return NextResponse.json({
      success: true,
      data: transactions,
    })
  } catch (error: any) {
    console.error("Error fetching bank transactions:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const { action, ...data } = body

    // Verify bank account belongs to company
    const bankAccount = await prisma.bankAccount.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!bankAccount) {
      return NextResponse.json(
        { success: false, error: "Bank account not found" },
        { status: 404 }
      )
    }

    if (action === "create") {
      const { transactionDate, description, amount, type, referenceNo, voucherId } = data

      if (!transactionDate || !description || !amount || !type) {
        return NextResponse.json(
          { success: false, error: "Missing required fields" },
          { status: 400 }
        )
      }

      // If voucherId provided, verify it exists
      if (voucherId) {
        const voucher = await prisma.voucher.findFirst({
          where: {
            id: voucherId,
            companyId: user.companyId,
          },
        })
        if (!voucher) {
          return NextResponse.json(
            { success: false, error: "Voucher not found" },
            { status: 404 }
          )
        }
      }

      const transaction = await prisma.bankTransaction.create({
        data: {
          bankAccountId: id,
          transactionDate: new Date(transactionDate),
          description,
          amount: parseFloat(amount),
          type,
          referenceNo: referenceNo || null,
          voucherId: voucherId || null,
          companyId: user.companyId,
        },
        include: {
          voucher: {
            select: {
              id: true,
              voucherNumber: true,
              voucherType: true,
              date: true,
            },
          },
        },
      })

      return NextResponse.json({
        success: true,
        data: transaction,
      })
    } else if (action === "import") {
      // Import bank statement (array of transactions)
      const { transactions: transactionsData } = data

      if (!Array.isArray(transactionsData) || transactionsData.length === 0) {
        return NextResponse.json(
          { success: false, error: "Invalid transactions data" },
          { status: 400 }
        )
      }

      const createdTransactions = await Promise.all(
        transactionsData.map(async (txn: any) => {
          return prisma.bankTransaction.create({
            data: {
              bankAccountId: id,
              transactionDate: new Date(txn.transactionDate || txn.date),
              description: txn.description || txn.narration || "",
              amount: parseFloat(txn.amount),
              type: txn.type || (parseFloat(txn.amount) >= 0 ? "credit" : "debit"),
              referenceNo: txn.referenceNo || txn.reference || null,
              balance: txn.balance ? parseFloat(txn.balance) : null,
              companyId: user.companyId,
            },
          })
        })
      )

      return NextResponse.json({
        success: true,
        data: createdTransactions,
        message: `Imported ${createdTransactions.length} transactions`,
      })
    }

    return NextResponse.json(
      { success: false, error: "Invalid action" },
      { status: 400 }
    )
  } catch (error: any) {
    console.error("Error creating/importing bank transactions:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

