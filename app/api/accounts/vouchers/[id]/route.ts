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

    const voucher = await prisma.voucher.findFirst({
      where: {
        id,
        companyId: user.companyId,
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
            },
          },
        },
        attachments: true,
      },
    })

    if (!voucher) {
      return NextResponse.json(
        { success: false, error: "Voucher not found" },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      data: voucher,
    })
  } catch (error) {
    console.error("Error fetching voucher:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch voucher" },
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
    const { action, date, referenceNo, narration, entries } = body

    // Handle delete action
    if (action === "delete") {
      const voucher = await prisma.voucher.findFirst({
        where: {
          id,
          companyId: user.companyId,
        },
      })

      if (!voucher) {
        return NextResponse.json(
          { success: false, error: "Voucher not found" },
          { status: 404 }
        )
      }

      // Can only delete draft vouchers
      if (voucher.status !== "draft") {
        return NextResponse.json(
          { success: false, error: "Can only delete draft vouchers" },
          { status: 400 }
        )
      }

      try {
        // Delete entries first (cascade should handle this, but being explicit)
        await prisma.voucherEntry.deleteMany({
          where: {
            voucherId: id,
          },
        })

        // Delete voucher
        await prisma.voucher.delete({
          where: {
            id,
          },
        })

        return NextResponse.json({
          success: true,
          message: "Voucher deleted successfully",
        })
      } catch (deleteError: any) {
        // Handle Prisma foreign key constraint errors
        if (deleteError?.code === 'P2003') {
          return NextResponse.json(
            { 
              success: false, 
              error: "Cannot delete voucher because it is still referenced by other records. Please remove all associations first." 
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

    // Check if voucher exists
    const existing = await prisma.voucher.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Voucher not found" },
        { status: 404 }
      )
    }

    // Can only update draft vouchers
    if (existing.status !== "draft") {
      return NextResponse.json(
        { success: false, error: "Can only update draft vouchers" },
        { status: 400 }
      )
    }

    // If entries are provided, validate them
    if (entries && Array.isArray(entries)) {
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

        if (!["debit", "credit"].includes(entry.entryType)) {
          return NextResponse.json(
            { success: false, error: "Entry type must be 'debit' or 'credit'" },
            { status: 400 }
          )
        }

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

      // Delete existing entries and create new ones
      await prisma.voucherEntry.deleteMany({
        where: {
          voucherId: id,
        },
      })

      const updateData: any = {}
      if (date !== undefined) updateData.date = new Date(date)
      if (referenceNo !== undefined) updateData.referenceNo = referenceNo || null
      if (narration !== undefined) updateData.narration = narration || null
      updateData.totalAmount = totalDebit

      const voucher = await prisma.voucher.update({
        where: {
          id,
        },
        data: {
          ...updateData,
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
      })
    } else {
      // Update only voucher fields (not entries)
      const updateData: any = {}
      if (date !== undefined) updateData.date = new Date(date)
      if (referenceNo !== undefined) updateData.referenceNo = referenceNo || null
      if (narration !== undefined) updateData.narration = narration || null

      const voucher = await prisma.voucher.update({
        where: {
          id,
        },
        data: updateData,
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
      })
    }
  } catch (error: any) {
    console.error("Error updating/deleting voucher:", error)
    
    // Handle Prisma foreign key constraint errors
    if (error?.code === 'P2003') {
      return NextResponse.json(
        { 
          success: false, 
          error: "Cannot delete voucher because it is still referenced by other records. Please remove all associations first." 
        },
        { status: 400 }
      )
    }
    
    // Handle Prisma unique constraint errors
    if (error?.code === 'P2002') {
      return NextResponse.json(
        { 
          success: false, 
          error: "A voucher with this number already exists. Please use a different voucher number." 
        },
        { status: 400 }
      )
    }
    
    // Handle Prisma record not found errors
    if (error?.code === 'P2025') {
      return NextResponse.json(
        { 
          success: false, 
          error: "Voucher not found or has already been deleted." 
        },
        { status: 404 }
      )
    }
    
    // Default error response
    return NextResponse.json(
      { success: false, error: "Failed to process voucher request" },
      { status: 500 }
    )
  }
}

