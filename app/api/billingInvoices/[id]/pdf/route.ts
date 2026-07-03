import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getAuthenticatedUser(request);
    const {id} = await params;
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Check if invoice exists and belongs to user's company
    const invoice = await prisma.invoice.findFirst({
      where: {
        id: id,
        companyId: user.companyId as  any,
      },
      include: {
        project: {
          select: {
            id: true,
            name: true,
            clientName: true,
            clientEmail: true,
          },
        },
        items: {
          include: {
            inventoryItem: {
              select: {
                id: true,
                name: true,
                sku: true,
              },
            },
          },
        },
        company: {
          select: {
            name: true,
            email: true,
            phone: true,
            address: true,
            website: true,
            logoUrl: true
          },
        },
      },
    })

    if (!invoice) {
      return NextResponse.json({ success: false, error: "Invoice not found" }, { status: 404 })
    }

    // For now, return the invoice data that can be used for PDF generation on the client side
    // In a real implementation, you might generate the PDF on the server and return a URL
    return NextResponse.json({
      success: true,
      data: {
        invoice,
        url: `/api/invoices/${id}/pdf/download`, // This would be the actual PDF download URL
      },
      message: "Invoice data ready for PDF generation",
    })
  } catch (error) {
    console.error("Get invoice PDF error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
