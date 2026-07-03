import { NextRequest, NextResponse } from 'next/server'
import puppeteer from 'puppeteer'
import { getAuthenticatedUser } from '@/lib/auth'
import { getCompanyCurrencyConfig, SUPPORTED_CURRENCIES } from '@/lib/utils/currency-config'
import { CURRENCIES } from '@/lib/constants/preferences'
import { prisma } from '@/lib/db'
import { getCompanyDateFormat, formatDateServer } from '@/lib/utils/server-date-format'
import { readFile } from 'fs/promises'
import { join } from 'path'
import { existsSync, mkdirSync } from 'fs'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    
    if (!id) {
      return NextResponse.json({ success: false, error: "Purchase order ID is required" }, { status: 400 })
    }

    // Fetch purchase order with all related data
    const purchaseOrder = await prisma.purchaseOrder.findFirst({
      where: {
        id: id,
        companyId: user.companyId as any,
      },
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
            contactPerson: true,
            email: true,
            phone: true,
            address: true,
          },
        },
        items: {
          include: {
            item: {
              select: {
                id: true,
                name: true,
                unit: true,
                brand: true,
                model: true,
              },
            },
          },
        },
        company: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            address: true,
            logoUrl: true,
            currency: true,
          },
        },
      },
    })

    if (!purchaseOrder) {
      return NextResponse.json({ success: false, error: "Purchase order not found" }, { status: 404 })
    }

    // Get company config (for separator/format preferences), then override with PO currency
    const companyCurrencyConfig = await getCompanyCurrencyConfig(user.companyId as string)
    const poCurrencyCode = (purchaseOrder.currency as string | null)?.trim()
    let currencyConfig = companyCurrencyConfig
    if (poCurrencyCode && poCurrencyCode !== companyCurrencyConfig.currency) {
      const match = CURRENCIES.find(c => c.value === poCurrencyCode)
        ?? SUPPORTED_CURRENCIES.find(c => c.code === poCurrencyCode)
      if (match) {
        currencyConfig = {
          ...companyCurrencyConfig,
          currency: poCurrencyCode,
          currencySymbol: match.symbol,
          currencyName: 'label' in match ? match.label : match.name,
          decimalPlaces: 'decimalPlaces' in match ? match.decimalPlaces : 2,
        }
      }
    }

    // The ₹ symbol may be stored as ??? in DB (charset issue) — always use ASCII-safe symbols for PDF
    const PDF_SAFE_SYMBOLS: Record<string, string> = { INR: 'Rs.', USD: '$', EUR: 'EUR ', GBP: 'GBP ', AED: 'AED ', JPY: 'JPY ' }
    const effectiveCurrency = currencyConfig.currency || 'INR'
    currencyConfig = { ...currencyConfig, currencySymbol: PDF_SAFE_SYMBOLS[effectiveCurrency] ?? currencyConfig.currencySymbol }
    
    const companyDateFormat = user.companyId ? await getCompanyDateFormat(user.companyId) : 'DD/MM/YYYY'

    // Handle company logo - convert to base64 if exists
    let logoBase64 = null
    if (purchaseOrder.company?.logoUrl) {
      try {
        const logoPath = purchaseOrder.company.logoUrl.startsWith('/') 
          ? purchaseOrder.company.logoUrl.substring(1) 
          : purchaseOrder.company.logoUrl
        
        const fullPath = join(process.cwd(), 'public', logoPath)
        const logoBuffer = await readFile(fullPath)
        const fileExtension = logoPath.split('.').pop()?.toLowerCase() || 'png'
        logoBase64 = `data:image/${fileExtension};base64,${logoBuffer.toString('base64')}`
      } catch (error) {
        console.warn('Failed to read company logo:', error)
      }
    }
    
    // Generate HTML with Tailwind CSS and inline styles
    // Replace ₹ (U+20B9) in the entire HTML — Puppeteer's bundled Chromium on Windows
    // has no font covering this glyph, so sanitize at the HTML level as a safety net.
    const rawHtml = generatePurchaseOrderHTML(purchaseOrder, currencyConfig, logoBase64, companyDateFormat)
    // U+20B9 = ₹, replace at HTML level regardless of encoding source
    const htmlContent = rawHtml.replace(/₹/gi, 'Rs.').replace(/[^\x00-\x7F]/g, (ch) => {
      // Keep common safe chars (£ € etc as-is won't render either, replace all non-ASCII with safe fallback)
      const code = ch.codePointAt(0) || 0
      if (code === 0x20B9) return 'Rs.'  // ₹
      if (code === 0x20AC) return 'EUR'  // €
      if (code === 0xA3)  return 'GBP'  // £
      if (code === 0xA5)  return 'JPY'  // ¥
      return ch
    })

    // Launch Puppeteer
    const cacheFolderPath = join(process.cwd(), 'public', 'cache')
    if (!existsSync(cacheFolderPath)) {
      mkdirSync(cacheFolderPath)
    }
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    })
    
    const page = await browser.newPage()
    
    // Set content and wait for fonts to load
    await page.setContent(htmlContent, { waitUntil: 'networkidle0' })
    
    // Generate PDF
    const pdfBuffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: {
        top: '20mm',
        right: '20mm',
        bottom: '20mm',
        left: '20mm'
      }
    })
    
    await browser.close()
    
    // Return PDF as response
    return new NextResponse(Buffer.from(pdfBuffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="purchase-order-${purchaseOrder.orderNumber}.pdf"`
      }
    })
    
  } catch (error) {
    console.error('PDF generation error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to generate PDF' },
      { status: 500 }
    )
  }
}

function generatePurchaseOrderHTML(purchaseOrder: any, currencyConfig: any, logoBase64: string | null, dateFormat: string = 'DD/MM/YYYY'): string {
  const formatDate = (dateString: string | Date) => formatDateServer(dateString instanceof Date ? dateString.toISOString() : dateString, dateFormat)
  const formatCurrency = (amount: number) => {
    const { symbolPosition, thousandSeparator, decimalSeparator, decimalPlaces } = currencyConfig
    const formattedNumber = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: decimalPlaces,
      maximumFractionDigits: decimalPlaces
    }).format(amount)

    const numberWithSeparators = formattedNumber.replace(/,/g, thousandSeparator).replace(/\./g, decimalSeparator)

    const rawSymbol: string = currencyConfig.currencySymbol || ''
    const symbolPosition2 = symbolPosition || 'before'
    const raw = symbolPosition2 === 'before'
      ? `${rawSymbol}${numberWithSeparators}`
      : `${numberWithSeparators}${rawSymbol}`

    return raw.replace(/[^\x00-\x7F]+/g, 'Rs.')
  }


  const subtotal = Number(purchaseOrder.totalAmount || 0)
  const taxAmount = Number(purchaseOrder.taxAmount || 0)
  const taxRateVal = Number(purchaseOrder.taxRate || 0)
  const grandTotal = subtotal + taxAmount

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Purchase Order ${purchaseOrder.orderNumber}</title>
        <style>
            * {
                margin: 0;
                padding: 0;
                box-sizing: border-box;
            }

            body {
                font-family: 'Segoe UI', Arial, 'Noto Sans', 'Liberation Sans', sans-serif;
                background-color: #faf9f6;
                color: #1a1a1a;
                line-height: 1.6;
            }
            
            .po-container {
                max-width: 800px;
                margin: 0 auto;
                background: white;
                padding: 30px;
                min-height: 100vh;
                page-break-inside: avoid;
            }
            
            .header-row {
                display: flex;
                justify-content: space-between;
                align-items: center;
                margin-bottom: 20px;
            }
            
            .logo-section {
                flex: 1;
                text-align: left;
            }
            
            .po-title-section {
                flex: 1;
                text-align: center;
            }
            
            .po-title-section h1 {
                font-size: 36px;
                font-weight: 300;
                color: #1a1a1a;
                margin: 0;
                font-family: 'Times New Roman', serif;
            }
            
            .header-with-logo {
                text-align: left;
                margin-bottom: 0;
            }
            
            .company-logo-img {
                max-height: 80px;
                max-width: 200px;
            }
            
            .main-header {
                display: flex;
                justify-content: space-between;
                align-items: flex-start;
                margin-bottom: 30px;
                padding-bottom: 15px;
                border-bottom: 1px solid #e5e5e5;
            }
            
            .from-section {
                flex: 1;
            }
            
            .section-heading {
                font-weight: 600;
                font-size: 14px;
                color: #1a1a1a;
                margin-bottom: 8px;
                text-transform: uppercase;
                letter-spacing: 0.5px;
            }
            
            .company-name {
                font-size: 18px;
                font-weight: 600;
                color: #1a1a1a;
                margin-bottom: 8px;
            }
            
            .company-text {
                color: #666;
                font-size: 14px;
                line-height: 1.5;
                margin-bottom: 4px;
            }
            
            .po-info {
                text-align: right;
                flex: 1;
            }
            
            .po-number {
                font-size: 18px;
                font-weight: 600;
                color: #1a1a1a;
                margin-bottom: 8px;
            }
            
            .po-meta {
                font-size: 14px;
                color: #666;
                margin-bottom: 4px;
            }
            
            .bill-to-section {
                margin: 20px 0;
                padding: 0;
                background: transparent;
                border: none;
            }
            
            .supplier-name {
                font-size: 16px;
                font-weight: 600;
                color: #1a1a1a;
                margin-bottom: 8px;
            }
            
            .items-table {
                width: 100%;
                border-collapse: collapse;
                margin: 20px 0;
            }
            
            .items-table th {
                text-align: left;
                padding: 12px 0;
                border-bottom: 1px solid #e5e5e5;
                font-weight: 600;
                font-size: 14px;
                color: #1a1a1a;
                text-transform: uppercase;
                letter-spacing: 0.5px;
            }
            
            .items-table th:not(:first-child) {
                text-align: right;
            }
            
            .items-table td {
                padding: 12px 0;
                border-bottom: 1px solid #f0f0f0;
                font-size: 14px;
                color: #666;
            }
            
            .items-table td:not(:first-child) {
                text-align: right;
            }
            
            .items-table tr:last-child td {
                border-bottom: 1px solid #e5e5e5;
            }
            
            .totals-section {
                margin-top: 20px;
                display: flex;
                justify-content: flex-end;
            }
            
            .totals-table {
                width: 250px;
                border-collapse: collapse;
            }
            
            .totals-table td {
                padding: 8px 0;
                font-size: 14px;
                border-bottom: 1px solid #f0f0f0;
            }
            
            .totals-table td:first-child {
                text-align: left;
                color: #666;
            }
            
            .totals-table td:last-child {
                text-align: right;
                color: #1a1a1a;
                font-weight: 500;
            }
            
            .totals-table .total-row {
                border-top: 1px solid #e5e5e5;
                font-weight: 600;
                font-size: 16px;
                color: #1a1a1a;
            }
            
            .notes-section {
                margin-top: 30px;
                padding: 20px;
                background: #f8f8f8;
                border-left: 4px solid #1a1a1a;
            }
            
            .notes-text {
                color: #666;
                font-size: 14px;
                line-height: 1.5;
                margin-bottom: 4px;
            }
            
            .footer {
                margin-top: 40px;
                padding-top: 20px;
                border-top: 1px solid #e5e5e5;
                text-align: center;
            }
            
            .thank-you {
                font-size: 18px;
                font-weight: 300;
                color: #1a1a1a;
                margin-bottom: 10px;
            }
            
            .footer-text {
                color: #666;
                font-size: 14px;
            }
        </style>
    </head>
    <body>
        <div class="po-container">
            <!-- Header Row with PO Title and Logo -->
            <div class="header-row">
                <div class="po-title-section" style="text-align:left;">
                    <h1>PURCHASE ORDER</h1>
                </div>

                <div class="logo-section" style="text-align:right;">
                    ${logoBase64 ? `
                        <img src="${logoBase64}" alt="Company Logo" class="company-logo-img">
                    ` : ''}
                </div>
            </div>
            
            <!-- Main Header -->
            <div class="main-header">
                <div class="from-section">
                    <div class="section-heading">FROM</div>
                    <div class="company-name">${purchaseOrder.company?.name || 'Company Name'}</div>
                    <div class="company-text">${purchaseOrder.company?.address || 'Company Address'}</div>
                    <div class="company-text">${purchaseOrder.company?.phone || 'Phone Number'}</div>
                    <div class="company-text">${purchaseOrder.company?.email || 'company@email.com'}</div>
                </div>
                
                <div class="po-info">
                    <div class="po-number">PO No: ${purchaseOrder.orderNumber}</div>
                    <div class="po-meta">Order Date: ${formatDate(purchaseOrder.orderDate)}</div>
                    ${purchaseOrder.expectedDeliveryDate ? `<div class="po-meta">Expected Delivery: ${formatDate(purchaseOrder.expectedDeliveryDate)}</div>` : ''}
                    <div class="po-meta">Status: ${purchaseOrder.status.charAt(0).toUpperCase() + purchaseOrder.status.slice(1)}</div>
                </div>
            </div>
            
            <!-- Supplier Section -->
            <div class="bill-to-section">
                <div class="section-heading">SUPPLIER</div>
                <div class="supplier-name">${purchaseOrder.supplier.name}</div>
                ${purchaseOrder.supplier.contactPerson ? `<div class="company-text">Contact: ${purchaseOrder.supplier.contactPerson}</div>` : ''}
                <div class="company-text">${purchaseOrder.supplier.email || ''}</div>
                ${purchaseOrder.supplier.phone ? `<div class="company-text">${purchaseOrder.supplier.phone}</div>` : ''}
                ${purchaseOrder.supplier.address ? `<div class="company-text">${purchaseOrder.supplier.address}</div>` : ''}
            </div>
            
            <!-- Items Table -->
            <table class="items-table">
                <thead>
                    <tr>
                        <th>Item</th>
                        <th>Quantity</th>
                        <th>Unit Price</th>
                        <th>Total</th>
                    </tr>
                </thead>
                <tbody>
                    ${purchaseOrder.items?.map((poItem: any) => `
                        <tr>
                            <td>
                                <div>${poItem.item.name}</div>
                                ${poItem.item.brand || poItem.item.model ? `<div style="font-size: 12px; color: #999;">${[poItem.item.brand, poItem.item.model].filter(Boolean).join(' - ')}</div>` : ''}
                            </td>
                            <td>${poItem.quantity} ${poItem.item.unit || ''}</td>
                            <td>${formatCurrency(Number(poItem.unitPrice || 0))}</td>
                            <td>${formatCurrency(Number(poItem.totalPrice || 0))}</td>
                        </tr>
                    `).join('') || ''}
                </tbody>
            </table>
            
            <!-- Totals Section -->
            <div class="totals-section">
                <table class="totals-table">
                    ${taxAmount > 0 ? `
                    <tr style="font-size: 13px; color: #555;">
                        <td>Subtotal</td>
                        <td>${formatCurrency(subtotal)}</td>
                    </tr>
                    <tr style="font-size: 13px; color: #555;">
                        <td>GST (${taxRateVal}%)</td>
                        <td>${formatCurrency(taxAmount)}</td>
                    </tr>
                    <tr class="total-row">
                        <td>Grand Total</td>
                        <td>${formatCurrency(grandTotal)}</td>
                    </tr>
                    ` : `
                    <tr class="total-row">
                        <td>Total</td>
                        <td>${formatCurrency(subtotal)}</td>
                    </tr>
                    `}
                </table>
            </div>
            
            ${purchaseOrder.notes ? `
            <!-- Notes Section -->
            <div class="notes-section">
                <div class="section-heading">NOTES</div>
                <div class="notes-text">${purchaseOrder.notes}</div>
            </div>
            ` : ''}
            
            <!-- Footer -->
            <div class="footer">
                <div class="thank-you">Thank you for your business!</div>
                <div class="footer-text">${purchaseOrder.company?.name || 'Company Name'} | ${purchaseOrder.company?.email || 'company@email.com'}</div>
            </div>
            
        </div>
    </body>
    </html>
  `
}

