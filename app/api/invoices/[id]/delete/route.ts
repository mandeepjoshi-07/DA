import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Check if invoice exists and belongs to user's company
    const {id} = await params;
    const existingInvoice = await prisma.invoice.findFirst({
      where: { 
        id: id,
        companyId: user.companyId as string
      }
    })

    if (!existingInvoice) {
      return NextResponse.json(
        { success: false, error: 'Invoice not found' },
        { status: 404 }
      )
    }

    // Delete invoice (items will be deleted due to cascade)
    await prisma.invoice.delete({
      where: { id: id }
    })

    return NextResponse.json({
      success: true,
      message: 'Invoice deleted successfully'
    })
  } catch (error: any) {
    console.error('Error deleting invoice:', error)
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to delete invoice' },
      { status: 500 }
    )
  }
}
