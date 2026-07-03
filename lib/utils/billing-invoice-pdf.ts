import jsPDF from 'jspdf'
import * as fs from 'fs'
import * as path from 'path'
import { formatDateServer } from './server-date-format'

// Load NotoSans font once at module level for Unicode support (₹, €, £, etc.)
let notoSansBase64: string | null = null
function getNotoSansBase64(): string | null {
  if (notoSansBase64 !== null) return notoSansBase64
  try {
    const fontPath = path.join(process.cwd(), 'node_modules/next/dist/compiled/@vercel/og/noto-sans-v27-latin-regular.ttf')
    if (fs.existsSync(fontPath)) {
      notoSansBase64 = fs.readFileSync(fontPath).toString('base64')
    }
  } catch {
    notoSansBase64 = null
  }
  return notoSansBase64
}

function addNotoSansFont(doc: jsPDF): boolean {
  const b64 = getNotoSansBase64()
  if (!b64) return false
  try {
    doc.addFileToVFS('NotoSans-Regular.ttf', b64)
    doc.addFont('NotoSans-Regular.ttf', 'NotoSans', 'normal')
    return true
  } catch {
    return false
  }
}

interface InvoiceData {
  invoiceNumber?: string
  invoiceId?: string
  issuedDate: Date | string
  dueDate: Date | string
  fromCompany: {
    name: string
    address?: string
    phone?: string
    email?: string
    gstin?: string
  }
  billTo: {
    name?: string
    email?: string
    address?: string
    phone?: string
    gstin?: string
    id?: string
  }
  items: Array<{
    item?: string
    description?: string
    quantity: number
    unitPrice: number
    total: number
  }>
  subtotal: number
  tax?: number | undefined
  total: number
  currency?: string
  logoUrl?: string
}

export async function generateInvoicePDF(invoiceData: InvoiceData, dateFormat: string = 'DD/MM/YYYY'): Promise<Buffer> {
  const fmtDate = (d: Date | string) => formatDateServer(d instanceof Date ? d.toISOString() : d, dateFormat)
  try {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    })

  // Use NotoSans for Unicode support (₹ and other symbols); fall back to helvetica
  const hasNoto = addNotoSansFont(doc)
  const bodyFont = hasNoto ? 'NotoSans' : 'helvetica'
  doc.setFont(bodyFont, 'normal')

  const pageWidth = doc.internal.pageSize.getWidth()
  const margin = 20
  let yPos = 20

  const logoAreaX = margin
  const logoAreaY = yPos - 10
  const logoWidth = 45
  const logoHeight = 30

  // Try to load and render logo from local public folder or URL
  let logoLoaded = false
  if (invoiceData.logoUrl) {
    try {
      let logoBuffer: Buffer | null = null
      let logoFormat = 'PNG'

      if (invoiceData.logoUrl.startsWith('/') || !invoiceData.logoUrl.startsWith('http')) {
        const cleanPath = invoiceData.logoUrl.startsWith('/') ? invoiceData.logoUrl : `/${invoiceData.logoUrl}`
        // Check /public first, then project root (for /uploads/)
        const candidates = [
          path.join(process.cwd(), 'public', cleanPath),
          path.join(process.cwd(), cleanPath),
        ]
        for (const filePath of candidates) {
          if (fs.existsSync(filePath)) {
            logoBuffer = fs.readFileSync(filePath)
            const ext = path.extname(filePath).toLowerCase()
            logoFormat = ext === '.jpg' || ext === '.jpeg' ? 'JPEG' : 'PNG'
            break
          }
        }
      } else {
        // Remote URL
        const res = await fetch(invoiceData.logoUrl)
        if (res.ok) {
          const arr = await res.arrayBuffer()
          logoBuffer = Buffer.from(arr)
          const ct = res.headers.get('content-type') || ''
          logoFormat = ct.includes('jpeg') || ct.includes('jpg') ? 'JPEG' : 'PNG'
        }
      }

      if (logoBuffer) {
        const base64 = logoBuffer.toString('base64')
        doc.addImage(`data:image/${logoFormat.toLowerCase()};base64,${base64}`, logoFormat, logoAreaX, logoAreaY, logoWidth, logoHeight)
        logoLoaded = true
      }
    } catch (error) {
      console.warn('Failed to load logo:', error)
    }
  }

  // Only show placeholder box if no logo was loaded
  if (!logoLoaded) {
    doc.setDrawColor(220, 220, 220)
    doc.setFillColor(245, 245, 245)
    doc.rect(logoAreaX, logoAreaY, logoWidth, logoHeight, 'FD')
    doc.setFontSize(8)
    doc.setTextColor(180, 180, 180)
    doc.text('LOGO', logoAreaX + logoWidth / 2, logoAreaY + logoHeight / 2, { align: 'center' })
    doc.setTextColor(0, 0, 0)
  }

  // Header Section - INVOICE title (top right, aligned to right portion of page)
  doc.setFontSize(32)
  doc.setFont(bodyFont, 'normal')
  const invoiceTitle = 'INVOICE'
  // Position title in the right half of the page, centered within that area
  const rightHalfStart = pageWidth / 2
  const titleX = rightHalfStart + (pageWidth - margin - rightHalfStart) / 2
  doc.text(invoiceTitle, titleX, yPos, { align: 'center' })

  yPos = 50

  // FROM Section (Left Column)
  doc.setFontSize(12)
  doc.setFont(bodyFont, 'normal')
  doc.text('FROM', margin, yPos)
  yPos += 7

  doc.setFont(bodyFont, 'normal')
  doc.setFontSize(14)
  doc.text(invoiceData.fromCompany.name, margin, yPos)
  yPos += 7

  doc.setFont(bodyFont, 'normal')
  doc.setFontSize(11)

  if (invoiceData.fromCompany.phone) {
    doc.text(invoiceData.fromCompany.phone, margin, yPos)
    yPos += 5
  }

  if (invoiceData.fromCompany.email) {
    doc.text(invoiceData.fromCompany.email, margin, yPos)
    yPos += 5
  }

  if (invoiceData.fromCompany.gstin) {
    doc.text(`GSTIN: ${invoiceData.fromCompany.gstin}`, margin, yPos)
    yPos += 7
  }

  // Invoice Details (Right Column) - aligned with INVOICE title
  let rightYPos = 50

  doc.setFont(bodyFont, 'normal')
  doc.setFontSize(11)
  const invoiceNumber = invoiceData.invoiceNumber || invoiceData.invoiceId || '#INV-2025-XXXXXX'
  doc.text(invoiceNumber, pageWidth - margin, rightYPos, { align: 'right' })
  rightYPos += 7

  doc.setFont(bodyFont, 'normal')
  doc.setFontSize(10)
  const issuedDateStr = fmtDate(invoiceData.issuedDate)
  doc.text(`Issued: ${issuedDateStr}`, pageWidth - margin, rightYPos, { align: 'right' })
  rightYPos += 7

  const dueDateStr = fmtDate(invoiceData.dueDate)
  doc.text(`Due: ${dueDateStr}`, pageWidth - margin, rightYPos, { align: 'right' })

  // Horizontal line separator
  yPos = Math.max(yPos, rightYPos + 10)
  doc.setDrawColor(0, 0, 0)
  doc.setLineWidth(0.5)
  doc.line(margin, yPos, pageWidth - margin, yPos)
  yPos += 7

  // BILL TO Section
  doc.setFont(bodyFont, 'normal')
  doc.setFontSize(12)
  doc.text('BILL TO', margin, yPos)
  yPos += 7

  doc.setFont(bodyFont, 'normal')
  doc.setFontSize(11)
  if (invoiceData.billTo.name) {
    doc.text(invoiceData.billTo.name, margin, yPos)
    yPos += 5
  }

  doc.setFont(bodyFont, 'normal')
  doc.setFontSize(10)
  if (invoiceData.billTo.email) {
    doc.text(invoiceData.billTo.email, margin, yPos)
    yPos += 5
  }
  if (invoiceData.billTo.phone) {
    doc.text(invoiceData.billTo.phone, margin, yPos)
    yPos += 5
  }
  if (invoiceData.billTo.address) {
    // Wrap long address text across multiple lines (max width ~85mm)
    const addressLines = doc.splitTextToSize(invoiceData.billTo.address, pageWidth / 2 - margin)
    addressLines.forEach((line: string) => {
      doc.text(line, margin, yPos)
      yPos += 5
    })
  }
  if (invoiceData.billTo.gstin) {
    doc.text(`GSTIN: ${invoiceData.billTo.gstin}`, margin, yPos)
    yPos += 5
  }
  yPos += 2

  // Horizontal line separator before items table
  doc.line(margin, yPos, pageWidth - margin, yPos)
  yPos += 7

  // Items Table Header
  doc.setFont(bodyFont, 'normal')
  doc.setFontSize(10)
  doc.text('PLAN', margin, yPos)
  doc.text('QUANTITY', margin + 50, yPos)
  doc.text('UNIT PRICE', margin + 95, yPos)
  doc.text('TOTAL', pageWidth - margin, yPos, { align: 'right' })
  yPos += 5

  // Table header underline
  doc.line(margin, yPos, pageWidth - margin, yPos)
  yPos += 5

  // Items Rows
  doc.setFont(bodyFont, 'normal')
  doc.setFontSize(10)
  
  invoiceData.items.forEach((item) => {
    const itemDescription = item.item || item.description || ''
    doc.text(itemDescription, margin, yPos)
    doc.text(String(item.quantity), margin + 50, yPos)
    
    // Format currency
    const currency = invoiceData.currency || 'USD'
    const currencySymbol = getCurrencySymbol(currency)
    doc.text(`${currencySymbol}${item.unitPrice.toFixed(2)}`, margin + 95, yPos)
    doc.text(`${currencySymbol}${item.total.toFixed(2)}`, pageWidth - margin, yPos, { align: 'right' })
    yPos += 6
  })

  // Horizontal line after items
  yPos += 2
  doc.line(margin, yPos, pageWidth - margin, yPos)
  yPos += 7

  // Totals Section (Right aligned)
  const totalsStartX = pageWidth - margin - 50
  
  doc.setFont(bodyFont, 'normal')
  doc.setFontSize(10)
  doc.text('Subtotal', totalsStartX, yPos)
  doc.text(`${getCurrencySymbol(invoiceData.currency || 'USD')}${invoiceData.subtotal.toFixed(2)}`, pageWidth - margin, yPos, { align: 'right' })
  yPos += 6

  if (invoiceData.tax && invoiceData.tax > 0) {
    doc.text(`GST (18%)`, totalsStartX, yPos)
    doc.text(`${getCurrencySymbol(invoiceData.currency || 'USD')}${invoiceData.tax.toFixed(2)}`, pageWidth - margin, yPos, { align: 'right' })
    yPos += 6
  }

  doc.setFont(bodyFont, 'normal')
  doc.setFontSize(11)
  doc.text('Total', totalsStartX, yPos)
  doc.text(`${getCurrencySymbol(invoiceData.currency || 'USD')}${invoiceData.total.toFixed(2)}`, pageWidth - margin, yPos, { align: 'right' })

  // Footer Section
  const pageHeight = doc.internal.pageSize.getHeight()
  const footerY = pageHeight - 35

  doc.setDrawColor(200, 200, 200)
  doc.setLineWidth(0.3)
  doc.line(margin, footerY - 5, pageWidth - margin, footerY - 5)

  doc.setFont(bodyFont, 'normal')
  doc.setFontSize(10)
  doc.text(invoiceData.fromCompany.name, pageWidth / 2, footerY, { align: 'center' })

  doc.setFont(bodyFont, 'normal')
  doc.setFontSize(9)
  const footerLine1Parts = []
  if (invoiceData.fromCompany.phone) footerLine1Parts.push(`Mobile: ${invoiceData.fromCompany.phone}`)
  if (invoiceData.fromCompany.email) footerLine1Parts.push(`Email: ${invoiceData.fromCompany.email}`)
  if (footerLine1Parts.length > 0) {
    doc.text(footerLine1Parts.join('  |  '), pageWidth / 2, footerY + 6, { align: 'center' })
  }

  if (invoiceData.fromCompany.address) {
    doc.text(invoiceData.fromCompany.address, pageWidth / 2, footerY + 12, { align: 'center' })
  }

  if (invoiceData.fromCompany.gstin) {
    doc.text(`GSTIN: ${invoiceData.fromCompany.gstin}`, pageWidth / 2, footerY + 18, { align: 'center' })
  }

    // Convert to Buffer
    const pdfOutput = doc.output('arraybuffer')
    const buffer = Buffer.from(pdfOutput)
    
    if (!buffer || buffer.length === 0) {
      throw new Error('Generated PDF buffer is empty')
    }
    
    return buffer
  } catch (error) {
    console.error('Error in generateInvoicePDF:', error)
    throw new Error(`Failed to generate invoice PDF: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

// Helper function to get currency symbol
function getCurrencySymbol(currency: string): string {
  const currencyMap: { [key: string]: string } = {
    'USD': '$',
    'INR': '₹',
    'EUR': '€',
    'GBP': '£',
    'JPY': '¥',
    'CAD': 'C$',
    'AUD': 'A$',
  }
  return currencyMap[currency.toUpperCase()] || currency + ' '
}

export async function generateRazorpayInvoicePDF(invoice: any, company: any): Promise<Buffer> {
  const invoiceData: InvoiceData = {
    invoiceNumber: invoice.id,
    invoiceId: invoice.id,
    issuedDate: new Date(invoice.created_at * 1000),
    dueDate: new Date(invoice.created_at * 1000),
    fromCompany: {
      name: company?.name || 'Company',
      address: company?.address || '',
      phone: company?.phone || '',
      email: company?.email || '',
    },
    billTo: {
      name: (invoice as any).name || '',
      email: (invoice as any).email || '',
      id: invoice.receipt || '',
    },
    items: [
      {
        item: invoice.description || 'Payment',
        description: invoice.description || 'Payment',
        quantity: 1,
        unitPrice: invoice.amount ? Number(invoice.amount) / 100 : 0,
        total: invoice.amount ? Number(invoice.amount) / 100 : 0,
      }
    ],
    subtotal: invoice.amount ? Number(invoice.amount) / 100 : 0,
    tax: 0,
    total: invoice.amount ? Number(invoice.amount) / 100 : 0,
    currency: invoice.currency || 'INR',
    logoUrl: company?.logoUrl,
  }

  return generateInvoicePDF(invoiceData)
}

export async function generateRazorpayPaymentPDF(payment: any, company: any): Promise<Buffer> {
  const invoiceData: InvoiceData = {
    invoiceNumber: payment.id,
    invoiceId: payment.id,
    issuedDate: new Date(payment.created_at * 1000),
    dueDate: new Date(payment.created_at * 1000),
    fromCompany: {
      name: company?.name || 'Company',
      address: company?.address || '',
      phone: company?.phone || '',
      email: company?.email || '',
    },
    billTo: {
      name: payment.name || '',
      email: payment.email || '',
      id: payment.order_id || payment.id,
    },
    items: [
      {
        item: payment.description || 'Payment',
        description: payment.description || 'Payment',
        quantity: 1,
        unitPrice: payment.amount ? Number(payment.amount) / 100 : 0,
        total: payment.amount ? Number(payment.amount) / 100 : 0,
      }
    ],
    subtotal: payment.amount ? Number(payment.amount) / 100 : 0,
    tax: 0,
    total: payment.amount ? Number(payment.amount) / 100 : 0,
    currency: payment.currency || 'INR',
    logoUrl: company?.logoUrl,
  }

  return generateInvoicePDF(invoiceData)
}

export async function generateSubscriptionPaymentPDF(payment: any, company: any): Promise<Buffer> {
  // Extract GST breakdown from paymentDetails JSON if available
  let gstAmount = 0
  let baseAmount = Number(payment.amount) || 0

  try {
    const details = typeof payment.paymentDetails === 'string'
      ? JSON.parse(payment.paymentDetails)
      : (payment.paymentDetails || {})
    if (details.gstAmount && Number(details.gstAmount) > 0) {
      gstAmount = Number(details.gstAmount)
      baseAmount = details.baseAmount ? Number(details.baseAmount) : baseAmount - gstAmount
    }
  } catch {
    // paymentDetails not parseable — use total amount with no GST breakdown
  }

  const totalAmount = Number(payment.amount) || 0
  const planLabel = `${payment.subscriptionPlan || 'Subscription'} - ${payment.billingCycle || ''}`
  const currency = (payment.currency || 'INR').toUpperCase()
  const invoiceNumber = `INV-${payment.createdAt.getFullYear()}-${String(payment.createdAt.getMonth() + 1).padStart(2, '0')}-${payment.id.slice(-6).toUpperCase()}`

  const fmt = (n: number) => {
    const sym = currency === 'INR' ? '₹' : currency === 'USD' ? '$' : currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : currency + ' '
    return `${sym}${n.toFixed(2)}`
  }

  const issuedStr = payment.createdAt instanceof Date ? payment.createdAt.toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' }) : String(payment.createdAt)
  const dueDate = payment.endDate || payment.createdAt
  const dueStr = dueDate instanceof Date ? dueDate.toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' }) : String(dueDate)

  // Load logo as base64
  let logoHtml = ''
  try {
    const logoPath = path.join(process.cwd(), 'public', 'uploads', 'company-logos', 'MSLOGO.png')
    if (fs.existsSync(logoPath)) {
      const b64 = fs.readFileSync(logoPath).toString('base64')
      logoHtml = `<img src="data:image/png;base64,${b64}" style="height:60px;object-fit:contain;" />`
    }
  } catch { /* no logo */ }

  const billToLines = [
    company?.name,
    company?.email,
    company?.phone,
    [company?.address, company?.city, company?.state, company?.zipCode].filter(Boolean).join(', '),
    company?.taxRegistrationNumber ? `GSTIN: ${company.taxRegistrationNumber}` : null,
  ].filter(Boolean).map(l => `<div>${l}</div>`).join('')

  const gstRow = gstAmount > 0 ? `<tr><td>GST (18%)</td><td class="r">${fmt(gstAmount)}</td></tr>` : ''

  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"/>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: Helvetica, Arial, sans-serif; font-size: 11px; color: #000; background: #fff; }
  .page { padding: 20mm; width: 210mm; min-height: 297mm; }
  .top { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 30px; }
  .logo-box { width: 60mm; height: 22mm; display: flex; align-items: flex-start; }
  .logo-box img { max-width: 100%; max-height: 100%; object-fit: contain; object-position: left top; }
  .invoice-title { font-size: 32px; font-weight: 400; letter-spacing: 1px; line-height: 1; padding-top: 0; }
  .from-row { display: flex; justify-content: space-between; margin-bottom: 8px; }
  .label { font-size: 12px; font-weight: bold; margin-bottom: 5px; }
  .bold { font-weight: bold; }
  .bold14 { font-weight: bold; font-size: 14px; }
  .text11 { font-size: 11px; line-height: 1.7; }
  hr { border: none; border-top: 0.5px solid #000; margin: 8px 0; }
  .bill-to { margin-bottom: 8px; }
  table.items { width: 100%; border-collapse: collapse; margin-top: 8px; }
  table.items th { font-size: 10px; font-weight: bold; text-align: left; padding: 5px 0; border-bottom: 0.5px solid #000; }
  table.items th.r { text-align: right; }
  table.items td { font-size: 10px; padding: 6px 0; }
  table.items td.r { text-align: right; }
  .totals { margin-top: 10px; float: right; width: 160px; }
  .totals table { width: 100%; border-collapse: collapse; }
  .totals td { font-size: 10px; padding: 3px 0; }
  .totals td.r { text-align: right; }
  .totals .total-bold td { font-weight: bold; font-size: 11px; }
  .footer { position: fixed; bottom: 10mm; left: 20mm; right: 20mm; text-align: center; font-size: 9px; color: #333; border-top: 0.3px solid #ccc; padding-top: 6px; }
</style>
</head><body><div class="page">

  <!-- Top: Logo + INVOICE title -->
  <div class="top">
    <div class="logo-box">${logoHtml}</div>
    <div class="invoice-title">INVOICE</div>
  </div>

  <!-- FROM + Invoice number -->
  <div class="from-row">
    <div>
      <div class="label">FROM</div>
      <div class="bold14">MICROLENT SYSTEMS PRIVATE LIMITED</div>
      <div class="text11">
        9251643282<br/>
        sales@ductarchitect.in<br/>
        GSTIN: 08AAJCM3613P1Z1
      </div>
    </div>
    <div style="text-align:right;">
      <div class="bold" style="font-size:11px;">${invoiceNumber}</div>
      <div class="text11">Issued: ${issuedStr}<br/>Due: ${dueStr}</div>
    </div>
  </div>

  <hr/>

  <!-- BILL TO -->
  <div class="bill-to">
    <div class="label">BILL TO</div>
    <div class="text11">${billToLines}</div>
  </div>

  <hr/>

  <!-- Items table -->
  <table class="items">
    <thead>
      <tr>
        <th>PLAN</th>
        <th class="r">QUANTITY</th>
        <th class="r">UNIT PRICE</th>
        <th class="r">TOTAL</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>${planLabel}</td>
        <td class="r">1</td>
        <td class="r">${fmt(baseAmount)}</td>
        <td class="r">${fmt(baseAmount)}</td>
      </tr>
    </tbody>
  </table>

  <hr style="margin-top:6px;"/>

  <!-- Totals -->
  <div class="totals">
    <table>
      <tr><td>Subtotal</td><td class="r">${fmt(baseAmount)}</td></tr>
      ${gstRow}
      <tr class="total-bold"><td>Total</td><td class="r">${fmt(totalAmount)}</td></tr>
    </table>
  </div>

  <div style="clear:both;"></div>

  <!-- Footer -->
  <div class="footer">
    MICROLENT SYSTEMS PRIVATE LIMITED &nbsp;|&nbsp; Mobile: 9251643282 &nbsp;|&nbsp; Email: sales@ductarchitect.in<br/>
    GSTIN: 08AAJCM3613P1Z1
  </div>

</div></body></html>`

  // Use puppeteer to render HTML → PDF (handles ₹ and all Unicode natively)
  const puppeteer = await import('puppeteer')
  const browser = await puppeteer.default.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] })
  try {
    const page = await browser.newPage()
    await page.setContent(html, { waitUntil: 'domcontentloaded', timeout: 15000 })
    const pdfBuffer = await page.pdf({ format: 'A4', printBackground: true, margin: { top: '0', right: '0', bottom: '0', left: '0' } })
    return Buffer.from(pdfBuffer)
  } finally {
    await browser.close()
  }
}
