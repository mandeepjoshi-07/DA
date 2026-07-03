import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Next.js 15: params is a Promise
    const { id } = await params

    // Get the original invoice
    const originalInvoice = await prisma.invoice.findFirst({
      where: {
        id,
        companyId: user.companyId as any,
      },
      include: {
        items: true,
      },
    })

    if (!originalInvoice) {
      return NextResponse.json({ success: false, error: "Invoice not found" }, { status: 404 })
    }

    // Generate new invoice number
    const currentYear = new Date().getFullYear()
    const timestamp = Date.now().toString().slice(-6)
    const newInvoiceNumber = `INV-${currentYear}-${timestamp}`

    // Create duplicate invoice
    const duplicateInvoice = await prisma.$transaction(async (tx) => {
      // Use UTC-based dates to avoid timezone shift and keep due date same day next month
      const now = new Date()
      const issueDateUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
      const dueDateUtc = new Date(issueDateUtc)
      // Add one calendar month to keep the same day (e.g., 30 Oct -> 30 Nov)
      dueDateUtc.setUTCMonth(dueDateUtc.getUTCMonth() + 1)

      const newInvoice = await tx.invoice.create({
        data: {
          companyId: originalInvoice.companyId,
          invoiceType: (originalInvoice as any).invoiceType || "PROJECT",
          projectId: originalInvoice.projectId,
          amcId: (originalInvoice as any).amcId || null,
          invoiceNumber: newInvoiceNumber,
          status: "draft",
          issueDate: issueDateUtc,
          dueDate: dueDateUtc,
          subtotal: originalInvoice.subtotal,
          tax: originalInvoice.tax,
          total: originalInvoice.total,
          milestone: originalInvoice.milestone,
          paymentTerms: originalInvoice.paymentTerms,
          clientName: originalInvoice.clientName,
          clientEmail: originalInvoice.clientEmail,
          clientPhone: (originalInvoice as any).clientPhone || null,
          clientAddress: originalInvoice.clientAddress,
          notes: originalInvoice.notes,
          createdBy: user.id,
        },
      })

      // Duplicate invoice items
      if (originalInvoice.items.length > 0) {
        await tx.invoiceItem.createMany({
          data: originalInvoice.items.map((item) => ({
            invoiceId: newInvoice.id,
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            total: item.total,
            inventoryItemId: item.inventoryItemId,
          })),
        })
      }

      return newInvoice
    })

    // Fetch the complete duplicated invoice
    const completeInvoice = await prisma.invoice.findUnique({
      where: { id: duplicateInvoice.id },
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
        creator: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    })

    return NextResponse.json({
      success: true,
      data: completeInvoice,
      message: "Invoice duplicated successfully",
    })
  } catch (error) {
    console.error("Duplicate invoice error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
