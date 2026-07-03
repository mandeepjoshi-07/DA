// Client-side payslip PDF generation using jsPDF
// Call this only from browser (use dynamic import or "use client" context)

export interface PayslipData {
  id: string
  payrollPeriodId: string // "2026-03"
  basicSalary: number
  grossSalary: number
  netSalary: number
  workingDays?: number
  presentDays?: number
  leaveDays?: number
  allowances?: string | null   // JSON: { hra, conveyance, medical, bonus }
  deductions?: string | null   // JSON: { pf, esi, tds }
  status: string
  generatedAt?: string | null
  employee: {
    firstName: string
    lastName: string
    employeeId?: string | null
    designation?: string | null
    department?: string | null
    email?: string | null
  }
}

export interface CompanyData {
  name: string
  address?: string | null
  city?: string | null
  state?: string | null
}

export async function downloadPayslipPDF(payslip: PayslipData, company?: CompanyData | null, dateFormat?: string) {
  // Dynamic import to avoid SSR issues
  const { default: jsPDF } = await import("jspdf")
  const { default: autoTable } = await import("jspdf-autotable")

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" })
  const _df = dateFormat || "DD/MM/YYYY"
  function fmtDate(d: Date | string) {
    const dt = typeof d === "string" ? new Date(d) : d
    if (isNaN(dt.getTime())) return String(d)
    switch (_df) {
      case "MM/DD/YYYY": return dt.toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" })
      case "YYYY-MM-DD": return dt.toLocaleDateString("sv-SE")
      case "DD.MM.YYYY": return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, ".")
      case "YYYY/MM/DD": return dt.toLocaleDateString("ja-JP", { year: "numeric", month: "2-digit", day: "2-digit" }).replace(/-/g, "/")
      case "DD-MM-YYYY": return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "-")
      case "MM-DD-YYYY": return dt.toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" }).replace(/\//g, "-")
      case "DD MMM YYYY": return dt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
      case "MMMM DD, YYYY": return dt.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })
      default: return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" })
    }
  }

  const MONTH_NAMES = [
    "January","February","March","April","May","June",
    "July","August","September","October","November","December",
  ]
  const [periodYear, periodMonth] = payslip.payrollPeriodId.split("-").map(Number)
  const periodLabel = `${MONTH_NAMES[(periodMonth || 1) - 1]} ${periodYear}`

  const allowances = (() => { try { return JSON.parse(payslip.allowances || "{}") } catch { return {} } })()
  const deductions  = (() => { try { return JSON.parse(payslip.deductions  || "{}") } catch { return {} } })()

  const empName = `${payslip.employee.firstName} ${payslip.employee.lastName}`

  // ── Header ──────────────────────────────────────────────────────────────
  doc.setFillColor(30, 58, 95) // dark blue
  doc.rect(0, 0, 210, 28, "F")
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(16)
  doc.setFont("helvetica", "bold")
  doc.text(company?.name || "Company", 14, 12)
  doc.setFontSize(9)
  doc.setFont("helvetica", "normal")
  if (company?.address) {
    const addr = [company.address, company.city, company.state].filter(Boolean).join(", ")
    doc.text(addr, 14, 19)
  }
  doc.setFontSize(13)
  doc.setFont("helvetica", "bold")
  doc.text("SALARY SLIP", 210 - 14, 12, { align: "right" })
  doc.setFontSize(9)
  doc.setFont("helvetica", "normal")
  doc.text(`Pay Period: ${periodLabel}`, 210 - 14, 19, { align: "right" })
  doc.text(`Status: ${payslip.status.toUpperCase()}`, 210 - 14, 24, { align: "right" })

  doc.setTextColor(0, 0, 0)

  // ── Employee Info ────────────────────────────────────────────────────────
  doc.setFillColor(245, 247, 250)
  doc.rect(0, 30, 210, 28, "F")
  doc.setFontSize(9)
  doc.setFont("helvetica", "bold")
  doc.text("EMPLOYEE DETAILS", 14, 38)
  doc.setFont("helvetica", "normal")

  const leftCol = [
    ["Employee Name", empName],
    ["Employee ID",   payslip.employee.employeeId || "—"],
    ["Designation",   payslip.employee.designation || "—"],
  ]
  const rightCol = [
    ["Department",    payslip.employee.department || "—"],
    ["Email",         payslip.employee.email || "—"],
    ["Working Days",  String(payslip.workingDays ?? 26)],
  ]

  let y = 45
  leftCol.forEach(([label, value]) => {
    doc.setFont("helvetica", "bold")
    doc.text(`${label}:`, 14, y)
    doc.setFont("helvetica", "normal")
    doc.text(value, 55, y)
    y += 5
  })
  y = 45
  rightCol.forEach(([label, value]) => {
    doc.setFont("helvetica", "bold")
    doc.text(`${label}:`, 110, y)
    doc.setFont("helvetica", "normal")
    doc.text(value, 150, y)
    y += 5
  })

  // ── Earnings & Deductions Table ──────────────────────────────────────────
  const fmt = (n: number) => `Rs. ${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`

  const earningsRows = [
    ["Basic Salary",  fmt(payslip.basicSalary)],
    ["HRA",           fmt(allowances.hra       || 0)],
    ["Conveyance",    fmt(allowances.conveyance || 0)],
    ["Medical",       fmt(allowances.medical   || 0)],
    ["Bonus",         fmt(allowances.bonus     || 0)],
  ]
  const deductionsRows = [
    ["Provident Fund (PF)", fmt(deductions.pf  || 0)],
    ["ESI",                 fmt(deductions.esi || 0)],
    ["TDS",                 fmt(deductions.tds || 0)],
  ]

  autoTable(doc, {
    startY: 62,
    head: [["Earnings", "Amount", "Deductions", "Amount"]],
    body: Array.from({ length: Math.max(earningsRows.length, deductionsRows.length) }, (_, i) => [
      earningsRows[i]?.[0] || "",
      earningsRows[i]?.[1] || "",
      deductionsRows[i]?.[0] || "",
      deductionsRows[i]?.[1] || "",
    ]),
    theme: "striped",
    headStyles: { fillColor: [30, 58, 95], textColor: 255, fontStyle: "bold", fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    columnStyles: {
      0: { cellWidth: 50 },
      1: { cellWidth: 42, halign: "right" },
      2: { cellWidth: 50 },
      3: { cellWidth: 42, halign: "right" },
    },
  })

  const afterTable = (doc as any).lastAutoTable.finalY + 6

  // ── Summary ──────────────────────────────────────────────────────────────
  const totalDeductions = (deductions.pf || 0) + (deductions.esi || 0) + (deductions.tds || 0)

  autoTable(doc, {
    startY: afterTable,
    body: [
      ["Gross Salary",       fmt(payslip.grossSalary)],
      ["Total Deductions",   fmt(totalDeductions)],
      ["NET SALARY PAYABLE", fmt(payslip.netSalary)],
    ],
    theme: "plain",
    bodyStyles: { fontSize: 10 },
    columnStyles: {
      0: { cellWidth: 130, fontStyle: "bold" },
      1: { cellWidth: 52, halign: "right", fontStyle: "bold" },
    },
    didParseCell: (data: any) => {
      if (data.row.index === 2) {
        data.cell.styles.fillColor = [30, 58, 95]
        data.cell.styles.textColor = [255, 255, 255]
        data.cell.styles.fontStyle = "bold"
        data.cell.styles.fontSize  = 11
      }
    },
  })

  // ── Footer ───────────────────────────────────────────────────────────────
  const footerY = (doc as any).lastAutoTable.finalY + 16
  doc.setFontSize(8)
  doc.setTextColor(120)
  doc.text("This is a computer-generated salary slip and does not require a signature.", 14, footerY)
  doc.text(`Generated on: ${fmtDate(new Date())}`, 14, footerY + 5)

  doc.save(`Payslip_${empName.replace(/\s+/g, "_")}_${periodLabel.replace(/\s+/g, "_")}.pdf`)
}
