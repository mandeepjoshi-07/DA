import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { generateSubscriptionPaymentPDF, generateInvoicePDF } from "@/lib/utils/billing-invoice-pdf"
import { getCompanyDateFormat } from "@/lib/utils/server-date-format"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id: invoiceId } = await params
    if (!invoiceId) {
      return NextResponse.json({ success: false, error: "Invoice ID is required" }, { status: 400 })
    }

    const pdfResponse = (pdf: Buffer, filename: string) =>
      new NextResponse(new Uint8Array(pdf), {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${filename}"`,
          'Content-Length': pdf.length.toString(),
        },
      })

    // Try subscription payment first
    const payment = await prisma.subscriptionPayment.findFirst({
      where: { id: invoiceId, companyId: user.companyId || undefined },
      include: {
        company: {
          select: {
            name: true, email: true, phone: true,
            address: true, city: true, state: true, zipCode: true,
            taxRegistrationNumber: true,
            logoUrl: true, currency: true,
          }
        },
      },
    })

    if (payment) {
      const pdf = await generateSubscriptionPaymentPDF(payment, payment.company)
      return pdfResponse(pdf, `invoice-${payment.id}.pdf`)
    }

    // Fall back to regular invoice
    const invoice = await prisma.invoice.findFirst({
      where: { id: invoiceId, companyId: user.companyId as any },
      include: {
        items: true,
        company: { select: { name: true, email: true, phone: true, address: true, logoUrl: true, currency: true } },
      },
    })

    if (invoice) {
      const companyDateFormat = user.companyId ? await getCompanyDateFormat(user.companyId) : 'DD/MM/YYYY'
      const pdf = await generateInvoicePDF({
        invoiceNumber:  invoice.invoiceNumber || invoice.id,
        invoiceId:      invoice.id,
        issuedDate:     invoice.issueDate,
        dueDate:        invoice.dueDate,
        fromCompany: {
          name:    invoice.company?.name    || '',
          email:   invoice.company?.email   || '',
          phone:   invoice.company?.phone   || '',
          address: invoice.company?.address || '',
        },
        billTo: { name: invoice.clientName || '', email: invoice.clientEmail || '' },
        items: invoice.items.map(i => ({
          description: i.description || '',
          quantity:    Number(i.quantity)  || 0,
          unitPrice:   Number(i.unitPrice) || 0,
          total:       Number(i.total)     || 0,
        })),
        subtotal: Number(invoice.subtotal) || 0,
        tax:      Number(invoice.tax)      || 0,
        total:    Number(invoice.total)    || 0,
        currency: invoice.company?.currency || 'INR',
        logoUrl:  invoice.company?.logoUrl  || undefined,
      }, companyDateFormat)
      return pdfResponse(pdf, `invoice-${invoice.invoiceNumber || invoiceId}.pdf`)
    }

    return NextResponse.json({ success: false, error: `Invoice not found: ${invoiceId}` }, { status: 404 })
  } catch (error) {
    console.error("Error downloading invoice:", error)
    return NextResponse.json({ success: false, error: "Failed to download invoice" }, { status: 500 })
  }
}
