import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { z } from "zod"

const updateStatutoryMasterSchema = z.object({
  masterType: z.enum(["gst_registration", "gst_classification"]).optional(),
  name: z.string().min(1).optional(),
  code: z.string().optional(),
  description: z.string().optional(),
  isActive: z.boolean().optional(),
  config: z.any().optional(),
})

// GET - Get single statutory master
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params

    const master = await prisma.statutoryMaster.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!master) {
      return NextResponse.json(
        { error: "Statutory master not found" },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      data: master,
    })
  } catch (error: any) {
    console.error("Error fetching statutory master:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch statutory master" },
      { status: 500 }
    )
  }
}

// POST - Update or delete statutory master
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const { action, ...data } = body

    // Check if master exists and belongs to company
    const existingMaster = await prisma.statutoryMaster.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!existingMaster) {
      return NextResponse.json(
        { error: "Statutory master not found" },
        { status: 404 }
      )
    }

    if (action === "delete") {
      try {
        await prisma.statutoryMaster.delete({
          where: { id },
        })

        return NextResponse.json({
          success: true,
          message: "Statutory master deleted successfully",
        })
      } catch (deleteError: any) {
        // Handle Prisma foreign key constraint errors
        if (deleteError?.code === 'P2003') {
          return NextResponse.json(
            { 
              error: "Cannot delete statutory master because it is still referenced by other records. Please remove all associations first." 
            },
            { status: 400 }
          )
        }
        throw deleteError // Re-throw if it's a different error
      }
    }

    if (action === "update") {
      const validatedData = updateStatutoryMasterSchema.parse(data)

      const updatedMaster = await prisma.statutoryMaster.update({
        where: { id },
        data: validatedData,
      })

      return NextResponse.json({
        success: true,
        data: updatedMaster,
        message: "Statutory master updated successfully",
      })
    }

    return NextResponse.json(
      { error: "Invalid action. Use 'update' or 'delete'" },
      { status: 400 }
    )
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Validation error", errors: error.errors },
        { status: 400 }
      )
    }

    console.error("Error updating statutory master:", error)
    
    // Handle Prisma foreign key constraint errors
    if (error?.code === 'P2003') {
      return NextResponse.json(
        { 
          error: "Cannot delete statutory master because it is still referenced by other records. Please remove all associations first." 
        },
        { status: 400 }
      )
    }
    
    // Handle Prisma unique constraint errors
    if (error?.code === 'P2002') {
      return NextResponse.json(
        { 
          error: "A statutory master with this code already exists. Please use a different code." 
        },
        { status: 400 }
      )
    }
    
    // Handle Prisma record not found errors
    if (error?.code === 'P2025') {
      return NextResponse.json(
        { 
          error: "Statutory master not found or has already been deleted." 
        },
        { status: 404 }
      )
    }
    
    return NextResponse.json(
      { error: error.message || "Failed to update statutory master" },
      { status: 500 }
    )
  }
}

