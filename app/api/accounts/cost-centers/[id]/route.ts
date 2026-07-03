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

    const costCenter = await prisma.costCenter.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
      include: {
        _count: {
          select: {
            entries: true,
          },
        },
      },
    })

    if (!costCenter) {
      return NextResponse.json(
        { success: false, error: "Cost center not found" },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      data: costCenter,
    })
  } catch (error: any) {
    console.error("Error fetching cost center:", error)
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
      const { name, code, isActive } = updateData

      const costCenter = await prisma.costCenter.findFirst({
        where: {
          id,
          companyId: user.companyId,
        },
      })

      if (!costCenter) {
        return NextResponse.json(
          { success: false, error: "Cost center not found" },
          { status: 404 }
        )
      }

      const updateFields: any = {}
      if (name !== undefined) updateFields.name = name
      if (code !== undefined) updateFields.code = code || null
      if (isActive !== undefined) updateFields.isActive = isActive

      const updated = await prisma.costCenter.update({
        where: { id },
        data: updateFields,
      })

      return NextResponse.json({
        success: true,
        data: updated,
      })
    } else if (action === "delete") {
      const costCenter = await prisma.costCenter.findFirst({
        where: {
          id,
          companyId: user.companyId,
        },
        include: {
          _count: {
            select: {
              entries: true,
            },
          },
        },
      })

      if (!costCenter) {
        return NextResponse.json(
          { success: false, error: "Cost center not found" },
          { status: 404 }
        )
      }

      if (costCenter._count.entries > 0) {
        return NextResponse.json(
          {
            success: false,
            error: `Cannot delete cost center because it is associated with ${costCenter._count.entries} voucher entr${costCenter._count.entries === 1 ? 'y' : 'ies'}. Please remove these associations first.`,
          },
          { status: 400 }
        )
      }

      try {
        await prisma.costCenter.delete({
          where: { id },
        })

        return NextResponse.json({
          success: true,
          message: "Cost center deleted successfully",
        })
      } catch (deleteError: any) {
        // Handle Prisma foreign key constraint errors
        if (deleteError?.code === 'P2003') {
          return NextResponse.json(
            { 
              success: false, 
              error: "Cannot delete cost center because it is still referenced by other records. Please remove all associations first." 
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
    console.error("Error updating/deleting cost center:", error)
    
    // Handle Prisma foreign key constraint errors
    if (error?.code === 'P2003') {
      return NextResponse.json(
        { 
          success: false, 
          error: "Cannot delete cost center because it is still referenced by other records. Please remove all associations first." 
        },
        { status: 400 }
      )
    }
    
    // Handle Prisma unique constraint errors
    if (error?.code === 'P2002') {
      return NextResponse.json(
        { 
          success: false, 
          error: "A cost center with this code already exists. Please use a different code." 
        },
        { status: 400 }
      )
    }
    
    // Handle Prisma record not found errors
    if (error?.code === 'P2025') {
      return NextResponse.json(
        { 
          success: false, 
          error: "Cost center not found or has already been deleted." 
        },
        { status: 404 }
      )
    }
    
    // Default error response
    return NextResponse.json(
      { success: false, error: error.message || "Failed to process cost center request" },
      { status: 500 }
    )
  }
}

