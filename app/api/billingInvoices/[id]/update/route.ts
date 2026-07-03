import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { updateInvoiceSchema } from "@/lib/validations/invoice.validation"



export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const {id} = await params;
    const body = await request.json()
    const validatedData = updateInvoiceSchema.parse(body)

    // Check if invoice exists
    const existingInvoice = await prisma.invoice.findUnique({
      where: { id: id },
      include: { items: true }
    })

    if (!existingInvoice) {
      return NextResponse.json(
        { success: false, error: 'Invoice not found' },
        { status: 404 }
      )
    }

    // Check if invoice number is being changed and if it already exists
    if (validatedData.invoiceNumber && validatedData.invoiceNumber !== existingInvoice.invoiceNumber) {
      const duplicateInvoice = await prisma.invoice.findUnique({
        where: { invoiceNumber: validatedData.invoiceNumber }
      })

      if (duplicateInvoice) {
        return NextResponse.json(
          { success: false, error: 'Invoice number already exists' },
          { status: 400 }
        )
      }
    }

    // Prepare update data
    const updateData: any = {}
    
    if (validatedData.projectId) updateData.projectId = validatedData.projectId
    if (validatedData.invoiceNumber) updateData.invoiceNumber = validatedData.invoiceNumber
    if (validatedData.invoiceDate) updateData.issueDate = new Date(validatedData.invoiceDate)
    if (validatedData.dueDate) updateData.dueDate = new Date(validatedData.dueDate)
    if (validatedData.status) updateData.status = validatedData.status
    if (validatedData.milestone !== undefined) updateData.milestone = validatedData.milestone
    if (validatedData.paymentTerms !== undefined) updateData.paymentTerms = validatedData.paymentTerms
    if (validatedData.clientName !== undefined) updateData.clientName = validatedData.clientName
    if (validatedData.clientEmail !== undefined) updateData.clientEmail = validatedData.clientEmail
    if (validatedData.clientAddress !== undefined) updateData.clientAddress = validatedData.clientAddress
    if (validatedData.notes !== undefined) updateData.notes = validatedData.notes
    if (validatedData.receivedAmount !== undefined) updateData.receivedAmount = validatedData.receivedAmount

    // Handle items update if provided
    if (validatedData.items) {
      // Delete existing items
      await prisma.invoiceItem.deleteMany({
        where: { invoiceId: id }
      })

      // Calculate new totals
      const subtotal = validatedData.items.reduce((sum, item) => sum + item.totalPrice, 0)
      const total = subtotal

      updateData.subtotal = subtotal
      updateData.total = total

      // Create new items
      updateData.items = {
        create: validatedData.items.map(item => ({
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          total: item.totalPrice,
          receivedAmount: item.receivedAmount || 0,
          inventoryItemId: item.inventoryItemId
        }))
      }
    }

    const updatedInvoice = await prisma.invoice.update({
      where: { id: id },
      data: updateData,
    })

    return NextResponse.json({
      success: true,
      data: updatedInvoice
    })
  } catch (error: any) {
    console.error('Error updating invoice:', error)
    
    if (error.name === 'ZodError') {
      return NextResponse.json(
        { success: false, error: error.errors.map((e: any) => e.message).join(', ') },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { success: false, error: error.message || 'Failed to update invoice' },
      { status: 500 }
    )
  }
}