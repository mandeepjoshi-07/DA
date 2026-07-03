export interface QuotationPDFData {
  quotationNumber: string
  quotationDate: string
  dueDate: string
  dateFormat?: string
  paymentTerms?: string
  currency?: string
  clientName: string
  clientEmail?: string
  clientPhone?: string
  clientCompany?: string
  clientAddress?: string
  budget?: number
  enquiry?: { enquiryNumber: string; projectType: string; budget?: number } | null
  items: { description: string; quantity: number; unitPrice: number; total: number; section?: string }[]
  subtotal: number
  tax: number
  taxRate: number
  total: number
  notes?: string
  termsAndConditions?: string
  company?: {
    name?: string; email?: string; phone?: string
    address?: string; city?: string; state?: string
    website?: string; logoUrl?: string; taxRegistrationNumber?: string
  } | null
  preparedBy?: string
}

const PDF_CURRENCY_SYMBOLS: Record<string, string> = {
  USD: "$", INR: "Rs.", EUR: "EUR ", GBP: "GBP ",
  AED: "AED ", SGD: "S$", AUD: "A$", CAD: "C$", SAR: "SAR ",
}
function getCurrencySymbol(c?: string) { return c ? (PDF_CURRENCY_SYMBOLS[c] || c + " ") : "Rs." }
function formatAmount(n: number, sym: string) {
  return `${sym}${Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}
async function loadImageAsBase64(url: string): Promise<string | null> {
  try {
    const abs = url.startsWith("http") ? url : `${window.location.origin}${url.startsWith("/") ? "" : "/"}${url}`
    const res = await fetch(abs)
    if (!res.ok) return null
    const blob = await res.blob()
    return new Promise(resolve => {
      const r = new FileReader()
      r.onloadend = () => resolve(r.result as string)
      r.onerror = () => resolve(null)
      r.readAsDataURL(blob)
    })
  } catch { return null }
}
function getImgFormat(b64: string): "JPEG" | "PNG" {
  return b64.includes("data:image/jpeg") || b64.includes("data:image/jpg") ? "JPEG" : "PNG"
}

export async function generateQuotationPDF(data: QuotationPDFData): Promise<void> {
  const { default: jsPDF } = await import("jspdf")
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" })

  const _df = data.dateFormat || "DD/MM/YYYY"
  function formatDate(d: string) {
    try {
      const dt = new Date(d)
      if (isNaN(dt.getTime())) return d
      switch (_df) {
        case "MM/DD/YYYY": return dt.toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" })
        case "DD/MM/YYYY": return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" })
        case "YYYY-MM-DD": return dt.toLocaleDateString("sv-SE", { year: "numeric", month: "2-digit", day: "2-digit" })
        case "DD.MM.YYYY": return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, ".")
        case "YYYY/MM/DD": return dt.toLocaleDateString("ja-JP", { year: "numeric", month: "2-digit", day: "2-digit" }).replace(/-/g, "/")
        case "DD-MM-YYYY": return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "-")
        case "MM-DD-YYYY": return dt.toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" }).replace(/\//g, "-")
        case "DD MMM YYYY": return dt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
        case "MMMM DD, YYYY": return dt.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })
        default: return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" })
      }
    } catch { return d }
  }

  const PW = 210, PH = 297, M = 14, CW = PW - 2 * M

  // Simple neutral palette
  const BLACK   = [20,  20,  20]  as const
  const DGRAY   = [60,  60,  60]  as const
  const MGRAY   = [55,  55,  55]  as const
  const LGRAY   = [130, 130, 130] as const
  const BGCARD  = [246, 247, 249] as const
  const WHITE   = [255, 255, 255] as const
  const PRIMARY = [37,  99,  235] as const

  const sym = getCurrencySymbol(data.currency)
  const co  = data.company
  const logoBase64 = co?.logoUrl ? await loadImageAsBase64(co.logoUrl) : null

  let y = M

  // ── LETTERHEAD ───────────────────────────────────────────────────────────────
  // Company details on LEFT, Logo on RIGHT
  const LOGO_BOX_W = 28, LOGO_BOX_H = 28

  // Left: company name + details
  const lhTextX = M
  doc.setFont("helvetica", "bold"); doc.setFontSize(18); doc.setTextColor(...PRIMARY)
  doc.text(co?.name || "Company", lhTextX, y + 7)

  doc.setFontSize(8)
  let detY = y + 13
  const addrParts = [co?.address, co?.city, co?.state].filter(Boolean)
  if (addrParts.length) {
    doc.setFont("helvetica", "bold"); doc.setTextColor(...DGRAY)
    doc.text("HO :", lhTextX, detY)
    doc.setFont("helvetica", "normal"); doc.setTextColor(...MGRAY)
    doc.text(addrParts.join(", "), lhTextX + 10, detY)
    detY += 4.5
  }
  if (co?.phone || co?.email) {
    let cx = lhTextX
    if (co?.phone) {
      doc.setFont("helvetica", "bold"); doc.setTextColor(...DGRAY)
      doc.text("P :", cx, detY)
      doc.setFont("helvetica", "normal"); doc.setTextColor(...MGRAY)
      doc.text(co.phone, cx + 7, detY)
      cx += 7 + doc.getTextWidth(co.phone) + 6
    }
    if (co?.email) {
      doc.setFont("helvetica", "bold"); doc.setTextColor(...DGRAY)
      doc.text("E :", cx, detY)
      doc.setFont("helvetica", "normal"); doc.setTextColor(...MGRAY)
      doc.text(co.email, cx + 7, detY)
    }
    detY += 4.5
  }
  if (co?.website) {
    doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(...MGRAY)
    doc.text(co.website, lhTextX, detY)
    detY += 4.5
  }

  // Right: logo
  if (logoBase64) {
    try {
      const dims = await new Promise<{ w: number; h: number }>(resolve => {
        const img = new Image()
        img.onload  = () => resolve({ w: img.naturalWidth || 100, h: img.naturalHeight || 100 })
        img.onerror = () => resolve({ w: 100, h: 100 })
        img.src = logoBase64!
      })
      const ratio = dims.w / dims.h
      let lw = LOGO_BOX_W, lh = lw / ratio
      if (lh > LOGO_BOX_H) { lh = LOGO_BOX_H; lw = lh * ratio }
      const logoX = PW - M - lw
      doc.addImage(logoBase64, getImgFormat(logoBase64), logoX, y, lw, lh)
    } catch { /* ignore */ }
  }

  y = Math.max(y + LOGO_BOX_H, detY) + 2
  doc.setDrawColor(...PRIMARY); doc.setLineWidth(0.8)
  doc.line(M, y, PW - M, y)
  y += 5

  // ── HEADER META (no QUOTATION badge) ─────────────────────────────────────────
  // Left side: quotation meta details only
  const metaX = M, metaValX = M + 30
  doc.setFontSize(8)
  let my = y + 2
  const metaRow = (label: string, val: string) => {
    doc.setFont("helvetica", "normal"); doc.setTextColor(...MGRAY)
    doc.text(label, metaX, my)
    doc.setFont("helvetica", "bold"); doc.setTextColor(...BLACK)
    doc.text(val, metaValX, my)
    my += 4.8
  }
  metaRow("No.        :", data.quotationNumber)
  metaRow("Date       :", formatDate(data.quotationDate))
  metaRow("Valid Till :", formatDate(data.dueDate))
  if (data.paymentTerms) metaRow("Terms      :", `${data.paymentTerms} Days`)

  y = my + 2

  // ── FROM / TO CARDS ──────────────────────────────────────────────────────────
  const colW = CW / 2 - 3
  const lX = M, rX = M + colW + 6
  const addrStr = [co?.address, co?.city, co?.state].filter(Boolean).join(", ")
  const effectiveBudget = data.budget ?? data.enquiry?.budget

  const lCount = [co?.name, data.preparedBy, co?.email, co?.phone, addrStr || null, co?.taxRegistrationNumber].filter(Boolean).length
  const rCount = [data.clientName, data.clientEmail, data.clientPhone, data.clientCompany,
    data.clientAddress, data.enquiry?.projectType, effectiveBudget ? "1" : null].filter(Boolean).length
  const cardBodyH = Math.max(lCount, rCount) * 5.8 + 6
  const cardH = cardBodyH + 10  // 10 = header bar height

  // Card header bars
  doc.setFillColor(...PRIMARY)
  doc.roundedRect(lX, y, colW, 10, 1.5, 1.5, "F")
  doc.roundedRect(rX, y, colW, 10, 1.5, 1.5, "F")
  doc.setFillColor(...PRIMARY)  // cover bottom rounding on card header
  doc.rect(lX, y + 6, colW, 4, "F")
  doc.rect(rX, y + 6, colW, 4, "F")

  doc.setFont("helvetica", "bold"); doc.setFontSize(8); doc.setTextColor(...WHITE)
  doc.text("PREPARED FROM", lX + 5, y + 6.5)
  doc.text("PREPARED TO",   rX + 5, y + 6.5)

  // Card body backgrounds
  doc.setFillColor(...BGCARD)
  doc.rect(lX, y + 10, colW, cardBodyH, "F")
  doc.rect(rX, y + 10, colW, cardBodyH, "F")

  const drawField = (label: string, value: string, x: number, fy: number) => {
    if (!value) return fy
    doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(120, 120, 120)
    doc.text(label, x + 4, fy)
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...BLACK)
    const lines = doc.splitTextToSize(value, colW - 28)
    doc.text(lines[0], x + 22, fy)
    return fy + 5.5
  }

  let lY = y + 16, rY = y + 16
  if (co?.name)                  lY = drawField("Company",  co.name,                                     lX, lY)
  if (data.preparedBy)           lY = drawField("Contact",  data.preparedBy,                             lX, lY)
  if (co?.email)                 lY = drawField("Email",    co.email,                                    lX, lY)
  if (co?.phone)                 lY = drawField("Phone",    co.phone,                                    lX, lY)
  if (addrStr)                   lY = drawField("Address",  addrStr,                                     lX, lY)
  if (co?.taxRegistrationNumber) lY = drawField("GST No.", co.taxRegistrationNumber,                     lX, lY)

  rY = drawField("Name",    data.clientName,                                                              rX, rY)
  if (data.clientEmail)          rY = drawField("Email",   data.clientEmail,                             rX, rY)
  if (data.clientPhone)          rY = drawField("Phone",   data.clientPhone,                             rX, rY)
  if (data.clientCompany)        rY = drawField("Company", data.clientCompany,                           rX, rY)
  if (data.clientAddress)        rY = drawField("Address", data.clientAddress,                           rX, rY)
  if (data.enquiry?.projectType) rY = drawField("Project", data.enquiry.projectType,                     rX, rY)
  if (effectiveBudget)           rY = drawField("Budget",  formatAmount(Number(effectiveBudget), sym),   rX, rY)

  y += cardH + 8

  // ── ITEMS TABLE ──────────────────────────────────────────────────────────────
  const dW = CW * 0.50, qW = CW * 0.10, rW = CW * 0.20, aW = CW * 0.20
  const col = { d: M, q: M + dW, r: M + dW + qW, a: M + dW + qW + rW }
  const RH = 8

  const hasSections = data.items.some((i) => i.section === "ac" || i.section === "other" || i.section === "labour" || i.section === "transport" || i.section === "charges")
  const acItems = hasSections ? data.items.filter((i) => i.section === "ac") : data.items
  const otherItems = hasSections ? data.items.filter((i) => i.section === "other") : []
  const labourItems = data.items.filter((i) => i.section === "labour")
  const transportItems = data.items.filter((i) => i.section === "transport")
  const chargesItems = data.items.filter((i) => i.section === "charges")

  const drawTableHeader = (title?: string) => {
    if (title) {
      // Section label strip
      doc.setFillColor(219, 234, 254)  // blue-100
      doc.rect(M, y, CW, 7, "F")
      doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.setTextColor(...PRIMARY)
      doc.text(title, M + 4, y + 5); y += 7
    }
    doc.setFillColor(...PRIMARY); doc.rect(M, y, CW, RH, "F")
    doc.setFont("helvetica", "bold"); doc.setFontSize(8); doc.setTextColor(...WHITE)
    doc.text("Item # / Description",  col.d + 4,      y + 5.2)
    doc.text("Qty.",                   col.q + qW / 2, y + 5.2, { align: "center" })
    doc.text("Rate",                   col.r + rW / 2, y + 5.2, { align: "center" })
    doc.text("Amount",                 col.a + aW - 2, y + 5.2, { align: "right" })
    y += RH
  }

  const drawItems = (items: typeof data.items) => {
    items.forEach((item, idx) => {
      if (y > PH - 70) { doc.addPage(); y = M }
      if (idx % 2 !== 0) {
        doc.setFillColor(250, 250, 252); doc.rect(M, y, CW, RH, "F")
      }
      doc.setDrawColor(...LGRAY); doc.setLineWidth(0.2)
      doc.line(M, y + RH, M + CW, y + RH)
      doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...BLACK)
      doc.text(`${idx + 1}.  ${doc.splitTextToSize(item.description || "—", dW - 14)[0]}`, col.d + 4, y + 5.2)
      doc.setFont("helvetica", "normal"); doc.setTextColor(...DGRAY)
      doc.text(String(item.quantity),             col.q + qW / 2, y + 5.2, { align: "center" })
      doc.text(formatAmount(item.unitPrice, sym),  col.r + rW - 2, y + 5.2, { align: "right" })
      doc.setFont("helvetica", "bold"); doc.setTextColor(...BLACK)
      doc.text(formatAmount(item.total, sym),      col.a + aW - 2, y + 5.2, { align: "right" })
      y += RH
    })
    doc.setDrawColor(...DGRAY); doc.setLineWidth(0.4)
    doc.line(M, y, M + CW, y)
  }

  const drawSectionTotals = (items: typeof data.items, taxRate: number) => {
    const subtotal = items.reduce((s, i) => s + i.total, 0)
    const effectiveTaxRate = (data.currency || "INR") === "INR" ? taxRate : 0
    const tax = effectiveTaxRate > 0 ? Math.round(subtotal * (effectiveTaxRate / 100) * 100) / 100 : 0
    const total = subtotal + tax
    const totX = M + CW * 0.55, totVX = M + CW
    y += 6
    const sRow = (label: string, val: string, bold = false) => {
      doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(bold ? 8.5 : 8)
      const sColor = bold ? BLACK : MGRAY
      doc.setTextColor(sColor[0], sColor[1], sColor[2])
      doc.text(label, totX, y); doc.text(val, totVX, y, { align: "right" })
      y += 7
    }
    sRow("Subtotal", formatAmount(subtotal, sym))
    if (taxRate > 0 && (data.currency || "INR") === "INR") sRow(`GST (${taxRate}%)`, formatAmount(tax, sym))
    // Separator line — draw then leave gap before Total text
    doc.setDrawColor(...LGRAY); doc.setLineWidth(0.4)
    doc.line(totX, y - 2, totVX, y - 2)
    y += 2
    sRow("Total", formatAmount(total, sym), true)
    y += 4
  }

  if (!hasSections) {
    drawTableHeader()
    drawItems(acItems)
    y += 8
  } else {
    if (acItems.length > 0) {
      drawTableHeader("AC / VRF / VRV Systems")
      drawItems(acItems)
      drawSectionTotals(acItems, data.taxRate)
    }
    if (otherItems.length > 0) {
      if (y > PH - 80) { doc.addPage(); y = M }
      drawTableHeader("Other Inventory")
      drawItems(otherItems)
      drawSectionTotals(otherItems, data.taxRate)
    }
    if (labourItems.length > 0) {
      if (y > PH - 80) { doc.addPage(); y = M }
      drawTableHeader("Labour & Installation")
      drawItems(labourItems)
      drawSectionTotals(labourItems, 0)
    }
    if (transportItems.length > 0) {
      if (y > PH - 80) { doc.addPage(); y = M }
      drawTableHeader("Transportation & Freight")
      drawItems(transportItems)
      drawSectionTotals(transportItems, 0)
    }
    if (chargesItems.length > 0) {
      if (y > PH - 80) { doc.addPage(); y = M }
      drawTableHeader("Other Charges")
      drawItems(chargesItems)
      drawSectionTotals(chargesItems, 0)
    }
    y += 4
  }

  // ── TOTALS + TERMS (side by side) ────────────────────────────────────────────
  const termsW = CW * 0.52
  const totX   = M + termsW + 6
  const totVX  = M + CW
  // totW not used directly — totX and totVX define the column
  let   totY   = y

  // Terms & Conditions — left (only render if content exists)
  if (data.termsAndConditions && data.termsAndConditions.trim()) {
    doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...BLACK)
    doc.text("Terms and Conditions", M, totY); totY += 6

    doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(...MGRAY)
    const tLines = doc.splitTextToSize(data.termsAndConditions.trim(), termsW)
    doc.text(tLines, M, totY)
    totY += tLines.length * 4 + 8
  }

  // Additional Notes (only render if content exists)
  if (data.notes && data.notes.trim()) {
    doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...BLACK)
    doc.text("Additional Notes", M, totY); totY += 6
    doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(...MGRAY)
    const nLines = doc.splitTextToSize(data.notes.trim(), termsW)
    doc.text(nLines, M, totY)
  }

  // Totals — right side
  const tRow = (label: string, val: string, bold = false) => {
    const c = bold ? BLACK : MGRAY
    doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(bold ? 9 : 8.5)
    doc.setTextColor(c[0], c[1], c[2])
    doc.text(label, totX, y)
    doc.text(val, totVX, y, { align: "right" })
    y += 7
  }

  tRow(hasSections ? "Grand Subtotal" : "Sub Total", formatAmount(data.subtotal, sym))
  if ((data.currency || "INR") === "INR" && data.taxRate > 0) {
    tRow(`GST (${data.taxRate}%)`, formatAmount(data.tax, sym))
  }

  // Separator line before total
  doc.setDrawColor(...LGRAY); doc.setLineWidth(0.4)
  doc.line(totX, y - 2, totVX, y - 2)
  y += 2

  const footerSafeY = PH - 28  // leave room for footer + highlighted box

  if (y + 12 > footerSafeY) y = footerSafeY - 12
  // Grand total highlighted box
  doc.setFillColor(...PRIMARY); doc.rect(totX - 2, y - 1, totVX - totX + 4, 10, "F")
  doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(...WHITE)
  doc.text(hasSections ? "Grand Total" : "Total", totX + 2, y + 6.2)
  doc.text(formatAmount(data.total, sym), totVX - 2, y + 6.2, { align: "right" })
  y += 14
  if (effectiveBudget) {
    tRow("Total Budget", formatAmount(Number(effectiveBudget), sym))
  }

  // ── FOOTER — always pinned to bottom of page ─────────────────────────────────
  const footerY = PH - 12

  doc.setDrawColor(...PRIMARY); doc.setLineWidth(0.6)
  doc.line(M, footerY, PW - M, footerY)

  const contact = [co?.website, co?.email, co?.phone].filter(Boolean).join("   |   ")
  if (contact) {
    doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(...MGRAY)
    doc.text(contact, PW / 2, footerY + 5, { align: "center" })
  }

  doc.setFontSize(7); doc.setTextColor(...LGRAY)
  doc.text("Page 1 of 1", PW - M, footerY + 5, { align: "right" })

  // Generated by badge — left side of footer
  doc.setFontSize(7); doc.setTextColor(...LGRAY)
  doc.setFont("helvetica", "normal")
  doc.text("Generated by ", M, footerY + 5)
  const prefixW = doc.getTextWidth("Generated by ")
  doc.setFont("helvetica", "bold"); doc.setTextColor(...PRIMARY)
  doc.text("DuctArchitect", M + prefixW, footerY + 5)

  doc.save(`Quotation_${data.quotationNumber.replace(/[^a-zA-Z0-9-]/g, "_")}.pdf`)
}
