import jsPDF from "jspdf"

export interface MaintenanceReportData {
  equipmentName: string
  projectName: string | null
  clientName: string | null
  scheduledDate: string | null
  completedDate: string | null
  technicianName: string
  completionNotes: string | null
  parts: { name: string; qty: number; unitPrice: number }[]
  actualDuration: number | null
  cost: number | null
  serviceType: string | null
  reportType: "maintenance" | "service_call"
  machineName?: string
  machineNo?: string
  workDone?: string | null
}

export function generateMaintenanceReportPdf(data: MaintenanceReportData, dateFormat?: string): void {
  const _df = dateFormat || "DD/MM/YYYY"
  function fmtDate(d: Date | string | null | undefined): string {
    if (!d) return "—"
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
  const doc = new jsPDF()
  const pageWidth = doc.internal.pageSize.getWidth()
  const margin = 15

  // Header band
  doc.setFillColor(37, 99, 235)
  doc.rect(0, 0, pageWidth, 36, "F")
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(16)
  doc.setFont("helvetica", "bold")
  doc.text("Service Completion Report", pageWidth / 2, 16, { align: "center" })
  doc.setFontSize(9)
  doc.setFont("helvetica", "normal")
  doc.text(`Generated: ${fmtDate(new Date())}`, pageWidth / 2, 28, { align: "center" })

  doc.setTextColor(30, 30, 30)
  let y = 48

  const addSection = (title: string) => {
    y += 4
    doc.setFillColor(243, 244, 246)
    doc.rect(margin, y - 4, pageWidth - margin * 2, 12, "F")
    doc.setFontSize(10)
    doc.setFont("helvetica", "bold")
    doc.setTextColor(37, 99, 235)
    doc.text(title, margin + 3, y + 4)
    doc.setTextColor(30, 30, 30)
    y += 14
  }

  const addField = (label: string, value: string, wide = false) => {
    doc.setFontSize(8)
    doc.setFont("helvetica", "bold")
    doc.text(label + ":", margin, y)
    doc.setFont("helvetica", "normal")
    const val = wide ? doc.splitTextToSize(value, pageWidth - margin - 55) : [value]
    doc.text(val, margin + 50, y)
    y += wide ? val.length * 5 + 2 : 7
  }

  // Service info
  addSection("SERVICE DETAILS")
  if (data.reportType === "service_call") {
    if (data.machineName) addField("Machine", data.machineName)
    if (data.machineNo) addField("Machine No", data.machineNo)
  } else {
    addField("Equipment", data.equipmentName)
  }
  if (data.projectName) addField("Project", data.projectName)
  if (data.clientName) addField("Client", data.clientName)
  if (data.scheduledDate) addField("Scheduled", data.scheduledDate)
  if (data.completedDate) addField("Completed", data.completedDate)
  addField("Technician", data.technicianName)
  if (data.actualDuration) addField("Duration", `${(data.actualDuration / 60).toFixed(1)} hours`)
  if (data.cost) addField("Service Cost", `Rs. ${data.cost.toLocaleString("en-IN")}`)

  // Work summary
  const notes = data.completionNotes || data.workDone
  if (notes) {
    addSection("WORK SUMMARY")
    doc.setFontSize(9)
    doc.setFont("helvetica", "normal")
    const lines = doc.splitTextToSize(notes, pageWidth - margin * 2)
    doc.text(lines, margin, y)
    y += lines.length * 5 + 4
  }

  // Parts
  if (data.parts.length > 0) {
    addSection("PARTS / MATERIALS USED")
    doc.setFontSize(8)
    doc.setFont("helvetica", "bold")
    doc.setFillColor(229, 231, 235)
    doc.rect(margin, y - 3, pageWidth - margin * 2, 8, "F")
    doc.text("Part Name", margin + 2, y + 3)
    doc.text("Qty", 120, y + 3)
    doc.text("Unit Price", 135, y + 3)
    doc.text("Total", 165, y + 3)
    y += 10
    doc.setFont("helvetica", "normal")
    let partsTotal = 0
    for (const p of data.parts) {
      const total = p.qty * p.unitPrice
      partsTotal += total
      doc.text(p.name.substring(0, 38), margin + 2, y)
      doc.text(p.qty.toString(), 120, y)
      doc.text(`Rs.${p.unitPrice.toLocaleString("en-IN")}`, 135, y)
      doc.text(`Rs.${total.toLocaleString("en-IN")}`, 165, y)
      y += 6
    }
    doc.setLineWidth(0.3)
    doc.line(margin, y, pageWidth - margin, y)
    y += 5
    doc.setFont("helvetica", "bold")
    doc.text("Parts Total:", 135, y)
    doc.text(`Rs.${partsTotal.toLocaleString("en-IN")}`, 165, y)
    y += 8
  }

  // Footer
  const footerY = doc.internal.pageSize.getHeight() - 12
  doc.setLineWidth(0.3)
  doc.setDrawColor(200, 200, 200)
  doc.line(margin, footerY - 4, pageWidth - margin, footerY - 4)
  doc.setFontSize(7)
  doc.setFont("helvetica", "italic")
  doc.setTextColor(120, 120, 120)
  doc.text("This is a computer-generated service completion report.", pageWidth / 2, footerY, { align: "center" })

  const filename = `service-report-${data.equipmentName.replace(/[^a-z0-9]/gi, "-").toLowerCase()}-${Date.now()}.pdf`
  doc.save(filename)
}
