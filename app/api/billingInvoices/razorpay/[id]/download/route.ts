import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import razorpay from "@/lib/razorpay"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id: paymentId } = await params
    if (!paymentId) {
      return NextResponse.json({ success: false, error: "Payment ID is required" }, { status: 400 })
    }

    // Step 1: Fetch the Razorpay payment to find its invoice_id
    let invoiceUrl: string | null = null

    if (paymentId.startsWith('pay_')) {
      try {
        const payment: any = await razorpay.payments.fetch(paymentId)

        // Payment may have a direct invoice_id
        if (payment?.invoice_id) {
          const inv: any = await razorpay.invoices.fetch(payment.invoice_id)
          invoiceUrl = inv?.short_url || null
        }

        // Or may have order_id — subscriptions attach invoices to orders
        if (!invoiceUrl && payment?.order_id) {
          try {
            const orderInvoices: any = await (razorpay as any).orders.fetchInvoices(payment.order_id)
            const first = Array.isArray(orderInvoices?.items) ? orderInvoices.items[0] : null
            invoiceUrl = first?.short_url || null
          } catch { /* order may have no invoices */ }
        }
      } catch (e) {
        console.error("Error fetching Razorpay payment:", e)
      }
    }

    // Step 2: If ID looks like a Razorpay invoice ID (inv_xxx), fetch directly
    if (!invoiceUrl && (paymentId.startsWith('inv_') || !paymentId.startsWith('pay_'))) {
      try {
        const inv: any = await razorpay.invoices.fetch(paymentId)
        invoiceUrl = inv?.short_url || null
      } catch { /* not an invoice ID */ }
    }

    if (!invoiceUrl) {
      return NextResponse.json(
        { success: false, error: "No Razorpay invoice found for this payment. The invoice may not have been generated yet." },
        { status: 404 }
      )
    }

    return NextResponse.json({ success: true, url: invoiceUrl })
  } catch (error) {
    console.error("Error fetching Razorpay invoice URL:", error)
    return NextResponse.json({ success: false, error: "Failed to fetch Razorpay invoice" }, { status: 500 })
  }
}
