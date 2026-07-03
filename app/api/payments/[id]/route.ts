import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getAuthenticatedUser } from '@/lib/auth'
import { z } from 'zod'

const updatePaymentSchema = z.object({
  amountReceived: z.number().positive("Amount must be positive").optional(),
  paymentDate: z.string().datetime().optional(),
  paymentMethod: z.string().min(1, "Payment method is required").optional(),
  referenceNo: z.string().optional(),
  notes: z.string().optional(),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const { action, ...data } = body

    // Verify payment exists and user has access
    const existingPayment = await prisma.payment.findFirst({
      where: {
        id: id,
        companyId: user.companyId!,
      },
      include: {
        invoice: {
          select: {
            id: true,
            total: true,
          }
        }
      }
    })

    if (!existingPayment) {
      return NextResponse.json(
        { success: false, error: "Payment not found" },
        { status: 404 }
      )
    }

    if (action === 'update') {
      return await handleUpdate(request, { id, user, data, existingPayment })
    } else if (action === 'delete') {
      return await handleDelete(request, { id, user, existingPayment })
    } else {
      return NextResponse.json(
        { success: false, error: "Invalid action. Must be 'update' or 'delete'" },
        { status: 400 }
      )
    }
  } catch (error) {
    console.error("Process payment error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

async function handleUpdate(
  request: NextRequest,
  { id, user, data, existingPayment }: { id: string; user: any; data: any; existingPayment: any }
) {
  try {
    const validatedData = updatePaymentSchema.parse(data)

    // Update payment
    const updatedPayment = await prisma.payment.update({
      where: { id },
      data: {
        ...validatedData,
        paymentDate: validatedData.paymentDate ? new Date(validatedData.paymentDate) : undefined,
      },
      include: {
        invoice: {
          select: {
            id: true,
            invoiceNumber: true,
            total: true,
          }
        }
      }
    })

    // Update invoice status based on total payments
    await updateInvoiceStatus(existingPayment.invoice.id)

    return NextResponse.json({
      success: true,
      data: updatedPayment,
      message: "Payment updated successfully",
    })
  } catch (error) {
    console.error("Update payment error:", error)
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: "Validation error", details: error.errors },
        { status: 400 }
      )
    }
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

async function handleDelete(
  request: NextRequest,
  { id, user, existingPayment }: { id: string; user: any; existingPayment: any }
) {
  try {
    // Delete payment
    await prisma.payment.delete({
      where: { id }
    })

    // Update invoice status based on remaining payments
    await updateInvoiceStatus(existingPayment.invoice.id)

    return NextResponse.json({
      success: true,
      message: "Payment deleted successfully",
    })
  } catch (error) {
    console.error("Delete payment error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

async function updateInvoiceStatus(invoiceId: string) {
  // Get total payments for the invoice
  const totalPayments = await prisma.payment.aggregate({
    where: { invoiceId },
    _sum: { amountReceived: true }
  })

  const totalReceived = totalPayments._sum.amountReceived || 0

  // Get invoice total
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    select: { total: true }
  })

  if (!invoice) return

  const invoiceTotal = Number(invoice.total)
  
  let newStatus = 'draft'
  if (totalReceived >= invoiceTotal) {
    newStatus = 'paid'
  } else if (totalReceived > 0) {
    newStatus = 'partially_paid'
  } else {
    newStatus = 'sent'
  }

  // Update invoice status
  await prisma.invoice.update({
    where: { id: invoiceId },
    data: { status: newStatus }
  })
}

