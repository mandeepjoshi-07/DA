export interface QuotationData {
  quoteDate: string
  preparedBy: string
  website: string
  support: string
  companyName: string
  contactPerson: string
  email: string
  features: string[]
  monthlyPrices: { basic: string; professional: string; enterprise: string }
  annualPrices: { basic: string; professional: string; enterprise: string }
  gstNumber: string
}

async function loadImageAsBase64(url: string): Promise<string | null> {
  try {
    const response = await fetch(url)
    if (!response.ok) return null
    const blob = await response.blob()
    return new Promise((resolve) => {
      const reader = new FileReader()
      reader.onloadend = () => resolve(reader.result as string)
      reader.readAsDataURL(blob)
    })
  } catch {
    return null
  }
}

export async function generateQuotationPDF(data: QuotationData): Promise<void> {
  const { default: jsPDF } = await import('jspdf')

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const PW = 210
  const PH = 297
  const margin = 15
  const contentW = PW - 2 * margin

  const [logoBase64, msLogoBase64] = await Promise.all([
    loadImageAsBase64('/logo.png'),
    loadImageAsBase64('/uploads/company-logos/MSLOGO.png'),
  ])

  let y = 10

  // Microlent logo: small square
  const msLogoW = 14
  const msLogoH = 14
  // DuctArchitect logo: small, right-aligned
  const daLogoW = 25
  const daLogoH = 12
  const headerH = Math.max(msLogoH, daLogoH)

  // ── HEADER ──────────────────────────────────────────────────────────────────
  // Left: Microlent logo (vertically centred)
  const msY = y + (headerH - msLogoH) / 2
  if (msLogoBase64) {
    doc.addImage(msLogoBase64, 'PNG', margin, msY, msLogoW, msLogoH)
  } else {
    doc.setDrawColor(180, 180, 180)
    doc.setLineWidth(0.3)
    doc.rect(margin, msY, msLogoW, msLogoH)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(60, 60, 60)
    doc.text('MICROLENT', margin + msLogoW / 2, msY + 12, { align: 'center' })
    doc.text('SYSTEMS', margin + msLogoW / 2, msY + 18, { align: 'center' })
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(6)
    doc.setTextColor(100, 100, 100)
    doc.text('An ISO 9001:2015 Certified Company', margin + msLogoW / 2, msY + 27, { align: 'center' })
  }

  // Right: DuctArchitect logo (vertically centred)
  const daY = y + (headerH - daLogoH) / 2
  if (logoBase64) {
    doc.addImage(logoBase64, 'PNG', PW - margin - daLogoW, daY, daLogoW, daLogoH)
  } else {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(16)
    doc.setTextColor(0, 120, 200)
    doc.text('DUCT Architect', PW - margin, daY + daLogoH / 2 + 5, { align: 'right' })
  }

  y += headerH + 5

  // Title
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)
  doc.setTextColor(0, 0, 0)
  doc.text('DuctArchitect Software Subscription Quotation', PW / 2, y, { align: 'center' })
  y += 4

  doc.setDrawColor(0, 0, 0)
  doc.setLineWidth(0.4)
  doc.line(margin, y, PW - margin, y)
  y += 7

  // ── FROM / TO ────────────────────────────────────────────────────────────────
  const col2X = PW / 2 + 5

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(0, 0, 0)
  doc.text('From', margin, y)
  doc.text('To', col2X, y)
  y += 5

  const fromToRows = [
    { lbl: 'Quote Date:', val: data.quoteDate, rlbl: 'Company Name:', rval: data.companyName },
    { lbl: 'Prepared By:', val: data.preparedBy, rlbl: 'Contact Person:', rval: data.contactPerson },
    { lbl: 'Website:', val: data.website, rlbl: 'Email:', rval: data.email },
    { lbl: 'Support:', val: data.support, rlbl: '', rval: '' },
  ]

  const rvalX = col2X + 32
  const rvalMaxW = PW - margin - rvalX   // max width for right-column values
  const lvalMaxW = col2X - (margin + 27) - 2  // max width for left-column values

  fromToRows.forEach(row => {
    doc.setFontSize(8.5)
    doc.setTextColor(0, 0, 0)

    // Left side
    doc.setFont('helvetica', 'bold')
    doc.text(row.lbl, margin, y)
    doc.setFont('helvetica', 'normal')
    const lLines = doc.splitTextToSize(row.val, lvalMaxW)
    doc.text(lLines, margin + 27, y)

    // Right side
    let rLines: string[] = []
    if (row.rlbl) {
      doc.setFont('helvetica', 'bold')
      doc.text(row.rlbl, col2X, y)
      doc.setFont('helvetica', 'normal')
      rLines = doc.splitTextToSize(row.rval, rvalMaxW)
      doc.text(rLines, rvalX, y)
    }

    const rowLines = Math.max(lLines.length, rLines.length)
    y += rowLines > 1 ? rowLines * 5 : 6
  })

  y += 2
  doc.setDrawColor(0, 0, 0)
  doc.setLineWidth(0.4)
  doc.line(margin, y, PW - margin, y)
  y += 7

  // ── ABOUT ────────────────────────────────────────────────────────────────────
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(0, 0, 0)
  doc.text('About Duct Architect', margin, y)
  y += 5

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  const aboutText =
    'Duct Architect is the all-in-one HVAC business platform built for modern contractors. It consolidates customer relationship management, project planning, duct design, heat-load calculation, field operations, inventory, invoicing, and accounting into a single connected platform—eliminating fragmented tools and manual processes.'
  const aboutLines = doc.splitTextToSize(aboutText, contentW)
  doc.text(aboutLines, margin, y)
  y += aboutLines.length * 4.5

  // ── FEATURE GRID ─────────────────────────────────────────────────────────────
  const numCols = 4
  const cellW = contentW / numCols
  const cellH = 8

  for (let i = 0; i < data.features.length; i += numCols) {
    const rowItems = data.features.slice(i, i + numCols)
    rowItems.forEach((feat, ci) => {
      const cx = margin + ci * cellW
      doc.setDrawColor(200, 200, 200)
      doc.setFillColor(248, 248, 248)
      doc.rect(cx, y, cellW, cellH, 'FD')
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8)
      doc.setTextColor(30, 30, 30)
      doc.text(feat, cx + cellW / 2, y + cellH / 2 + 1.5, { align: 'center' })
    })
    y += cellH
  }

  y += 6

  // ── MONTHLY PLANS TABLE ──────────────────────────────────────────────────────
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(0, 0, 0)
  doc.text('Monthly Subscription Plans', margin, y)
  y += 5

  y = drawPlansTable(doc, y, margin, contentW, data.monthlyPrices)

  if (y > PH - 90) {
    doc.addPage()
    y = 15
  } else {
    y += 8
  }

  // ── ANNUAL PLANS TABLE ───────────────────────────────────────────────────────
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(0, 0, 0)
  doc.text('Annual Subscription Plans — Best Value', margin, y)
  y += 5

  y = drawPlansTable(doc, y, margin, contentW, data.annualPrices)

  y += 8

  if (y > PH - 80) {
    doc.addPage()
    y = 15
  }

  // ── TERMS & CONDITIONS ───────────────────────────────────────────────────────
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(0, 0, 0)
  doc.text('Terms & Conditions', margin, y)
  y += 5

  const terms: Array<{ bold: string; normal: string }> = [
    { bold: 'Quotation Validity:', normal: ' This quotation is valid for 10 days. Prices are subject to change after this date.' },
    { bold: 'Billing Cycle:', normal: ' Subscriptions are billed monthly or annually as selected.' },
    { bold: 'Payment:', normal: ' Payment is due upon subscription activation. Accepted methods include credit/debit cards and bank transfers.' },
    { bold: 'Support:', normal: ` All plans include access to standard email and chat support via ${data.support}.` },
    { bold: 'Upgrades:', normal: ' Plans can be upgraded at any time. The difference in pricing will be applied on a pro-rata basis.' },
    { bold: 'Security:', normal: ' All client data is stored securely with industry-standard encryption and access controls.' },
    { bold: 'Taxes:', normal: ' Prices shown are exclusive of applicable taxes (GST). Tax will be calculated at checkout based on your region.' },
  ]

  terms.forEach(term => {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.5)
    doc.setTextColor(0, 0, 0)
    const boldW = doc.getTextWidth(term.bold)
    doc.text(term.bold, margin, y)
    doc.setFont('helvetica', 'normal')
    const normalLines = doc.splitTextToSize(term.normal, contentW - boldW)
    doc.text(normalLines[0], margin + boldW, y)
    for (let i = 1; i < normalLines.length; i++) {
      y += 4.5
      doc.text(normalLines[i], margin, y)
    }
    y += 5
  })

  y += 3
  doc.setDrawColor(180, 180, 180)
  doc.setLineWidth(0.3)
  doc.line(margin, y, PW - margin, y)
  y += 6

  // ── AUTHORIZED BY ────────────────────────────────────────────────────────────
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(0, 0, 0)
  doc.text('Authorized by', margin, y)
  y += 5
  doc.text('Microlent System Pvt. Ltd.', margin, y)
  y += 5
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.text(`GST Number: ${data.gstNumber}`, margin, y)
  y += 10

  // ── FOOTER — inline after content ────────────────────────────────────────────
  doc.setDrawColor(180, 180, 180)
  doc.setLineWidth(0.3)
  doc.line(margin, y, PW - margin, y)
  y += 7
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(60, 60, 60)
  doc.text(
    'Thank you for considering Duct Architect. We look forward to helping your HVAC business grow.',
    PW / 2, y, { align: 'center' }
  )
  y += 6
  doc.text(
    `For queries, reach us at ${data.support} or visit ${data.website}.`,
    PW / 2, y, { align: 'center' }
  )

  const filename = `Quotation_${(data.companyName || 'Draft').replace(/\s+/g, '_')}_${data.quoteDate.replace(/\//g, '-')}.pdf`
  doc.save(filename)
}

function drawPlansTable(
  doc: InstanceType<typeof import('jspdf').default>,
  startY: number,
  margin: number,
  contentW: number,
  prices: { basic: string; professional: string; enterprise: string }
): number {
  let y = startY
  const rowH = 7

  const col0W = contentW * 0.28
  const colW = (contentW - col0W) / 3

  const colX = [
    margin,
    margin + col0W,
    margin + col0W + colW,
    margin + col0W + colW * 2,
  ]
  const colWs = [col0W, colW, colW, colW]

  const drawRow = (
    cells: [string, string, string, string],
    fillR: number, fillG: number, fillB: number,
    hasFill: boolean,
    textR: number, textG: number, textB: number,
    bold: boolean,
    fontSize: number
  ) => {
    doc.setDrawColor(180, 180, 180)
    doc.setLineWidth(0.3)

    if (hasFill) {
      doc.setFillColor(fillR, fillG, fillB)
      doc.rect(margin, y, contentW, rowH, 'FD')
    } else {
      doc.rect(margin, y, contentW, rowH, 'S')
    }

    // internal column dividers
    for (let i = 1; i < colX.length; i++) {
      doc.line(colX[i], y, colX[i], y + rowH)
    }

    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.setFontSize(fontSize)
    doc.setTextColor(textR, textG, textB)

    cells.forEach((text, i) => {
      const align = i === 0 ? 'left' : 'center'
      const tx = i === 0 ? colX[i] + 2 : colX[i] + colWs[i] / 2
      doc.text(text, tx, y + rowH / 2 + 1.5, { align })
    })

    y += rowH
  }

  // Header
  drawRow(['Feature / Limit', 'Basic', 'Professional', 'Enterprise'], 26, 43, 75, true, 255, 255, 255, true, 8.5)
  // Price
  drawRow(['Price (INR)', prices.basic, prices.professional, prices.enterprise], 0, 0, 0, false, 0, 0, 0, true, 8.5)
  // Best For
  drawRow(['Best For', 'Small Businesses', 'Growing Businesses', 'Large Organizations'], 0, 0, 0, false, 0, 0, 0, false, 8)
  // Feature Limits sub-header
  drawRow(['Feature Limits', '', '', ''], 26, 43, 75, true, 255, 255, 255, true, 8.5)
  // Data rows
  const rows: Array<[string, string, string, string]> = [
    ['Purchase Orders', 'Unlimited', 'Unlimited', 'Unlimited'],
    ['Supplier Management', 'Unlimited', 'Unlimited', 'Unlimited'],
    ['Associate Tracking', '1 Associate', '10 Associates', '50 Associates'],
    ['Mobile App Access', '1 User', 'Unlimited', 'Unlimited'],
    ['Enquiry Management', 'Unlimited', 'Unlimited', 'Unlimited'],
    ['Inventory Management', 'Unlimited', 'Unlimited', 'Unlimited'],
    ['Invoice Management', 'Unlimited', 'Unlimited', 'Unlimited'],
    ['Project Management', 'Unlimited', 'Unlimited', 'Unlimited'],
    ['User Management', 'Unlimited', 'Unlimited', 'Unlimited'],
  ]
  rows.forEach(row => drawRow(row, 0, 0, 0, false, 0, 0, 0, false, 8))

  return y
}
