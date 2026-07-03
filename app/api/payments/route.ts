import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getAuthenticatedUser } from '@/lib/auth'
import { z } from 'zod'

const createPaymentSchema = z.object({
  invoiceId: z.string().min(1, "Invoice ID is required"),
  amountReceived: z.number().positive("Amount must be positive"),
  paymentDate: z.string().datetime().optional(),
  paymentMethod: z.string().min(1, "Payment method is required"),
  referenceNo: z.string().optional(),
  notes: z.string().optional(),
})

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { action, ...data } = body

    if (action !== 'create') {
      return NextResponse.json(
        { success: false, error: "Invalid action. Must be 'create'" },
        { status: 400 }
      )
    }

    const validatedData = createPaymentSchema.parse(data)

    // Verify invoice exists and user has access
    const invoice = await prisma.invoice.findFirst({
      where: {
        id: validatedData.invoiceId,
        companyId: user.companyId!,
      },
    })

    if (!invoice) {
      return NextResponse.json(
        { success: false, error: "Invoice not found" },
        { status: 404 }
      )
    }

    // Create payment
    const payment = await prisma.payment.create({
      data: {
        invoiceId: validatedData.invoiceId,
        amountReceived: validatedData.amountReceived,
        paymentDate: validatedData.paymentDate ? new Date(validatedData.paymentDate) : new Date(),
        paymentMethod: validatedData.paymentMethod,
        referenceNo: validatedData.referenceNo,
        notes: validatedData.notes,
        companyId: user.companyId!,
        createdBy: user.id,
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
    const totalPayments = await prisma.payment.aggregate({
      where: { invoiceId: validatedData.invoiceId },
      _sum: { amountReceived: true }
    })

    const totalReceived:any = totalPayments._sum.amountReceived || 0
    const invoiceTotal:any = Number(invoice.total)
    
    let newStatus = 'draft'
    if (Number(totalReceived) >= Number(invoiceTotal)) {
      newStatus = 'paid'
    } else if (Number(totalReceived) > 0) {
      newStatus = 'partially_paid'
    } else {
      newStatus = 'sent'
    }

    // Update invoice status
    await prisma.invoice.update({
      where: { id: validatedData.invoiceId },
      data: { status: newStatus }
    })

    return NextResponse.json({
      success: true,
      data: payment,
      message: "Payment added successfully",
    })
  } catch (error) {
    console.error("Create payment error:", error)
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

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const invoiceId = searchParams.get('invoiceId')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '10')
    const search = searchParams.get('search') || ''
    const method = searchParams.get('method') || 'all'
    const status = searchParams.get('status') || 'all'
    const sortBy = searchParams.get('sortBy') || 'paymentDate'
    const sortOrder = searchParams.get('sortOrder') || 'desc'

    const skip = (page - 1) * limit

    // If invoiceId is provided, get payments for specific invoice
    if (invoiceId) {
      // Verify invoice exists and user has access
      const invoice = await prisma.invoice.findFirst({
        where: {
          id: invoiceId,
          companyId: user.companyId!,
        },
      })

      if (!invoice) {
        return NextResponse.json(
          { success: false, error: "Invoice not found" },
          { status: 404 }
        )
      }

      // Get payments for the invoice
      const payments = await prisma.payment.findMany({
        where: {
          invoiceId: invoiceId,
          companyId: user.companyId!,
        },
        orderBy: {
          paymentDate: 'desc'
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

      // Calculate totals with integer-cent precision
      const toCents = (v: number) => Math.round(Number(v) * 100)
      const fromCents = (c: number) => c / 100

      const totalReceived = fromCents(
        payments.reduce((sum, payment) => sum + Math.round(Number(payment.amountReceived) * 100), 0)
      )
      const remainingAmount = fromCents(
        Math.max(0, toCents(Number(invoice.total)) - Math.round(totalReceived * 100))
      )

      return NextResponse.json({
        success: true,
        data: {
          payments,
          totalReceived,
          remainingAmount,
          invoiceTotal: Number(invoice.total),
        }
      })
    }

    // Build where clause for all payments
    const where: any = {
      companyId: user.companyId!,
    }

    // Add search filter
    if (search) {
      where.OR = [
        { referenceNo: { contains: search } },
        { notes: { contains: search } },
        { invoice: { invoiceNumber: { contains: search } } },
        { invoice: { project: { name: { contains: search } } } },
        { invoice: { project: { clientName: { contains: search } } } },
      ]
    }

    // Add method filter
    if (method !== 'all') {
      where.paymentMethod = method
    }

    // Add status filter
    if (status !== 'all') {
      where.invoice = {
        ...where.invoice,
        status: status
      }
    }

    // Build orderBy clause
    const orderBy: any = {}
    if (sortBy === 'paymentDate') {
      orderBy.paymentDate = sortOrder
    } else if (sortBy === 'amountReceived') {
      orderBy.amountReceived = sortOrder
    } else if (sortBy === 'createdAt') {
      orderBy.createdAt = sortOrder
    } else {
      orderBy.paymentDate = 'desc'
    }

    // Get payments with pagination
    const [payments, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: {
          invoice: {
            select: {
              id: true,
              invoiceNumber: true,
              total: true,
              status: true,
              project: {
                select: {
                  id: true,
                  name: true,
                  clientName: true,
                }
              }
            }
          }
        }
      }),
      prisma.payment.count({ where })
    ])

    return NextResponse.json({
      success: true,
      data: {
        payments,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      }
    })
  } catch (error) {
    console.error("Get payments error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
