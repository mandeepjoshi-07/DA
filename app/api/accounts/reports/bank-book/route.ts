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
    const bankAccountId = searchParams.get("bankAccountId")
    const fromDate = searchParams.get("fromDate")
    const toDate = searchParams.get("toDate")

    if (!bankAccountId) {
      return NextResponse.json(
        { success: false, error: "Bank account ID is required" },
        { status: 400 }
      )
    }

    const startDate = fromDate ? new Date(fromDate) : new Date(new Date().setHours(0, 0, 0, 0))
    const endDate = toDate ? new Date(toDate) : new Date(new Date().setHours(23, 59, 59, 999))

    // Get bank account
    const bankAccount = await prisma.bankAccount.findFirst({
      where: {
        id: bankAccountId,
        companyId: user.companyId,
      },
      include: {
        accountHead: true,
      },
    })

    if (!bankAccount) {
      return NextResponse.json(
        { success: false, error: "Bank account not found" },
        { status: 404 }
      )
    }

    // Get opening balance (before start date)
    const openingTransactions = await prisma.bankTransaction.findMany({
      where: {
        bankAccountId,
        companyId: user.companyId,
        transactionDate: {
          lt: startDate,
        },
      },
    })

    let openingBalance = Number(bankAccount.openingBalance)
    openingTransactions.forEach((txn) => {
      if (txn.type === "credit") {
        openingBalance += Number(txn.amount)
      } else {
        openingBalance -= Number(txn.amount)
      }
    })

    // Get transactions in date range
    const transactions = await prisma.bankTransaction.findMany({
      where: {
        bankAccountId,
        companyId: user.companyId,
        transactionDate: {
          gte: startDate,
          lte: endDate,
        },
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
      orderBy: {
        transactionDate: "asc",
      },
    })

    let totalDeposits = 0
    let totalWithdrawals = 0
    let runningBalance = openingBalance

    const bankBook = transactions.map((txn) => {
      if (txn.type === "credit") {
        totalDeposits += Number(txn.amount)
        runningBalance += Number(txn.amount)
      } else {
        totalWithdrawals += Number(txn.amount)
        runningBalance -= Number(txn.amount)
      }

      return {
        date: txn.transactionDate,
        description: txn.description,
        referenceNo: txn.referenceNo,
        voucher: txn.voucher,
        deposit: txn.type === "credit" ? Number(txn.amount) : 0,
        withdrawal: txn.type === "debit" ? Number(txn.amount) : 0,
        balance: runningBalance,
        isReconciled: txn.isReconciled,
      }
    })

    return NextResponse.json({
      success: true,
      data: {
        bankAccount: {
          id: bankAccount.id,
          accountName: bankAccount.accountName,
          accountNumber: bankAccount.accountNumber,
          bankName: bankAccount.bankName,
        },
        bankBook,
        summary: {
          openingBalance,
          totalDeposits,
          totalWithdrawals,
          closingBalance: runningBalance,
        },
        dateRange: {
          from: startDate.toISOString(),
          to: endDate.toISOString(),
        },
      },
    })
  } catch (error: any) {
    console.error("Error generating bank book:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

