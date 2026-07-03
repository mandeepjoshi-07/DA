import { NextRequest, NextResponse } from 'next/server'
import { updateInvoiceSchema } from '@/lib/validations/invoice.validation'
import { prisma } from '@/lib/db'

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = await params
    const invoice = await prisma.invoice.findUnique({
      where: { id: id },
      include: {
        project: {
          select: {
            id: true,
            name: true,
            clientName: true,
            clientEmail: true,
            clientPhone: true,
          }
        },
        company: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            address: true,
            website: true,
            logoUrl: true
          }
        },
        items: {
          include: {
            inventoryItem: {
              select: { category: true, unit: true }
            }
          }
        },
        amc: {
          select: { id: true, contractNo: true }
        },
      }
    })

    if (!invoice) {
      return NextResponse.json(
        { success: false, error: 'Invoice not found' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      data: invoice
    })
  } catch (error: any) {
    console.error('Error fetching invoice:', error)
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch invoice' },
      { status: 500 }
    )
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const {id} = await params;
    const body = await request.json()
    const { action, ...data } = body

    if (action !== 'update') {
      return NextResponse.json(
        { success: false, error: "Invalid action. Must be 'update'" },
        { status: 400 }
      )
    }

    const validatedData = updateInvoiceSchema.parse(data)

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
    if (validatedData.clientEmail !== undefined) updateData.clientEmail = validatedData.clientEmail || null
    if ((validatedData as any).clientPhone !== undefined) updateData.clientPhone = (validatedData as any).clientPhone || null
    if (validatedData.clientAddress !== undefined) updateData.clientAddress = validatedData.clientAddress
    if (validatedData.notes !== undefined) updateData.notes = validatedData.notes
    if ((validatedData as any).currency !== undefined) updateData.currency = (validatedData as any).currency || null

    // Handle items update if provided
    if (validatedData.items) {
      // Delete existing items
      await prisma.invoiceItem.deleteMany({
        where: { invoiceId: id }
      })

      // Calculate new totals — tax only for INR
      const subtotal = validatedData.items.reduce((sum, item) => sum + item.totalPrice, 0)
      const invoiceCurrency = (validatedData as any).currency || existingInvoice.currency || "INR"
      let taxAmount = 0
      if (invoiceCurrency === "INR") {
        if ((validatedData as any).taxAmount !== undefined && (validatedData as any).taxAmount !== null) {
          taxAmount = (validatedData as any).taxAmount
        } else if ((validatedData as any).taxRate) {
          taxAmount = Math.round(subtotal * ((validatedData as any).taxRate / 100) * 100) / 100
        }
      }
      const total = subtotal + taxAmount

      updateData.subtotal = subtotal
      updateData.total = total
      updateData.tax = taxAmount

      // Create new items
      updateData.items = {
        create: validatedData.items.map(item => ({
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          total: item.totalPrice,
          inventoryItemId: item.inventoryItemId
        }))
      }
    }

    const updatedInvoice = await prisma.invoice.update({
      where: { id: id },
      data: updateData,
      include: {
        project: {
          select: {
            id: true,
            name: true,
            clientName: true,
            clientEmail: true,
            clientPhone: true,
          }
        },
        company: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            address: true,
            website: true,
            logoUrl: true
          }
        },
        items: true,
      }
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

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Check if invoice exists
    const {id} = await params;
    const existingInvoice = await prisma.invoice.findUnique({
      where: { id: id }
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
