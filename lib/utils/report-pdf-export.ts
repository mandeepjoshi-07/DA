import jsPDF from "jspdf"

interface ExportOptions {
  reportName: string
  reportType: string
  data: any
  startDate?: string
  endDate?: string
  formatCurrency: (value: number) => string
  formatDate: (date: Date) => string
}

// Helper function to draw a table manually
function drawTable(
  pdf: jsPDF,
  startY: number,
  headers: string[],
  rows: string[][],
  columnWidths?: number[],
  options?: {
    headerFillColor?: [number, number, number]
    headerTextColor?: [number, number, number]
    cellPadding?: number
    fontSize?: number
  }
): number {
  const {
    headerFillColor = [37, 99, 235],
    headerTextColor = [255, 255, 255],
    cellPadding = 5,
    fontSize = 9,
  } = options || {}

  const pageWidth = pdf.internal.pageSize.getWidth()
  const margin = 20
  const availableWidth = pageWidth - 2 * margin
  const numColumns = headers.length

  // Calculate column widths if not provided
  const widths = columnWidths || headers.map(() => availableWidth / numColumns)
  const totalWidth = widths.reduce((sum, w) => sum + w, 0)

  // Adjust widths to fit available space
  const scaleFactor = availableWidth / totalWidth
  const adjustedWidths = widths.map((w) => w * scaleFactor)

  let currentY = startY
  let xPos = margin

  // Draw header
  pdf.setFillColor(...headerFillColor)
  pdf.rect(xPos, currentY, availableWidth, fontSize + cellPadding * 2, "F")

  // Draw header text
  pdf.setTextColor(...headerTextColor)
  pdf.setFontSize(fontSize)
  pdf.setFont("helvetica", "bold")
  let headerX = margin
  headers.forEach((header, index) => {
    const text = header.length > 30 ? header.substring(0, 27) + "..." : header
    pdf.text(text, headerX + cellPadding, currentY + fontSize + cellPadding)
    headerX += adjustedWidths[index]
  })

  currentY += fontSize + cellPadding * 2

  // Draw header border
  pdf.setDrawColor(200, 200, 200)
  pdf.setLineWidth(0.5)
  pdf.line(margin, currentY, margin + availableWidth, currentY)

  // Draw rows
  pdf.setTextColor(0, 0, 0)
  pdf.setFont("helvetica", "normal")
  let rowIndex = 0

  for (const row of rows) {
    // Check if we need a new page
    if (currentY + fontSize + cellPadding * 2 > pdf.internal.pageSize.getHeight() - 20) {
      pdf.addPage()
      currentY = 20

      // Redraw header on new page
      pdf.setFillColor(...headerFillColor)
      pdf.rect(margin, currentY, availableWidth, fontSize + cellPadding * 2, "F")
      pdf.setTextColor(...headerTextColor)
      pdf.setFont("helvetica", "bold")
      headerX = margin
      headers.forEach((header, index) => {
        const text = header.length > 30 ? header.substring(0, 27) + "..." : header
        pdf.text(text, headerX + cellPadding, currentY + fontSize + cellPadding)
        headerX += adjustedWidths[index]
      })
      currentY += fontSize + cellPadding * 2
      pdf.line(margin, currentY, margin + availableWidth, currentY)
      pdf.setTextColor(0, 0, 0)
      pdf.setFont("helvetica", "normal")
    }

    // Alternate row background
    if (rowIndex % 2 === 0) {
      pdf.setFillColor(249, 250, 251)
      pdf.rect(margin, currentY, availableWidth, fontSize + cellPadding * 2, "F")
    }

    // Draw row cells
    let cellX = margin
    row.forEach((cell, colIndex) => {
      const cellText = String(cell || "").length > 30 ? String(cell || "").substring(0, 27) + "..." : String(cell || "")
      pdf.text(cellText, cellX + cellPadding, currentY + fontSize + cellPadding)
      cellX += adjustedWidths[colIndex]
    })

    currentY += fontSize + cellPadding * 2

    // Draw row border
    pdf.setDrawColor(220, 220, 220)
    pdf.line(margin, currentY, margin + availableWidth, currentY)

    rowIndex++
  }

  // Draw outer border
  pdf.setDrawColor(200, 200, 200)
  pdf.setLineWidth(0.5)
  const tableHeight = currentY - startY
  pdf.rect(margin, startY, availableWidth, tableHeight)

  return currentY
}

export async function exportReportToPDF(options: ExportOptions): Promise<void> {
  const { reportName, reportType, data, startDate, endDate, formatCurrency, formatDate } = options

  if (!data) {
    throw new Error("No data available to export")
  }

  // Create PDF instance
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  })

  const pageWidth = pdf.internal.pageSize.getWidth()
  const margin = 20
  let yPos = 20

  // Header
  pdf.setFontSize(20)
  pdf.setTextColor(37, 99, 235) // Blue
  pdf.text(reportName, margin, yPos)
  yPos += 10

  if (startDate || endDate) {
    pdf.setFontSize(12)
    pdf.setTextColor(0, 0, 0)
    const dateRange = `Date Range: ${startDate ? formatDate(new Date(startDate)) : "All"} - ${endDate ? formatDate(new Date(endDate)) : "All"}`
    pdf.text(dateRange, margin, yPos)
    yPos += 10
  }

  pdf.setFontSize(10)
  pdf.text(`Generated: ${formatDate(new Date())}`, margin, yPos)
  yPos += 10

  // Draw line
  pdf.setDrawColor(37, 99, 235)
  pdf.setLineWidth(0.5)
  pdf.line(margin, yPos, pageWidth - margin, yPos)
  yPos += 10

  // Summary section
  if (data.summary) {
    pdf.setFontSize(14)
    pdf.setTextColor(37, 99, 235)
    pdf.text("Summary", margin, yPos)
    yPos += 8

    pdf.setFontSize(10)
    pdf.setTextColor(0, 0, 0)

    const summaryRows: any[] = []
    if (typeof data.summary === "object") {
      Object.entries(data.summary).forEach(([key, value]) => {
        const label = key.replace(/([A-Z])/g, " $1").replace(/^./, (str) => str.toUpperCase())
        let displayValue: string
        if (typeof value === "number" && value > 1000) {
          displayValue = formatCurrency(value)
        } else if (typeof value === "number" && value <= 1 && value > 0) {
          displayValue = `${((value as number) * 100).toFixed(1)}%`
        } else {
          displayValue = String(value)
        }
        summaryRows.push([label, displayValue])
      })
    }

    if (summaryRows.length > 0) {
      yPos = drawTable(pdf, yPos, ["Metric", "Value"], summaryRows, undefined, {
        headerFillColor: [37, 99, 235],
        headerTextColor: [255, 255, 255],
        fontSize: 9,
      }) + 10
    }
  }

  // Detailed data based on report type
  if (data.projects && Array.isArray(data.projects)) {
    // Project Timeline Analysis or Project Status
    if (data.projects.length > 0) {
      pdf.addPage()
      yPos = 20
      pdf.setFontSize(14)
      pdf.setTextColor(37, 99, 235)
      pdf.text("Project Details", margin, yPos)
      yPos += 8

      const headers = Object.keys(data.projects[0]).filter((h) => h !== "stages" && h !== "projectId")
      const headerLabels = headers.map((h) => h.replace(/([A-Z])/g, " $1").replace(/^./, (str) => str.toUpperCase()))

      const projectRows = data.projects.map((project: any) => {
        return headers.map((header) => {
          const value = project[header]
          if (value instanceof Date || (typeof value === "string" && value.includes("T"))) {
            return formatDate(new Date(value))
          }
          if (typeof value === "boolean") {
            return value ? "Yes" : "No"
          }
          return value?.toString() || ""
        })
      })

      yPos = drawTable(pdf, yPos, headerLabels, projectRows, undefined, {
        headerFillColor: [37, 99, 235],
        headerTextColor: [255, 255, 255],
        fontSize: 8,
      })
    }
  } else if (data.byProject && Array.isArray(data.byProject)) {
    // Monthly Revenue Report
    pdf.addPage()
    yPos = 20
    pdf.setFontSize(14)
    pdf.setTextColor(37, 99, 235)
    pdf.text("Revenue by Project", margin, yPos)
    yPos += 8

    const revenueRows = data.byProject.map((item: any) => [
      item.projectName || "",
      formatCurrency(item.revenue || 0),
      String(item.invoiceCount || 0),
    ])

    yPos = drawTable(pdf, yPos, ["Project", "Revenue", "Invoice Count"], revenueRows, undefined, {
      headerFillColor: [37, 99, 235],
      headerTextColor: [255, 255, 255],
      fontSize: 9,
    })
  } else if (data.bySupplier && Array.isArray(data.bySupplier)) {
    // Expense Analysis
    pdf.addPage()
    yPos = 20
    pdf.setFontSize(14)
    pdf.setTextColor(37, 99, 235)
    pdf.text("Expenses by Supplier", margin, yPos)
    yPos += 8

    const supplierRows = data.bySupplier.map((item: any) => [
      item.supplierName || "",
      formatCurrency(item.total || 0),
      String(item.orderCount || 0),
    ])

    yPos = drawTable(pdf, yPos, ["Supplier", "Total", "Order Count"], supplierRows, undefined, {
      headerFillColor: [37, 99, 235],
      headerTextColor: [255, 255, 255],
      fontSize: 9,
    })
  } else if (data.agingBuckets) {
    // Invoice Aging Report
    pdf.addPage()
    yPos = 20
    pdf.setFontSize(14)
    pdf.setTextColor(37, 99, 235)
    pdf.text("Aging Buckets", margin, yPos)
    yPos += 8

    const agingRows = Object.values(data.agingBuckets).map((bucket: any) => [
      bucket.label || "",
      formatCurrency(bucket.amount || 0),
      String(bucket.count || 0),
    ])

    yPos = drawTable(pdf, yPos, ["Period", "Amount", "Invoice Count"], agingRows, undefined, {
      headerFillColor: [37, 99, 235],
      headerTextColor: [255, 255, 255],
      fontSize: 9,
    })
  } else if (data.items && Array.isArray(data.items)) {
    // Generic items array
    if (data.items.length > 0) {
      pdf.addPage()
      yPos = 20
      pdf.setFontSize(14)
      pdf.setTextColor(37, 99, 235)
      pdf.text("Details", margin, yPos)
      yPos += 8

      const headers = Object.keys(data.items[0])
      const headerLabels = headers.map((h) => h.replace(/([A-Z])/g, " $1").replace(/^./, (str) => str.toUpperCase()))

      const itemRows = data.items.map((item: any) => {
        return headers.map((header) => {
          const value = item[header]
          if (typeof value === "number" && value > 1000) {
            return formatCurrency(value)
          }
          if (typeof value === "number" && value <= 1 && value > 0) {
            return `${(value * 100).toFixed(1)}%`
          }
          if (value instanceof Date || (typeof value === "string" && value.includes("T"))) {
            return formatDate(new Date(value))
          }
          return value?.toString() || ""
        })
      })

      yPos = drawTable(pdf, yPos, headerLabels, itemRows, undefined, {
        headerFillColor: [37, 99, 235],
        headerTextColor: [255, 255, 255],
        fontSize: 8,
      })
    }
  }

  // Save PDF
  const sanitizedReportName = reportName.replace(/[^a-zA-Z0-9]/g, "_")
  pdf.save(`${sanitizedReportName}_${new Date().toISOString().split("T")[0]}.pdf`)
}

