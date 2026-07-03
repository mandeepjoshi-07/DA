import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { emailService } from "@/lib/services/email.service"
import { getCompanyDateFormat, formatDateServer } from "@/lib/utils/server-date-format"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { id } = await params
    if (!id) return NextResponse.json({ success: false, error: "Quotation ID is required" }, { status: 400 })

    const quotation = await prisma.quotation.findFirst({
      where: { id, companyId: user.companyId as any },
      include: {
        items: true,
        company: { select: { id: true, name: true, email: true, phone: true, address: true } },
      },
    })

    if (!quotation) return NextResponse.json({ success: false, error: "Quotation not found" }, { status: 404 })

    if (!quotation.clientEmail) {
      return NextResponse.json({ success: false, error: "Client email is not available. Please update client information." }, { status: 400 })
    }

    if (!emailService) {
      return NextResponse.json({ success: false, error: "Email service is not configured" }, { status: 500 })
    }

    const companyDateFormat = user.companyId ? await getCompanyDateFormat(user.companyId) : 'DD/MM/YYYY'
    const emailHTML = generateQuotationEmailHTML(quotation, companyDateFormat)

    const emailSent = await emailService.sendEmail({
      to: quotation.clientEmail,
      subject: `Quotation ${quotation.quotationNumber} from ${quotation.company?.name || "Company"}`,
      html: emailHTML,
      isHtml: true,
    })

    if (!emailSent) {
      return NextResponse.json({ success: false, error: "Failed to send email. Please check email configuration." }, { status: 500 })
    }

    // Mark as sent if still draft
    if (quotation.status === "draft") {
      await prisma.quotation.update({ where: { id }, data: { status: "sent" } })
    }

    return NextResponse.json({ success: true, message: `Quotation sent successfully to ${quotation.clientEmail}` })
  } catch (error) {
    console.error("Send quotation email error:", error)
    return NextResponse.json({ success: false, error: "Failed to send email" }, { status: 500 })
  }
}

function generateQuotationEmailHTML(quotation: any, dateFormat: string): string {
  const formatDate = (d: string | Date) => formatDateServer(d instanceof Date ? d.toISOString() : d, dateFormat)
  const currency = quotation.currency || "INR"
  const formatAmt = (n: number) =>
    `${currency} ${Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

  const sectionLabel: Record<string, string> = {
    ac: "AC / VRF / VRV Systems",
    other: "Other Inventory",
    labour: "Labour & Installation",
    transport: "Transportation & Freight",
    charges: "Other Charges",
  }

  const sections = ["ac", "other", "labour", "transport", "charges"]
  const itemsBySection: Record<string, any[]> = {}
  for (const s of sections) {
    const items = (quotation.items || []).filter((i: any) => i.section === s)
    if (items.length) itemsBySection[s] = items
  }
  const unsectioned = (quotation.items || []).filter((i: any) => !i.section)

  const renderSection = (label: string, items: any[]) => `
    <tr><td colspan="4" style="background:#f1f5f9;padding:8px 12px;font-weight:700;font-size:13px;color:#1e293b;">${label}</td></tr>
    ${items.map((item: any) => `
      <tr>
        <td style="padding:7px 12px;color:#374151;border-bottom:1px solid #e5e7eb;">${item.description}</td>
        <td style="padding:7px 12px;text-align:center;color:#6b7280;border-bottom:1px solid #e5e7eb;">${Number(item.quantity)}</td>
        <td style="padding:7px 12px;text-align:right;color:#6b7280;border-bottom:1px solid #e5e7eb;">${formatAmt(Number(item.unitPrice))}</td>
        <td style="padding:7px 12px;text-align:right;font-weight:600;color:#111827;border-bottom:1px solid #e5e7eb;">${formatAmt(Number(item.total))}</td>
      </tr>`).join("")}`

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>Quotation ${quotation.quotationNumber}</title></head>
<body style="font-family:Arial,sans-serif;line-height:1.6;color:#333;max-width:680px;margin:0 auto;padding:20px;">

<div style="background:#1e40af;padding:24px 28px;border-radius:8px 8px 0 0;">
  <h1 style="margin:0;color:#fff;font-size:22px;">Quotation</h1>
  <p style="margin:4px 0 0;color:#bfdbfe;font-size:14px;">${quotation.quotationNumber}</p>
</div>

<div style="background:#fff;border:1px solid #e5e7eb;border-top:none;padding:24px 28px;border-radius:0 0 8px 8px;">
  <p>Dear ${quotation.clientName},</p>
  <p>Please find your quotation details below:</p>

  <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:20px 0;padding:16px;background:#f8fafc;border-radius:6px;border:1px solid #e2e8f0;">
    <div>
      <p style="margin:0 0 4px;font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:.05em;">Quotation Date</p>
      <p style="margin:0;font-weight:600;color:#111827;">${formatDate(quotation.quotationDate)}</p>
    </div>
    <div>
      <p style="margin:0 0 4px;font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:.05em;">Valid Until</p>
      <p style="margin:0;font-weight:600;color:#111827;">${formatDate(quotation.dueDate)}</p>
    </div>
    ${quotation.paymentTerms ? `<div>
      <p style="margin:0 0 4px;font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:.05em;">Payment Terms</p>
      <p style="margin:0;font-weight:600;color:#111827;">${quotation.paymentTerms} Days</p>
    </div>` : ""}
  </div>

  <h3 style="font-size:14px;color:#1e293b;margin:20px 0 8px;">Items</h3>
  <table style="width:100%;border-collapse:collapse;font-size:13px;">
    <thead>
      <tr style="background:#1e40af;">
        <th style="padding:9px 12px;text-align:left;color:#fff;font-weight:600;">Description</th>
        <th style="padding:9px 12px;text-align:center;color:#fff;font-weight:600;">Qty</th>
        <th style="padding:9px 12px;text-align:right;color:#fff;font-weight:600;">Rate</th>
        <th style="padding:9px 12px;text-align:right;color:#fff;font-weight:600;">Amount</th>
      </tr>
    </thead>
    <tbody>
      ${Object.entries(itemsBySection).map(([s, items]) => renderSection(sectionLabel[s] || s, items)).join("")}
      ${unsectioned.length ? unsectioned.map((item: any) => `
        <tr>
          <td style="padding:7px 12px;color:#374151;border-bottom:1px solid #e5e7eb;">${item.description}</td>
          <td style="padding:7px 12px;text-align:center;color:#6b7280;border-bottom:1px solid #e5e7eb;">${Number(item.quantity)}</td>
          <td style="padding:7px 12px;text-align:right;color:#6b7280;border-bottom:1px solid #e5e7eb;">${formatAmt(Number(item.unitPrice))}</td>
          <td style="padding:7px 12px;text-align:right;font-weight:600;color:#111827;border-bottom:1px solid #e5e7eb;">${formatAmt(Number(item.total))}</td>
        </tr>`).join("") : ""}
    </tbody>
  </table>

  <div style="margin-top:16px;display:flex;justify-content:flex-end;">
    <table style="font-size:13px;min-width:220px;">
      ${Number(quotation.tax) > 0 ? `<tr><td style="padding:4px 12px;color:#6b7280;">Subtotal</td><td style="padding:4px 12px;text-align:right;color:#374151;">${formatAmt(Number(quotation.subtotal))}</td></tr>
      <tr><td style="padding:4px 12px;color:#6b7280;">Tax (GST)</td><td style="padding:4px 12px;text-align:right;color:#374151;">${formatAmt(Number(quotation.tax))}</td></tr>` : ""}
      <tr style="background:#1e40af;">
        <td style="padding:10px 12px;color:#fff;font-weight:700;font-size:14px;">Total</td>
        <td style="padding:10px 12px;text-align:right;color:#fff;font-weight:700;font-size:14px;">${formatAmt(Number(quotation.total))}</td>
      </tr>
    </table>
  </div>

  ${quotation.notes ? `<div style="margin-top:20px;padding:12px;background:#fefce8;border:1px solid #fde68a;border-radius:6px;">
    <p style="margin:0 0 4px;font-size:11px;font-weight:700;color:#92400e;">NOTES</p>
    <p style="margin:0;font-size:13px;color:#78350f;">${quotation.notes}</p>
  </div>` : ""}

  <p style="margin-top:24px;">If you have any questions, please don't hesitate to contact us.</p>
  <p>Best regards,<br><strong>${quotation.company?.name || "Company"}</strong></p>
</div>

<div style="margin-top:16px;padding:12px;text-align:center;color:#9ca3af;font-size:12px;">
  <p style="margin:0;">This is an automated email. ${quotation.company?.email ? `Contact us at ${quotation.company.email}` : ""}</p>
</div>
</body></html>`
}
