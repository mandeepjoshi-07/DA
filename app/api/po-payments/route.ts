import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"

const PAYMENT_METHODS = ["Cash", "Bank Transfer", "NEFT", "RTGS", "IMPS", "UPI", "Cheque", "DD", "Other"]

const createPaymentSchema = z.object({
  purchaseOrderId: z.string().min(1, "Purchase order is required"),
  amount: z
    .number({ invalid_type_error: "Amount must be a number" })
    .positive("Amount must be greater than 0")
    .max(99999999.99, "Amount is too large"),
  paymentDate: z
    .string()
    .min(1, "Payment date is required")
    .refine((d) => !isNaN(Date.parse(d)), "Invalid date format")
    .refine((d) => new Date(d) <= new Date(), "Payment date cannot be in the future"),
  paymentMethod: z
    .string()
    .min(1, "Payment method is required")
    .refine((m) => PAYMENT_METHODS.includes(m), "Invalid payment method"),
  referenceNo: z.string().max(100, "Reference no must be under 100 characters").optional(),
  notes: z.string().max(500, "Notes must be under 500 characters").optional(),
})

// GET — all POs with their payment summary
export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const search = searchParams.get("search") || ""
    const status = searchParams.get("status") || "all"
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10))
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "20", 10)))

    // Fetch POs without poPayments join (table may not exist yet)
    const purchaseOrders = await prisma.purchaseOrder.findMany({
      where: {
        companyId: user.companyId,
        ...(search
          ? {
              OR: [
                { orderNumber: { contains: search } },
                { supplier: { name: { contains: search } } },
              ],
            }
          : {}),
      },
      include: {
        supplier: { select: { id: true, name: true, paymentTerms: true } },
      },
      orderBy: { orderDate: "desc" },
    })

    // Fetch payments separately — gracefully fall back if table doesn't exist yet
    type RawPayment = {
      id: string
      purchaseOrderId: string
      amount: number
      paymentDate: Date
      paymentMethod: string
      referenceNo: string | null
      notes: string | null
      createdAt: Date
    }
    let allPayments: RawPayment[] = []
    try {
      allPayments = await (prisma as any).poPayment.findMany({
        where: { companyId: user.companyId },
        select: {
          id: true,
          purchaseOrderId: true,
          amount: true,
          paymentDate: true,
          paymentMethod: true,
          referenceNo: true,
          notes: true,
          createdAt: true,
        },
        orderBy: { paymentDate: "desc" },
      })
    } catch {
      // Table doesn't exist yet — treat as no payments
    }

    // Group payments by PO
    const paymentsByPo = new Map<string, RawPayment[]>()
    for (const p of allPayments) {
      if (!paymentsByPo.has(p.purchaseOrderId)) paymentsByPo.set(p.purchaseOrderId, [])
      paymentsByPo.get(p.purchaseOrderId)!.push(p)
    }

    const data = purchaseOrders.map((po) => {
      const poPayments = paymentsByPo.get(po.id) ?? []
      const totalPaid = poPayments.reduce((sum, p) => sum + Number(p.amount), 0)
      const grandTotal = Number(po.totalAmount) + Number((po as any).taxAmount || 0)
      const balance = grandTotal - totalPaid
      const paymentStatus =
        balance <= 0 ? "paid" : totalPaid > 0 ? "partial" : "pending"

      const expectedPaymentDate = parseExpectedDate(po.orderDate, po.supplier.paymentTerms)

      return {
        id: po.id,
        orderNumber: po.orderNumber,
        orderDate: po.orderDate,
        status: po.status,
        totalAmount: grandTotal,
        currency: po.currency || "INR",
        supplier: po.supplier,
        paymentTerms: po.supplier.paymentTerms,
        expectedPaymentDate,
        totalPaid,
        balance,
        paymentStatus,
        payments: poPayments.map((p) => ({
          id: p.id,
          amount: Number(p.amount),
          paymentDate: p.paymentDate,
          paymentMethod: p.paymentMethod,
          referenceNo: p.referenceNo,
          notes: p.notes,
          createdAt: p.createdAt,
        })),
      }
    })

    const now = new Date()
    now.setHours(0, 0, 0, 0)

    const filtered = data.filter((d) => {
      if (status === "overdue") {
        return (
          d.paymentStatus !== "paid" &&
          d.expectedPaymentDate !== null &&
          new Date(d.expectedPaymentDate) < now
        )
      }
      if (status !== "all") return d.paymentStatus === status
      return true
    })

    const totalCount = filtered.length
    const totalPages = Math.ceil(totalCount / limit)
    const skip = (page - 1) * limit
    const paginated = filtered.slice(skip, skip + limit)

    return NextResponse.json({
      success: true,
      data: paginated,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    })
  } catch (error) {
    console.error("GET /api/po-payments error:", error)
    return NextResponse.json({ success: false, error: "Failed to fetch" }, { status: 500 })
  }
}

// POST — add a payment entry
export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const body = await request.json()

    // Parse and validate schema — return field-level errors
    const parsed = createPaymentSchema.safeParse(body)
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as string
        if (!fieldErrors[field]) fieldErrors[field] = issue.message
      }
      return NextResponse.json(
        { success: false, error: "Validation failed", fieldErrors },
        { status: 400 }
      )
    }
    const data = parsed.data

    // Verify PO belongs to company
    const po = await prisma.purchaseOrder.findFirst({
      where: { id: data.purchaseOrderId, companyId: user.companyId },
    })
    if (!po) return NextResponse.json({ success: false, error: "Purchase order not found" }, { status: 404 })

    // Sum existing payments (table may not exist yet)
    let existingPaid = 0
    try {
      const existing = await (prisma as any).poPayment.findMany({
        where: { purchaseOrderId: data.purchaseOrderId },
        select: { amount: true },
      })
      existingPaid = existing.reduce((s: number, p: any) => s + Number(p.amount), 0)
    } catch {
      // table doesn't exist, treat as 0
    }

    const grandTotal = Number(po.totalAmount) + Number((po as any).taxAmount || 0)
    const balance = grandTotal - existingPaid
    if (balance <= 0) {
      return NextResponse.json(
        { success: false, error: "This purchase order is already fully paid", fieldErrors: { amount: "PO is already fully paid" } },
        { status: 400 }
      )
    }

    // Amount cannot exceed remaining balance
    if (data.amount > balance + 0.01) {
      return NextResponse.json(
        {
          success: false,
          error: `Amount cannot exceed remaining balance of ₹${balance.toFixed(2)}`,
          fieldErrors: { amount: `Cannot exceed remaining balance of ₹${balance.toFixed(2)}` },
        },
        { status: 400 }
      )
    }

    try {
      const payment = await (prisma as any).poPayment.create({
        data: {
          purchaseOrderId: data.purchaseOrderId,
          amount: data.amount,
          paymentDate: new Date(data.paymentDate),
          paymentMethod: data.paymentMethod,
          referenceNo: data.referenceNo || null,
          notes: data.notes || null,
          companyId: user.companyId,
          createdBy: user.id,
        },
      })
      return NextResponse.json({ success: true, data: payment }, { status: 201 })
    } catch (dbError: any) {
      // Table doesn't exist yet
      if (dbError?.code === "P2021") {
        return NextResponse.json(
          { success: false, error: "Payment table not set up yet. Please contact your administrator." },
          { status: 503 }
        )
      }
      throw dbError
    }
  } catch (error) {
    console.error("POST /api/po-payments error:", error)
    return NextResponse.json({ success: false, error: "Failed to create payment" }, { status: 500 })
  }
}

function parseExpectedDate(orderDate: Date, paymentTerms: string | null): string | null {
  if (!paymentTerms) return null
  const term = paymentTerms.toLowerCase().trim()

  // "due on receipt" or "immediate"
  if (term.includes("receipt") || term.includes("immediate") || term === "cod") {
    return orderDate.toISOString()
  }

  // "net 30", "net30", "net-30", "30 days" etc.
  const match = term.match(/(\d+)/)
  if (match) {
    const days = parseInt(match[1], 10)
    const d = new Date(orderDate)
    d.setDate(d.getDate() + days)
    return d.toISOString()
  }

  return null
}
