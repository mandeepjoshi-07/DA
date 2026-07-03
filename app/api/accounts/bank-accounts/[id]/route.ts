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

    const bankAccount = await prisma.bankAccount.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
      include: {
        accountHead: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        transactions: {
          orderBy: {
            transactionDate: "desc",
          },
          take: 10,
        },
        _count: {
          select: {
            transactions: true,
            reconciliations: true,
          },
        },
      },
    })

    if (!bankAccount) {
      return NextResponse.json(
        { success: false, error: "Bank account not found" },
        { status: 404 }
      )
    }

    // Calculate current balance
    const transactions = await prisma.bankTransaction.findMany({
      where: {
        bankAccountId: bankAccount.id,
      },
    })

    let balance = Number(bankAccount.openingBalance)
    transactions.forEach((txn) => {
      if (txn.type === "credit") {
        balance += Number(txn.amount)
      } else {
        balance -= Number(txn.amount)
      }
    })

    return NextResponse.json({
      success: true,
      data: {
        ...bankAccount,
        currentBalance: balance,
      },
    })
  } catch (error: any) {
    console.error("Error fetching bank account:", error)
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
    const { action, ...updateData } = body

    if (action === "update") {
      const { accountName, accountNumber, bankName, ifscCode, branch, accountHeadId, openingBalance, isActive } = updateData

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

      const updateFields: any = {}
      if (accountName !== undefined) updateFields.accountName = accountName
      if (accountNumber !== undefined) updateFields.accountNumber = accountNumber
      if (bankName !== undefined) updateFields.bankName = bankName
      if (ifscCode !== undefined) updateFields.ifscCode = ifscCode || null
      if (branch !== undefined) updateFields.branch = branch || null
      if (accountHeadId !== undefined) {
        // Verify account head exists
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
        updateFields.accountHeadId = accountHeadId
      }
      if (openingBalance !== undefined) updateFields.openingBalance = parseFloat(openingBalance)
      if (isActive !== undefined) updateFields.isActive = isActive

      const updated = await prisma.bankAccount.update({
        where: { id },
        data: updateFields,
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
        data: updated,
      })
    } else if (action === "delete") {
      const bankAccount = await prisma.bankAccount.findFirst({
        where: {
          id,
          companyId: user.companyId,
        },
        include: {
          _count: {
            select: {
              transactions: true,
              reconciliations: true,
            },
          },
        },
      })

      if (!bankAccount) {
        return NextResponse.json(
          { success: false, error: "Bank account not found" },
          { status: 404 }
        )
      }

      // Check for related records that prevent deletion
      const reasons: string[] = []
      
      if (bankAccount._count.transactions > 0) {
        reasons.push(`${bankAccount._count.transactions} transaction${bankAccount._count.transactions === 1 ? '' : 's'}`)
      }
      
      if (bankAccount._count.reconciliations > 0) {
        reasons.push(`${bankAccount._count.reconciliations} reconciliation${bankAccount._count.reconciliations === 1 ? '' : 's'}`)
      }

      if (reasons.length > 0) {
        const reasonText = reasons.length === 1 
          ? reasons[0] 
          : reasons.slice(0, -1).join(", ") + ", and " + reasons[reasons.length - 1]
        
        return NextResponse.json(
          { 
            success: false, 
            error: `Cannot delete bank account because it is associated with ${reasonText}. Please remove these associations first.` 
          },
          { status: 400 }
        )
      }

      try {
        await prisma.bankAccount.delete({
          where: { id },
        })

        return NextResponse.json({
          success: true,
          message: "Bank account deleted successfully",
        })
      } catch (deleteError: any) {
        // Handle Prisma foreign key constraint errors
        if (deleteError?.code === 'P2003') {
          return NextResponse.json(
            { 
              success: false, 
              error: "Cannot delete bank account because it is still referenced by other records. Please remove all associations first." 
            },
            { status: 400 }
          )
        }
        throw deleteError // Re-throw if it's a different error
      }
    }

    return NextResponse.json(
      { success: false, error: "Invalid action" },
      { status: 400 }
    )
  } catch (error: any) {
    console.error("Error updating/deleting bank account:", error)
    
    // Handle Prisma foreign key constraint errors
    if (error?.code === 'P2003') {
      return NextResponse.json(
        { 
          success: false, 
          error: "Cannot delete bank account because it is still referenced by other records. Please remove all associations first." 
        },
        { status: 400 }
      )
    }
    
    // Handle Prisma unique constraint errors
    if (error?.code === 'P2002') {
      return NextResponse.json(
        { 
          success: false, 
          error: "A record with this account number already exists. Please use a different account number." 
        },
        { status: 400 }
      )
    }
    
    // Handle Prisma record not found errors
    if (error?.code === 'P2025') {
      return NextResponse.json(
        { 
          success: false, 
          error: "Bank account not found or has already been deleted." 
        },
        { status: 404 }
      )
    }
    
    // Default error response
    return NextResponse.json(
      { success: false, error: error.message || "Failed to process bank account request" },
      { status: 500 }
    )
  }
}

