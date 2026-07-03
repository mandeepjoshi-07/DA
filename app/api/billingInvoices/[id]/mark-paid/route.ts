import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"

const markAsPaidSchema = z.object({
  paymentDate: z.string().optional(),
  paymentMethod: z.string().min(1, "Payment method is required"),
  paymentReference: z.string().optional(),
  notes: z.string().optional(),
})

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const validatedData = markAsPaidSchema.parse(body)

    // Check if invoice exists
    const existingInvoice = await prisma.invoice.findFirst({
      where: { 
        id: id,
        companyId: user.companyId!
      },
    })

    if (!existingInvoice) {
      return NextResponse.json(
        { success: false, error: 'Invoice not found' },
        { status: 404 }
      )
    }

    // Calculate remaining amount to be paid
    const totalPayments = await prisma.payment.aggregate({
      where: { invoiceId: id },
      _sum: { amountReceived: true }
    })

    // Use integer cents to avoid precision issues
    const toCents = (v: number) => Math.round(Number(v) * 100)
    const fromCents = (c: number) => c / 100

    const totalReceived = Number(totalPayments._sum.amountReceived || 0)
    const invoiceTotal = Number(existingInvoice.total)
    const remainingAmount = fromCents(Math.max(0, toCents(invoiceTotal) - toCents(totalReceived)))

    if (toCents(remainingAmount) <= 0) {
      return NextResponse.json(
        { success: false, error: 'Invoice is already fully paid' },
        { status: 400 }
      )
    }

    // Create a payment for the remaining amount
    const payment = await prisma.payment.create({
      data: {
        invoiceId: id,
        amountReceived: remainingAmount,
        paymentDate: validatedData.paymentDate ? new Date(validatedData.paymentDate) : new Date(),
        paymentMethod: validatedData.paymentMethod,
        referenceNo: validatedData.paymentReference,
        notes: validatedData.notes,
        companyId: user.companyId!,
        createdBy: user.id,
      },
    })

    // Update invoice status to paid
    await prisma.invoice.update({
      where: { id: id },
      data: { status: 'paid' }
    })

    return NextResponse.json({
      success: true,
      data: payment,
      message: `Invoice marked as paid successfully. Payment of $${remainingAmount.toFixed(2)} recorded.`,
      paymentDetails: {
        previousReceived: totalReceived,
        paymentAmount: remainingAmount,
        totalAmount: invoiceTotal,
        fullyPaid: true,
      }
    })
  } catch (error: any) {
    console.error('Error marking invoice as paid:', error)
    
    if (error.name === 'ZodError') {
      return NextResponse.json(
        { success: false, error: error.errors.map((e: any) => e.message).join(', ') },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { success: false, error: error.message || 'Failed to mark invoice as paid' },
      { status: 500 }
    )
  }
}