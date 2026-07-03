import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }
    if (!user.companyId) {
      return NextResponse.json({ success: false, error: "User company not found" }, { status: 404 })
    }

    // Query completed/cancelled payments from our own DB — scoped by companyId.
    // This avoids slow Razorpay API calls that fetch 100+ records across all tenants.
    const payments = await prisma.subscriptionPayment.findMany({
      where: {
        companyId: user.companyId,
        status: { in: ["completed", "cancelled"] },
        subscriptionPlan: { not: { contains: "free" } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    })

    const invoices = payments.map((p) => {
      const planLabel = p.subscriptionPlan || "Subscription"
      const cycleLabel = p.billingCycle || "Monthly"
      const isFree = planLabel.toLowerCase().includes("free")
      if (isFree) return null

      let details: any = {}
      try { details = JSON.parse(p.paymentDetails || "{}") } catch { /* ok */ }

      return {
        id: p.id,
        number: p.paymentId ? `PAY-${p.paymentId.slice(-8).toUpperCase()}` : `INV-${p.id.slice(-8).toUpperCase()}`,
        date: p.createdAt.toISOString().split("T")[0],
        dueDate: p.createdAt.toISOString().split("T")[0],
        amount: p.amount,
        currency: p.currency || "INR",
        status: p.status === "completed" ? "paid" : p.status,
        description: `${planLabel} - ${cycleLabel}`,
        pdfUrl: null,
        paymentId: p.paymentId,
        orderId: p.orderId,
        source: "database",
        method: p.paymentMethod || "razorpay",
        notes: details,
      }
    }).filter(Boolean)

    return NextResponse.json({ success: true, invoices, total: invoices.length })
  } catch (error) {
    console.error("Error fetching invoices:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch invoices" },
      { status: 500 }
    )
  }
}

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
    const { action, invoiceData } = body

    if (action === "create") {
      // Create new invoice
      const { invoiceNumber, amount, description, dueDate } = invoiceData

      if (!invoiceNumber || !amount || !description) {
        return NextResponse.json(
          { success: false, error: "Missing required fields" },
          { status: 400 }
        )
      }

      // Create invoice in database
      const invoice = await prisma.invoice.create({
        data: {
          invoiceNumber,
          subtotal: amount,
          total: amount,
          tax: 0,
          dueDate: new Date(dueDate || new Date()),
          companyId: user.companyId,
          clientName: user.company?.name || "Unknown",
          clientEmail: user.company?.email || "",
          status: "draft"
        }
      })

      return NextResponse.json({
        success: true,
        invoice: {
          id: invoice.id,
          number: invoice.invoiceNumber,
          date: invoice.issueDate.toISOString().split('T')[0],
          dueDate: invoice.dueDate.toISOString().split('T')[0],
          amount: parseFloat(invoice.total.toString()),
          status: invoice.status,
          description: description,
          pdfUrl: `/api/invoices/${invoice.id}/download`
        }
      })
    }

    if (action === "refresh") {
      // Refresh invoices from Razorpay and database
      return await GET(request)
    }

    return NextResponse.json(
      { success: false, error: "Invalid action" },
      { status: 400 }
    )

  } catch (error) {
    console.error("Error processing invoice request:", error)
    return NextResponse.json(
      { success: false, error: "Failed to process request" },
      { status: 500 }
    )
  }
}