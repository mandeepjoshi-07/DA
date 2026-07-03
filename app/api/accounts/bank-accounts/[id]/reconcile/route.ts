import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const { statementDate, openingBalance, closingBalance, transactionIds } = body

    if (!statementDate || openingBalance === undefined || closingBalance === undefined) {
      return NextResponse.json(
        { success: false, error: "Missing required fields" },
        { status: 400 }
      )
    }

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

    // Calculate book balance from vouchers
    const vouchers = await prisma.voucher.findMany({
      where: {
        companyId: user.companyId,
        date: {
          lte: new Date(statementDate),
        },
        status: "approved",
        entries: {
          some: {
            accountHeadId: bankAccount.accountHeadId,
          },
        },
      },
      include: {
        entries: {
          where: {
            accountHeadId: bankAccount.accountHeadId,
          },
        },
      },
    })

    let bookBalance = Number(bankAccount.openingBalance)
    vouchers.forEach((voucher) => {
      voucher.entries.forEach((entry) => {
        if (entry.entryType === "debit") {
          bookBalance += Number(entry.amount)
        } else {
          bookBalance -= Number(entry.amount)
        }
      })
    })

    const difference = Number(closingBalance) - bookBalance

    // Create reconciliation
    const reconciliation = await prisma.bankReconciliation.create({
      data: {
        bankAccountId: id,
        statementDate: new Date(statementDate),
        openingBalance: parseFloat(openingBalance),
        closingBalance: parseFloat(closingBalance),
        bookBalance,
        difference,
        companyId: user.companyId,
        createdById: user.id,
        status: "draft",
      },
    })

    // Mark transactions as reconciled if transactionIds provided
    if (Array.isArray(transactionIds) && transactionIds.length > 0) {
      await prisma.bankTransaction.updateMany({
        where: {
          id: {
            in: transactionIds,
          },
          bankAccountId: id,
          companyId: user.companyId,
        },
        data: {
          isReconciled: true,
        },
      })
    }

    return NextResponse.json({
      success: true,
      data: reconciliation,
    })
  } catch (error: any) {
    console.error("Error creating reconciliation:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

