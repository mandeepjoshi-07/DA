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

    const accountGroup = await prisma.accountGroup.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
      include: {
        parent: {
          select: {
            id: true,
            name: true,
            code: true,
            type: true,
          },
        },
        children: {
          select: {
            id: true,
            name: true,
            code: true,
            type: true,
          },
        },
        accountHeads: {
          select: {
            id: true,
            name: true,
            code: true,
            accountType: true,
            isActive: true,
            openingBalance: true,
            openingBalanceType: true,
          },
          orderBy: {
            name: "asc",
          },
        },
        _count: {
          select: {
            accountHeads: true,
            children: true,
          },
        },
      },
    })

    if (!accountGroup) {
      return NextResponse.json(
        { success: false, error: "Account group not found" },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      data: accountGroup,
    })
  } catch (error) {
    console.error("Error fetching account group:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch account group" },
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
    const { action, name, code, type, parentId } = body

    // Handle delete action
    if (action === "delete") {
      const accountGroup = await prisma.accountGroup.findFirst({
        where: {
          id,
          companyId: user.companyId,
        },
        include: {
          accountHeads: {
            select: {
              id: true,
            },
          },
          children: {
            select: {
              id: true,
            },
          },
        },
      })

      if (!accountGroup) {
        return NextResponse.json(
          { success: false, error: "Account group not found" },
          { status: 404 }
        )
      }

      // Cannot delete system groups
      if (accountGroup.isSystem) {
        return NextResponse.json(
          { success: false, error: "Cannot delete system account group" },
          { status: 403 }
        )
      }

      // Cannot delete if has account heads
      if (accountGroup.accountHeads.length > 0) {
        return NextResponse.json(
          { success: false, error: "Cannot delete account group with account heads" },
          { status: 400 }
        )
      }

      // Cannot delete if has children
      if (accountGroup.children.length > 0) {
        return NextResponse.json(
          { success: false, error: "Cannot delete account group with sub-groups" },
          { status: 400 }
        )
      }

      try {
        await prisma.accountGroup.delete({
          where: {
            id,
          },
        })

        return NextResponse.json({
          success: true,
          message: "Account group deleted successfully",
        })
      } catch (deleteError: any) {
        // Handle Prisma foreign key constraint errors
        if (deleteError?.code === 'P2003') {
          return NextResponse.json(
            { 
              success: false, 
              error: "Cannot delete account group because it is still referenced by other records. Please remove all associations first." 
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

    // Check if account group exists
    const existing = await prisma.accountGroup.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Account group not found" },
        { status: 404 }
      )
    }

    // Cannot modify system groups
    if (existing.isSystem) {
      return NextResponse.json(
        { success: false, error: "Cannot modify system account group" },
        { status: 403 }
      )
    }

    // Check if code is unique (if provided and changed)
    if (code && code !== existing.code) {
      const codeExists = await prisma.accountGroup.findFirst({
        where: {
          code,
          companyId: user.companyId,
          id: { not: id },
        },
      })
      if (codeExists) {
        return NextResponse.json(
          { success: false, error: "Account group code already exists" },
          { status: 400 }
        )
      }
    }

    // Validate parent exists (if provided)
    if (parentId && parentId !== existing.parentId) {
      if (parentId === id) {
        return NextResponse.json(
          { success: false, error: "Account group cannot be its own parent" },
          { status: 400 }
        )
      }
      const parent = await prisma.accountGroup.findFirst({
        where: {
          id: parentId,
          companyId: user.companyId,
        },
      })
      if (!parent) {
        return NextResponse.json(
          { success: false, error: "Parent account group not found" },
          { status: 400 }
        )
      }
    }

    // Validate type if provided
    if (type) {
      const validTypes = ["assets", "liabilities", "income", "expenses", "capital"]
      if (!validTypes.includes(type)) {
        return NextResponse.json(
          { success: false, error: "Invalid account group type" },
          { status: 400 }
        )
      }
    }

    const updateData: any = {}
    if (name !== undefined) updateData.name = name
    if (code !== undefined) updateData.code = code || null
    if (type !== undefined) updateData.type = type
    if (parentId !== undefined) updateData.parentId = parentId || null

    const accountGroup = await prisma.accountGroup.update({
      where: {
        id,
      },
      data: updateData,
      include: {
        parent: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        children: {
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
      data: accountGroup,
    })
  } catch (error: any) {
    console.error("Error updating/deleting account group:", error)
    
    // Handle Prisma foreign key constraint errors
    if (error?.code === 'P2003') {
      return NextResponse.json(
        { 
          success: false, 
          error: "Cannot delete account group because it is still referenced by other records. Please remove all associations first." 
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
          error: "Account group not found or has already been deleted." 
        },
        { status: 404 }
      )
    }
    
    // Default error response
    return NextResponse.json(
      { success: false, error: "Failed to process account group request" },
      { status: 500 }
    )
  }
}

