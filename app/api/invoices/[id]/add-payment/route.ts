import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { ActivityLogService } from "@/lib/services/activity-log.service"
import { getCompanyCurrencySymbol } from "@/lib/utils/server-currency"

const addPaymentSchema = z.object({
  paymentAmount: z.number().positive("Payment amount must be positive"),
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
    const validatedData = addPaymentSchema.parse(body)

    // Check if invoice exists and belongs to user's company
    const existingInvoice = await prisma.invoice.findFirst({
      where: { 
        id: id,
        companyId: user.companyId!
      },
      include: {
        project: {
          select: {
            id: true,
            name: true,
            clientName: true,
          }
        }
      }
    })

    if (!existingInvoice) {
      return NextResponse.json(
        { success: false, error: 'Invoice not found' },
        { status: 404 }
      )
    }

    // Calculate current total payments
    const totalPayments = await prisma.payment.aggregate({
      where: { invoiceId: id },
      _sum: { amountReceived: true }
    })

    // Work in integer cents to avoid floating-point precision issues
    const toCents = (v: number) => Math.round(Number(v) * 100)
    const fromCents = (c: number) => c / 100

    const totalReceived = Number(totalPayments._sum.amountReceived || 0)
    const invoiceTotal = Number(existingInvoice.total)
    const remainingAmount = invoiceTotal - totalReceived

    const remainingCents = toCents(remainingAmount)
    const paymentCents = toCents(validatedData.paymentAmount)

    // Check if payment amount exceeds remaining amount
    // Allow paying exactly the remaining amount; block only when strictly greater
    if (paymentCents > remainingCents) {
      return NextResponse.json(
        { 
          success: false, 
          error: `Payment amount cannot exceed remaining amount of ${await getCompanyCurrencySymbol(user.companyId!)}${fromCents(remainingCents).toFixed(2)}` 
        },
        { status: 400 }
      )
    }

    // Create payment
    const payment = await prisma.payment.create({
      data: {
        invoiceId: id,
        // Persist rounded-to-cents amount
        amountReceived: fromCents(paymentCents),
        paymentDate: validatedData.paymentDate ? new Date(validatedData.paymentDate) : new Date(),
        paymentMethod: validatedData.paymentMethod,
        referenceNo: validatedData.paymentReference,
        notes: validatedData.notes,
        companyId: user.companyId!,
        createdBy: user.id,
      },
    })
    // Calculate new totals
    const newTotalReceived = fromCents(toCents(totalReceived) + paymentCents)
    const newRemainingAmount = fromCents(Math.max(0, toCents(invoiceTotal) - toCents(newTotalReceived)))

    // Update invoice status based on new total
    let newStatus = 'draft'
    if (toCents(newTotalReceived) >= toCents(invoiceTotal)) {
      newStatus = 'paid'
    } else if (toCents(newTotalReceived) > 0) {
      newStatus = 'partially_paid'
    } else {
      newStatus = 'sent'
    }

    await prisma.invoice.update({
      where: { id: id },
      data: { status: newStatus }
    })

    // Log activity
    await ActivityLogService.logActivity({
      userId: user.id,
      companyId: user.companyId!,
      action: 'payment_added',
      entityType: 'invoice',
      entityId: id,
      metadata: JSON.stringify({
        paymentAmount: validatedData.paymentAmount,
        paymentMethod: validatedData.paymentMethod,
        newStatus: newStatus,
        remainingAmount: newRemainingAmount,
      }),
    })

    // Send notification if invoice is now fully paid
    if (newStatus === 'paid') {
        await NotificationHelper.notifyUser(
          user.companyId!,
          user.id,
          'Invoice Fully Paid',
          `Invoice ${existingInvoice.invoiceNumber} has been fully paid.`,
          'success',
          `/invoices/${id}`,
          {
            invoiceId: id,
            paymentAmount: validatedData.paymentAmount,
            paymentMethod: validatedData.paymentMethod,
            totalAmount: invoiceTotal,
            remainingAmount: newRemainingAmount
          }
        )
    }

    return NextResponse.json({
      success: true,
      data: payment,
      message: 'Payment added successfully',
      paymentDetails: {
        previousReceived: totalReceived,
        paymentAmount: validatedData.paymentAmount,
        newTotalReceived: newTotalReceived,
        remainingAmount: newRemainingAmount,
        totalAmount: invoiceTotal,
        newStatus: newStatus,
        fullyPaid: newStatus === 'paid',
      }
    })
  } catch (error: any) {
    console.error('Error adding payment:', error)
    
    if (error.name === 'ZodError') {
      return NextResponse.json(
        { success: false, error: error.errors.map((e: any) => e.message).join(', ') },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { success: false, error: error.message || 'Failed to add payment' },
      { status: 500 }
    )
  }
}