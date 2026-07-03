import { NextRequest, NextResponse } from 'next/server'
import puppeteer from 'puppeteer'
import { getAuthenticatedUser } from '@/lib/auth'
import { getUserCompanyCurrencyConfig, SUPPORTED_CURRENCIES } from '@/lib/utils/currency-config'
import { CURRENCIES } from '@/lib/constants/preferences'
import { prisma } from '@/lib/db'
import { readFile } from 'fs/promises'
import { join } from 'path'
import { existsSync, mkdirSync } from 'fs'
import { getCompanyDateFormat, formatDateServer } from '@/lib/utils/server-date-format'

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { invoice } = await request.json()
    
    if (!invoice) {
      return NextResponse.json({ success: false, error: "Invoice data is required" }, { status: 400 })
    }

    // Get company currency config (for separator/format preferences)
    const companyCurrencyConfig = await getUserCompanyCurrencyConfig(user.id)

    // Invoice currency takes priority over company default
    const invoiceCurrencyCode = invoice?.currency?.trim()
    let currencyConfig = companyCurrencyConfig
    if (invoiceCurrencyCode && invoiceCurrencyCode !== companyCurrencyConfig.currency) {
      // Look up symbol from full CURRENCIES list (wider coverage than SUPPORTED_CURRENCIES)
      const match = CURRENCIES.find(c => c.value === invoiceCurrencyCode)
        ?? SUPPORTED_CURRENCIES.find(c => c.code === invoiceCurrencyCode)
      if (match) {
        currencyConfig = {
          ...companyCurrencyConfig,
          currency: invoiceCurrencyCode,
          currencySymbol: match.symbol,
          currencyName: 'label' in match ? match.label : match.name,
          decimalPlaces: 'decimalPlaces' in match ? match.decimalPlaces : 2,
        }
      }
    }
    
    // Get company tax configuration
    let taxConfig = null
    if (user.companyId) {
      const company = await prisma.company.findUnique({
        where: { id: user.companyId },
        select: {
          taxRateDefault: true,
          taxType: true,
          dateFormat: true,
        }
      })
      
      if (company) {
        taxConfig = {
          taxRateDefault: company.taxRateDefault ? Number(company.taxRateDefault) : 0,
          taxType: company.taxType || '',
        }
      }
    }

    const companyDateFormat = user.companyId ? await getCompanyDateFormat(user.companyId) : 'DD/MM/YYYY'

    // Handle company logo - convert to base64 if exists
    let logoBase64 = null
    if (invoice.company?.logoUrl) {
      try {
        // Remove leading slash and construct full path
        const logoPath = invoice.company.logoUrl.startsWith('/') 
          ? invoice.company.logoUrl.substring(1) 
          : invoice.company.logoUrl
        
        const fullPath = join(process.cwd(), 'public', logoPath)
        const logoBuffer = await readFile(fullPath)
        const fileExtension = logoPath.split('.').pop()?.toLowerCase() || 'png'
        logoBase64 = `data:image/${fileExtension};base64,${logoBuffer.toString('base64')}`
      } catch (error) {
        console.warn('Failed to read company logo:', error)
        // Continue without logo if file read fails
      }
    }
    
    // Generate HTML with Tailwind CSS and inline styles
    const htmlContent = generateInvoiceHTML(invoice, currencyConfig, logoBase64, taxConfig, companyDateFormat)
    
    // Launch Puppeteer
    // add cache folder path to the puppeteer launch options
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
    await page.setContent(htmlContent, { waitUntil: 'domcontentloaded', timeout: 15000 })
    
    // Generate PDF
    const pdfBuffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      displayHeaderFooter: false,
      margin: { top: '0', right: '0', bottom: '0', left: '0' }
    })
    
    await browser.close()
    
    // Return PDF as response
    return new NextResponse(Buffer.from(pdfBuffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="invoice-${invoice.invoiceNumber}.pdf"`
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

function generateInvoiceHTML(invoice: any, currencyConfig: any, logoBase64: string | null, taxConfig: any, companyDateFormat: string = 'DD/MM/YYYY'): string {
  const formatCurrency = (amount: number) => {
    const { currencySymbol, symbolPosition, thousandSeparator, decimalSeparator, decimalPlaces } = currencyConfig
    
    const formattedNumber = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: decimalPlaces,
      maximumFractionDigits: decimalPlaces
    }).format(amount)
    
    const numberWithSeparators = formattedNumber.replace(/,/g, thousandSeparator).replace(/\./g, decimalSeparator)
    
    return symbolPosition === 'before' 
      ? `${currencySymbol}${numberWithSeparators}`
      : `${numberWithSeparators}${currencySymbol}`
  }

  const formatDate = (dateString: string) => formatDateServer(dateString, companyDateFormat)

  // For AMC contract invoices: compute service cost and parts total separately
  const isAmcContract = typeof invoice.invoiceNumber === 'string' && invoice.invoiceNumber.startsWith('AMC-CNT-')
  const allItems: any[] = invoice.items || []
  const serviceCostItem = allItems.find((i: any) => typeof i.description === 'string' && i.description.startsWith('Service Cost —'))
  const serviceCostValue = serviceCostItem ? Number(serviceCostItem.unitPrice) : 0
  const partsItems = allItems.filter((i: any) => {
    if (Number(i.unitPrice) === 0 && Number(i.total) === 0) return false
    if (typeof i.description === 'string' && i.description.startsWith('Service Cost —')) return false
    return true
  })
  const partsTotalValue = partsItems.reduce((s: number, i: any) => s + Number(i.total), 0)

  // Calculate tax amount and rate for display
  const subtotal = invoice.subtotal || 0
  const invoiceTax = invoice.tax ? Number(invoice.tax) : null
  const invoiceCurrencyCode = (invoice?.currency || currencyConfig?.currency || "INR").trim()
  const isIndianCurrency = invoiceCurrencyCode === "INR"
  
  // Use invoice tax if available, otherwise calculate from company tax config
  let taxAmount = 0
  let taxRate = 0
  let taxType = ''
  
  if (isIndianCurrency) {
    if (invoiceTax !== null && invoiceTax > 0) {
      taxAmount = invoiceTax
      // Calculate rate from amount
      if (subtotal > 0) {
        taxRate = Math.round((taxAmount / subtotal) * 100 * 100) / 100
      }
    } else if (taxConfig?.taxRateDefault && subtotal > 0) {
      taxRate = taxConfig.taxRateDefault
      taxType = taxConfig.taxType || ''
      taxAmount = Math.round(subtotal * (taxRate / 100) * 100) / 100
    } else {
      // Fallback: calculate from difference
      taxAmount = Math.max(0, (invoice.total || 0) - subtotal)
    }
  }
  
  // Generate tax row HTML
  const taxRowHTML = taxAmount > 0 
    ? `<tr>
        <td>Tax (${taxRate > 0 ? `${taxRate}%${taxType ? ` ${taxType}` : ''}` : ''})</td>
        <td>${formatCurrency(taxAmount)}</td>
      </tr>`
    : ''

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Invoice ${invoice.invoiceNumber}</title>
        <style>
            @page {
                size: A4;
                margin: 20mm;
            }

            * {
                margin: 0;
                padding: 0;
                box-sizing: border-box;
            }

            html, body {
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
                background-color: #ffffff;
                color: #1a1a1a;
                line-height: 1.6;
                width: 210mm;
            }
            
            .invoice-container {
                width: 100%;
                background: white;
                padding: 20px;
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
            
            .invoice-title-section {
                flex: 1;
                text-align: center;
            }
            
            .invoice-title-section h1 {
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
            
            .invoice-info {
                text-align: right;
                flex: 1;
            }
            
            .invoice-number {
                font-size: 18px;
                font-weight: 600;
                color: #1a1a1a;
                margin-bottom: 8px;
            }
            
            .invoice-meta {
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
            
            .client-name {
                font-size: 16px;
                font-weight: 600;
                color: #1a1a1a;
                margin-bottom: 8px;
            }
            
            .payment-section {
                margin: 30px 0;
                padding: 20px;
                background: #f8f8f8;
                border-left: 4px solid #1a1a1a;
            }
            
            .payment-text {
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
            
            .invoice-meta div {
                margin-bottom: 4px;
            }
            
            .billed-to {
                margin: 20px 0;
                padding: 0;
                background: transparent;
                border: none;
            }
            
            .billed-to h3 {
                font-size: 16px;
                font-weight: 600;
                color: #1a1a1a;
                margin-bottom: 12px;
                text-transform: uppercase;
                letter-spacing: 0.5px;
            }
            
            .client-info {
                font-size: 14px;
                color: #666;
                line-height: 1.6;
            }
            
            .client-info strong {
                color: #1a1a1a;
                font-weight: 600;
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
            
        </style>
    </head>
    <body>
        <div class="invoice-container">
            <!-- Header Row with Invoice Title and Logo -->
            <div class="header-row">
                <div class="invoice-title-section" style="text-align:left;">
                    <h1>INVOICE</h1>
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
                    <div class="company-name">${invoice.company?.name || 'Company Name'}</div>
                    <div class="company-text">${invoice.company?.address || 'Company Address'}</div>
                    <div class="company-text">${invoice.company?.phone || 'Phone Number'}</div>
                    <div class="company-text">${invoice.company?.email || 'company@email.com'}</div>
                </div>
                
                <div class="invoice-info">
                    <div class="invoice-number">Invoice No: ${invoice.invoiceNumber}</div>
                    <div class="invoice-meta">Invoice Date: ${formatDate(invoice.issueDate)}</div>
                </div>
            </div>
            
            <!-- Bill To Section -->
            <div class="bill-to-section">
                <div class="section-heading">BILL TO</div>
                <div class="client-name">${invoice.clientName || 'Client Name'}</div>
                ${invoice.clientEmail ? `<div class="company-text">${invoice.clientEmail}</div>` : ''}
                ${invoice.clientPhone ? `<div class="company-text">${invoice.clientPhone}</div>` : ''}
                ${invoice.clientAddress ? `<div class="company-text">${invoice.clientAddress}</div>` : ''}
            </div>
            
            <!-- Items Table -->
            ${(() => {
                const visibleItems = (invoice.items || []).filter((item: any) => {
                    if (Number(item.unitPrice) === 0 && Number(item.total) === 0) return false
                    if (typeof item.description === 'string' && item.description.startsWith('Service Cost —')) return false
                    return true
                })
                if (visibleItems.length === 0) return ''
                return `<table class="items-table">
                <thead>
                    <tr>
                        <th>Item</th>
                        <th>Quantity</th>
                        <th>Unit Price</th>
                        <th>Total</th>
                    </tr>
                </thead>
                <tbody>
                    ${visibleItems.map((item: any) => `
                        <tr>
                            <td>${item.description}</td>
                            <td>${item.quantity}</td>
                            <td>${formatCurrency(Number(item.unitPrice))}</td>
                            <td>${formatCurrency(Number(item.total))}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>`
            })()}
            
            <!-- Totals Section -->
            <div class="totals-section">
                <table class="totals-table">
                    ${isAmcContract && partsTotalValue > 0 ? `
                    <tr>
                        <td>Parts Total</td>
                        <td>${formatCurrency(partsTotalValue)}</td>
                    </tr>` : ''}
                    ${isAmcContract && serviceCostValue > 0 ? `
                    <tr>
                        <td>Service Cost</td>
                        <td>${formatCurrency(serviceCostValue)}</td>
                    </tr>` : ''}
                    <tr>
                        <td>Subtotal</td>
                        <td>${formatCurrency(subtotal)}</td>
                    </tr>
                    ${taxRowHTML}
                    <tr class="total-row">
                        <td>Total</td>
                        <td>${formatCurrency(invoice.total || 0)}</td>
                    </tr>
                </table>
            </div>  
            <!-- Footer -->
            <div class="footer">
                <div class="thank-you">Thank you for your business!</div>
                <div class="footer-text">${invoice.company?.name || 'Company Name'} | ${invoice.company?.email || 'company@email.com'}</div>
            </div>
            
        </div>
    </body>
    </html>
  `
}
