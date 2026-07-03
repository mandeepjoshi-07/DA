import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { Prisma } from "@prisma/client"

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = await params;
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Check if item exists and belongs to user's company
    const existingItem = await prisma.inventoryItem.findFirst({
      where: {
        id: id,
        companyId: user.companyId as any,
      },
    })

    if (!existingItem) {
      return NextResponse.json(
        { success: false, error: "Inventory item not found" },
        { status: 404 }
      )
    }

    await prisma.inventoryItem.delete({
      where: { id: id },
    })

    return NextResponse.json({
      success: true,
      message: "Inventory item deleted successfully",
    })
  } catch (error) {
    console.error("Delete inventory item error:", error)
    
    // Handle Prisma foreign key constraint errors
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2003") {
        // Foreign key constraint violation
        return NextResponse.json(
          {
            success: false,
            error: "Cannot delete this inventory item because it is being used in purchase orders, projects, or other records. Please remove all references to this item before deleting it.",
            code: "FK_CONSTRAINT",
            details: "This item is referenced by other records in the system"
          },
          { status: 409 }
        )
      }
      
      if (error.code === "P2025") {
        // Record not found
        return NextResponse.json(
          { success: false, error: "Inventory item not found or already deleted" },
          { status: 404 }
        )
      }
      
      if (error.code === "P2002") {
        // Unique constraint violation
        return NextResponse.json(
          {
            success: false,
            error: "A constraint violation occurred while deleting the item",
            code: "CONSTRAINT_VIOLATION"
          },
          { status: 409 }
        )
      }
    }
    
    // Handle other Prisma errors
    if (error instanceof Prisma.PrismaClientUnknownRequestError) {
      return NextResponse.json(
        {
          success: false,
          error: "An unknown database error occurred while deleting the item",
          code: "UNKNOWN_DB_ERROR"
        },
        { status: 500 }
      )
    }
    
    if (error instanceof Prisma.PrismaClientRustPanicError) {
      return NextResponse.json(
        {
          success: false,
          error: "A database engine error occurred. Please try again later",
          code: "DB_ENGINE_ERROR"
        },
        { status: 500 }
      )
    }
    
    if (error instanceof Prisma.PrismaClientInitializationError) {
      return NextResponse.json(
        {
          success: false,
          error: "Database connection error. Please try again later",
          code: "DB_CONNECTION_ERROR"
        },
        { status: 500 }
      )
    }
    
    if (error instanceof Prisma.PrismaClientValidationError) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid data provided for deletion",
          code: "VALIDATION_ERROR"
        },
        { status: 400 }
      )
    }
    
    // Handle generic errors
    return NextResponse.json(
      {
        success: false,
        error: "Failed to delete inventory item. Please try again later",
        code: "GENERIC_ERROR"
      },
      { status: 500 }
    )
  }
}
