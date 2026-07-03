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

    const reconciliation = await prisma.bankReconciliation.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
      include: {
        bankAccount: {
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
        creator: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    })

    if (!reconciliation) {
      return NextResponse.json(
        { success: false, error: "Reconciliation not found" },
        { status: 404 }
      )
    }

    // Get unreconciled transactions for this bank account
    const unreconciledTransactions = await prisma.bankTransaction.findMany({
      where: {
        bankAccountId: reconciliation.bankAccountId,
        companyId: user.companyId,
        isReconciled: false,
        transactionDate: {
          lte: reconciliation.statementDate,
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
        transactionDate: "desc",
      },
    })

    return NextResponse.json({
      success: true,
      data: {
        ...reconciliation,
        unreconciledTransactions,
      },
    })
  } catch (error: any) {
    console.error("Error fetching reconciliation:", error)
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

    if (action === "update") {
      const { status, transactionIds } = data

      const reconciliation = await prisma.bankReconciliation.findFirst({
        where: {
          id,
          companyId: user.companyId,
        },
      })

      if (!reconciliation) {
        return NextResponse.json(
          { success: false, error: "Reconciliation not found" },
          { status: 404 }
        )
      }

      const updateData: any = {}
      if (status !== undefined) {
        updateData.status = status
      }

      const updated = await prisma.bankReconciliation.update({
        where: { id },
        data: updateData,
      })

      // Mark transactions as reconciled if provided
      if (Array.isArray(transactionIds) && transactionIds.length > 0) {
        await prisma.bankTransaction.updateMany({
          where: {
            id: {
              in: transactionIds,
            },
            bankAccountId: reconciliation.bankAccountId,
            companyId: user.companyId,
          },
          data: {
            isReconciled: true,
          },
        })
      }

      return NextResponse.json({
        success: true,
        data: updated,
      })
    } else if (action === "delete") {
      const reconciliation = await prisma.bankReconciliation.findFirst({
        where: {
          id,
          companyId: user.companyId,
        },
      })

      if (!reconciliation) {
        return NextResponse.json(
          { success: false, error: "Reconciliation not found" },
          { status: 404 }
        )
      }

      try {
        // Unmark reconciled transactions
        await prisma.bankTransaction.updateMany({
          where: {
            bankAccountId: reconciliation.bankAccountId,
            companyId: user.companyId,
            isReconciled: true,
          },
          data: {
            isReconciled: false,
          },
        })

        await prisma.bankReconciliation.delete({
          where: { id },
        })

        return NextResponse.json({
          success: true,
          message: "Reconciliation deleted successfully",
        })
      } catch (deleteError: any) {
        // Handle Prisma foreign key constraint errors
        if (deleteError?.code === 'P2003') {
          return NextResponse.json(
            { 
              success: false, 
              error: "Cannot delete reconciliation because it is still referenced by other records." 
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
    console.error("Error updating/deleting reconciliation:", error)
    
    // Handle Prisma foreign key constraint errors
    if (error?.code === 'P2003') {
      return NextResponse.json(
        { 
          success: false, 
          error: "Cannot delete reconciliation because it is still referenced by other records." 
        },
        { status: 400 }
      )
    }
    
    // Handle Prisma record not found errors
    if (error?.code === 'P2025') {
      return NextResponse.json(
        { 
          success: false, 
          error: "Reconciliation not found or has already been deleted." 
        },
        { status: 404 }
      )
    }
    
    // Default error response
    return NextResponse.json(
      { success: false, error: error.message || "Failed to process reconciliation request" },
      { status: 500 }
    )
  }
}

