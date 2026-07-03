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
    const isActive = searchParams.get("isActive")
    const accountHeadId = searchParams.get("accountHeadId")

    const where: any = {
      companyId: user.companyId,
    }

    if (isActive !== null) {
      where.isActive = isActive === "true"
    }

    if (accountHeadId) {
      where.accountHeadId = accountHeadId
    }

    const bankAccounts = await prisma.bankAccount.findMany({
      where,
      include: {
        accountHead: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        _count: {
          select: {
            transactions: true,
            reconciliations: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    })

    // Calculate current balance for each account
    const accountsWithBalance = await Promise.all(
      bankAccounts.map(async (account) => {
        const transactions = await prisma.bankTransaction.findMany({
          where: {
            bankAccountId: account.id,
          },
        })

        let balance = Number(account.openingBalance)
        transactions.forEach((txn) => {
          if (txn.type === "credit") {
            balance += Number(txn.amount)
          } else {
            balance -= Number(txn.amount)
          }
        })

        return {
          ...account,
          currentBalance: balance,
        }
      })
    )

    return NextResponse.json({
      success: true,
      data: accountsWithBalance,
    })
  } catch (error: any) {
    console.error("Error fetching bank accounts:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { accountName, accountNumber, bankName, ifscCode, branch, accountHeadId, openingBalance } = body

    if (!accountName || !accountNumber || !bankName || !accountHeadId) {
      return NextResponse.json(
        { success: false, error: "Missing required fields" },
        { status: 400 }
      )
    }

    // Verify account head exists and belongs to company
    const accountHead = await prisma.accountHead.findFirst({
      where: {
        id: accountHeadId,
        companyId: user.companyId,
      },
    })

    if (!accountHead) {
      return NextResponse.json(
        { success: false, error: "Account head not found" },
        { status: 404 }
      )
    }

    const bankAccount = await prisma.bankAccount.create({
      data: {
        accountName,
        accountNumber,
        bankName,
        ifscCode: ifscCode || null,
        branch: branch || null,
        accountHeadId,
        companyId: user.companyId,
        openingBalance: openingBalance ? parseFloat(openingBalance) : 0,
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
    })

    return NextResponse.json({
      success: true,
      data: bankAccount,
    })
  } catch (error: any) {
    console.error("Error creating bank account:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

