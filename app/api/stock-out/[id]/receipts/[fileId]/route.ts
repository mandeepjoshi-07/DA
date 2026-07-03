import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { unlink } from "fs/promises"
import { join } from "path"
import { existsSync } from "fs"
import { prisma } from "@/lib/db"

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string; fileId: string } }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id: stockOutId, fileId } = await params

    // Verify stock out exists and belongs to user's company
    const stockOut = await prisma.stockOut.findFirst({
      where: {
        id: stockOutId,
        companyId: user.companyId,
      },
    })

    if (!stockOut) {
      return NextResponse.json(
        { success: false, error: "Stock out not found" },
        { status: 404 }
      )
    }

    // Check permissions - same as stock out create/edit
    if (!['admin', 'manager', 'super_admin'].includes(user.role)) {
      return NextResponse.json(
        { success: false, error: "Access denied. Only admins and managers can delete receipts." },
        { status: 403 }
      )
    }

    // Find the receipt
    const receipt = await prisma.stockOutReceipt.findFirst({
      where: {
        id: fileId,
        stockOutId: stockOutId,
        companyId: user.companyId,
      },
    })

    if (!receipt) {
      return NextResponse.json(
        { success: false, error: "Receipt not found" },
        { status: 404 }
      )
    }

    // Delete file from filesystem
    const filePath = join(process.cwd(), "public", receipt.filePath)
    if (existsSync(filePath)) {
      try {
        await unlink(filePath)
      } catch (fileError) {
        console.error("Error deleting file from filesystem:", fileError)
        // Continue with database deletion even if file deletion fails
      }
    }

    // Delete record from database
    await prisma.stockOutReceipt.delete({
      where: {
        id: fileId,
      },
    })

    return NextResponse.json({
      success: true,
      message: "Receipt deleted successfully",
    })
  } catch (error: any) {
    console.error("Error deleting receipt:", error)
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Could not delete the file. Please try again.",
      },
      { status: 500 }
    )
  }
}

