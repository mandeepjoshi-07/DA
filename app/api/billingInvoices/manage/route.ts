import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function POST(request: NextRequest) {
  try {
    // Get authenticated user
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Check if user has company
    if (!user.companyId) {
      return NextResponse.json({ success: false, error: "User company not found" }, { status: 404 })
    }

    const body = await request.json()
    const { action, invoiceId, updateData } = body

    if (action === "update") {
      // Update existing invoice
      if (!invoiceId || !updateData) {
        return NextResponse.json(
          { success: false, error: "Missing invoice ID or update data" },
          { status: 400 }
        )
      }

      // Check if invoice belongs to user's company
      const existingInvoice = await prisma.invoice.findFirst({
        where: {
          id: invoiceId,
          companyId: user.companyId
        }
      })

      if (!existingInvoice) {
        return NextResponse.json(
          { success: false, error: "Invoice not found" },
          { status: 404 }
        )
      }

      // Update invoice
      const updatedInvoice = await prisma.invoice.update({
        where: { id: invoiceId },
        data: {
          ...updateData,
          updatedAt: new Date()
        }
      })

      return NextResponse.json({
        success: true,
        invoice: {
          id: updatedInvoice.id,
          number: updatedInvoice.invoiceNumber,
          date: updatedInvoice.issueDate.toISOString().split('T')[0],
          dueDate: updatedInvoice.dueDate.toISOString().split('T')[0],
          amount: parseFloat(updatedInvoice.total.toString()),
          status: updatedInvoice.status,
          description: updatedInvoice.notes || "",
          pdfUrl: `/api/invoices/${updatedInvoice.id}/download`
        }
      })
    }

    if (action === "delete") {
      // Delete invoice (soft delete by updating status)
      if (!invoiceId) {
        return NextResponse.json(
          { success: false, error: "Missing invoice ID" },
          { status: 400 }
        )
      }

      // Check if invoice belongs to user's company
      const existingInvoice = await prisma.invoice.findFirst({
        where: {
          id: invoiceId,
          companyId: user.companyId
        }
      })

      if (!existingInvoice) {
        return NextResponse.json(
          { success: false, error: "Invoice not found" },
          { status: 404 }
        )
      }

      // Soft delete by updating status
      await prisma.invoice.update({
        where: { id: invoiceId },
        data: {
          status: "cancelled",
          updatedAt: new Date()
        }
      })

      return NextResponse.json({
        success: true,
        message: "Invoice deleted successfully"
      })
    }

    if (action === "mark_paid") {
      // Mark invoice as paid
      if (!invoiceId) {
        return NextResponse.json(
          { success: false, error: "Missing invoice ID" },
          { status: 400 }
        )
      }

      // Check if invoice belongs to user's company
      const existingInvoice = await prisma.invoice.findFirst({
        where: {
          id: invoiceId,
          companyId: user.companyId
        }
      })

      if (!existingInvoice) {
        return NextResponse.json(
          { success: false, error: "Invoice not found" },
          { status: 404 }
        )
      }

      // Update invoice status to paid
      await prisma.invoice.update({
        where: { id: invoiceId },
        data: {
          status: "paid",
          updatedAt: new Date()
        }
      })

      return NextResponse.json({
        success: true,
        message: "Invoice marked as paid"
      })
    }

    return NextResponse.json(
      { success: false, error: "Invalid action" },
      { status: 400 }
    )

  } catch (error) {
    console.error("Error managing invoice:", error)
    return NextResponse.json(
      { success: false, error: "Failed to manage invoice" },
      { status: 500 }
    )
  }
}
