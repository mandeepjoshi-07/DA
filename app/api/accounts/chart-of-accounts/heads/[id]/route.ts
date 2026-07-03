import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const accountHead = await prisma.accountHead.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
      include: {
        accountGroup: {
          select: {
            id: true,
            name: true,
            code: true,
            type: true,
          },
        },
        ledger: {
          select: {
            id: true,
            openingBalance: true,
            openingBalanceType: true,
            isActive: true,
          },
        },
        _count: {
          select: {
            voucherEntries: true,
          },
        },
      },
    })

    if (!accountHead) {
      return NextResponse.json(
        { success: false, error: "Account head not found" },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      data: accountHead,
    })
  } catch (error) {
    console.error("Error fetching account head:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch account head" },
      { status: 500 }
    )
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const {
      action,
      name,
      code,
      accountGroupId,
      accountType,
      openingBalance,
      openingBalanceType,
      notes,
      isActive,
    } = body

    // Handle delete action
    if (action === "delete") {
      const accountHead = await prisma.accountHead.findFirst({
        where: {
          id,
          companyId: user.companyId,
        },
        include: {
          ledger: {
            select: {
              id: true,
            },
          },
          _count: {
            select: {
              voucherEntries: true,
              bankAccounts: true,
            },
          },
        },
      })

      if (!accountHead) {
        return NextResponse.json(
          { success: false, error: "Account head not found" },
          { status: 404 }
        )
      }

      // Cannot delete system accounts
      if (accountHead.isSystem) {
        return NextResponse.json(
          { success: false, error: "Cannot delete system account head" },
          { status: 403 }
        )
      }

      // Check for related records that prevent deletion
      const reasons: string[] = []
      
      if (accountHead._count.voucherEntries > 0) {
        reasons.push(`${accountHead._count.voucherEntries} voucher entr${accountHead._count.voucherEntries === 1 ? 'y' : 'ies'}`)
      }
      
      if (accountHead._count.bankAccounts > 0) {
        reasons.push(`${accountHead._count.bankAccounts} bank account${accountHead._count.bankAccounts === 1 ? '' : 's'}`)
      }
      
      if (accountHead.ledger) {
        reasons.push("a ledger")
      }

      if (reasons.length > 0) {
        const reasonText = reasons.length === 1 
          ? reasons[0] 
          : reasons.slice(0, -1).join(", ") + ", and " + reasons[reasons.length - 1]
        
        return NextResponse.json(
          { 
            success: false, 
            error: `Cannot delete account head because it is associated with ${reasonText}. Please remove these associations first.` 
          },
          { status: 400 }
        )
      }

      try {
        await prisma.accountHead.delete({
          where: {
            id,
          },
        })

        return NextResponse.json({
          success: true,
          message: "Account head deleted successfully",
        })
      } catch (deleteError: any) {
        // Handle Prisma foreign key constraint errors
        if (deleteError?.code === 'P2003') {
          return NextResponse.json(
            { 
              success: false, 
              error: "Cannot delete account head because it is still referenced by other records. Please remove all associations first." 
            },
            { status: 400 }
          )
        }
        throw deleteError // Re-throw if it's a different error
      }
    }

    // Handle update action (default)
    if (action && action !== "update") {
      return NextResponse.json(
        { success: false, error: "Invalid action. Use 'update' or 'delete'" },
        { status: 400 }
      )
    }

    // Check if account head exists
    const existing = await prisma.accountHead.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Account head not found" },
        { status: 404 }
      )
    }

    // Cannot modify system accounts
    if (existing.isSystem) {
      return NextResponse.json(
        { success: false, error: "Cannot modify system account head" },
        { status: 403 }
      )
    }

    // Check if code is unique (if provided and changed)
    if (code && code !== existing.code) {
      const codeExists = await prisma.accountHead.findFirst({
        where: {
          code,
          companyId: user.companyId,
          id: { not: id },
        },
      })
      if (codeExists) {
        return NextResponse.json(
          { success: false, error: "Account head code already exists" },
          { status: 400 }
        )
      }
    }

    // Validate account group exists (if changed)
    if (accountGroupId && accountGroupId !== existing.accountGroupId) {
      const accountGroup = await prisma.accountGroup.findFirst({
        where: {
          id: accountGroupId,
          companyId: user.companyId,
        },
      })
      if (!accountGroup) {
        return NextResponse.json(
          { success: false, error: "Account group not found" },
          { status: 400 }
        )
      }
    }

    // Validate account type if provided
    if (accountType) {
      const validAccountTypes = ["debit", "credit"]
      if (!validAccountTypes.includes(accountType)) {
        return NextResponse.json(
          { success: false, error: "Invalid account type" },
          { status: 400 }
        )
      }
    }

    // Validate opening balance type if provided
    if (openingBalanceType) {
      const validBalanceTypes = ["debit", "credit"]
      if (!validBalanceTypes.includes(openingBalanceType)) {
        return NextResponse.json(
          { success: false, error: "Invalid opening balance type" },
          { status: 400 }
        )
      }
    }

    const updateData: any = {}
    if (name !== undefined) updateData.name = name
    if (code !== undefined) updateData.code = code || null
    if (accountGroupId !== undefined) updateData.accountGroupId = accountGroupId
    if (accountType !== undefined) updateData.accountType = accountType
    if (openingBalance !== undefined) updateData.openingBalance = parseFloat(openingBalance)
    if (openingBalanceType !== undefined) updateData.openingBalanceType = openingBalanceType
    if (notes !== undefined) updateData.notes = notes || null
    if (isActive !== undefined) updateData.isActive = isActive

    const accountHead = await prisma.accountHead.update({
      where: {
        id,
      },
      data: updateData,
      include: {
        accountGroup: {
          select: {
            id: true,
            name: true,
            code: true,
            type: true,
          },
        },
      },
    })

    return NextResponse.json({
      success: true,
      data: accountHead,
    })
  } catch (error: any) {
    console.error("Error updating/deleting account head:", error)
    
    // Handle Prisma foreign key constraint errors
    if (error?.code === 'P2003') {
      return NextResponse.json(
        { 
          success: false, 
          error: "Cannot delete account head because it is still referenced by other records. Please remove all associations first." 
        },
        { status: 400 }
      )
    }
    
    // Handle Prisma unique constraint errors
    if (error?.code === 'P2002') {
      return NextResponse.json(
        { 
          success: false, 
          error: "A record with this code already exists. Please use a different code." 
        },
        { status: 400 }
      )
    }
    
    // Handle Prisma record not found errors
    if (error?.code === 'P2025') {
      return NextResponse.json(
        { 
          success: false, 
          error: "Account head not found or has already been deleted." 
        },
        { status: 404 }
      )
    }
    
    // Default error response
    return NextResponse.json(
      { success: false, error: "Failed to process account head request" },
      { status: 500 }
    )
  }
}

