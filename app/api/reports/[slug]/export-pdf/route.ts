import { NextRequest, NextResponse } from "next/server"
import puppeteer from "puppeteer"
import { getAuthenticatedUser } from "@/lib/auth"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { slug } = await params
    const { reportName, data, startDate, endDate } = await request.json()

    if (!data) {
      return NextResponse.json({ success: false, error: "No data provided" }, { status: 400 })
    }

    // Generate HTML content for the PDF
    const htmlContent = generateReportHTML(reportName, data, startDate, endDate)

    // Launch Puppeteer
    const browser = await puppeteer.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    })

    const page = await browser.newPage()
    await page.setContent(htmlContent, { waitUntil: "networkidle0" })

    // Generate PDF
    const pdfBuffer = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: {
        top: "20mm",
        right: "20mm",
        bottom: "20mm",
        left: "20mm",
      },
    })

    await browser.close()

    // Return PDF as response
    return new NextResponse(Buffer.from(pdfBuffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${reportName.replace(/[^a-zA-Z0-9]/g, "_")}_${new Date().toISOString().split("T")[0]}.pdf"`,
      },
    })
  } catch (error) {
    console.error("PDF generation error:", error)
    return NextResponse.json({ success: false, error: "Failed to generate PDF" }, { status: 500 })
  }
}

function generateReportHTML(reportName: string, data: any, startDate?: string, endDate?: string): string {
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(value)
  }

  const formatDate = (date: Date | string | null | undefined) => {
    if (!date) return "N/A"
    try {
      const dateObj = typeof date === "string" ? new Date(date) : date
      if (isNaN(dateObj.getTime())) return "N/A"
      return new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      }).format(dateObj)
    } catch (error) {
      return "N/A"
    }
  }

  let summaryHTML = ""
  let tableHTML = ""

  // Generate summary section
  if (data.summary && typeof data.summary === "object") {
    summaryHTML = `
      <div style="margin-bottom: 30px;">
        <h2 style="color: #2563eb; font-size: 18px; margin-bottom: 15px; font-weight: bold;">Summary</h2>
        <table style="width: 100%; border-collapse: collapse;">
          ${Object.entries(data.summary)
            .map(([key, value]) => {
              const label = key.replace(/([A-Z])/g, " $1").replace(/^./, (str) => str.toUpperCase())
              let displayValue: string
              if (typeof value === "number" && value > 1000) {
                displayValue = formatCurrency(value)
              } else if (typeof value === "number" && value < 1 && value > 0) {
                displayValue = `${((value as number) * 100).toFixed(1)}%`
              } else {
                displayValue = String(value)
              }
              return `
                <tr style="border-bottom: 1px solid #e5e7eb;">
                  <td style="padding: 8px; font-weight: 600; width: 50%;">${label}</td>
                  <td style="padding: 8px;">${displayValue}</td>
                </tr>
              `
            })
            .join("")}
        </table>
      </div>
    `
  }

  // Generate table section based on data type
  if (data.projects && Array.isArray(data.projects)) {
    // Filter out "On Hold" projects from PDF export
    const filteredProjects = data.projects.filter((project: any) => {
      const status = project.status || ""
      const normalizedStatus = typeof status === "string" ? status.toLowerCase() : ""
      return normalizedStatus !== "on hold" && normalizedStatus !== "on_hold"
    })

    if (filteredProjects.length === 0) {
      tableHTML = `<div><p>No projects available (excluding On Hold projects)</p></div>`
    } else {
      const headers = Object.keys(filteredProjects[0]).filter((h) => h !== "stages" && h !== "projectId" && h !== "id")
      const headerLabels = headers.map((h) => h.replace(/([A-Z])/g, " $1").replace(/^./, (str) => str.toUpperCase()))

      tableHTML = `
        <div>
          <h2 style="color: #2563eb; font-size: 18px; margin-bottom: 15px; font-weight: bold;">Project Details</h2>
          <table style="width: 100%; border-collapse: collapse; border: 1px solid #e5e7eb;">
            <thead>
              <tr style="background-color: #2563eb; color: white;">
                ${headerLabels.map((h) => `<th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb; font-size: 11px;">${h}</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${filteredProjects
                .map((project: any, idx: number) => {
                const bgColor = idx % 2 === 0 ? "#f9fafb" : "white"
                return `
                  <tr style="background-color: ${bgColor};">
                    ${headers
                      .map((header) => {
                        const value = project[header]
                        let displayValue = value
                        
                        // Check if value is a date - more specific check
                        const isDateValue = value instanceof Date || 
                          (typeof value === "string" && (
                            /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2})?/.test(value) ||
                            (!isNaN(Date.parse(value)) && value.length > 10)
                          ))
                        
                        if (isDateValue) {
                          displayValue = formatDate(value)
                        } else if (typeof value === "boolean") {
                          displayValue = value ? "Yes" : "No"
                        } else if (typeof value === "number" && value > 1000) {
                          displayValue = formatCurrency(value)
                        } else if (typeof value === "number" && value >= 0 && header === "progress") {
                          // Ensure progress is between 0 and 100
                          const progressValue = Math.max(0, Math.min(100, value))
                          displayValue = `${progressValue}%`
                        } else if (value === null || value === undefined || value === "") {
                          displayValue = "N/A"
                        } else {
                          displayValue = String(value)
                        }
                        return `<td style="padding: 8px; border: 1px solid #e5e7eb; font-size: 11px; word-wrap: break-word; max-width: 150px;">${displayValue ?? ""}</td>`
                      })
                      .join("")}
                  </tr>
                `
              })
              .join("")}
          </tbody>
        </table>
      </div>
    `
    }
  } else if (data.byProject && Array.isArray(data.byProject)) {
    tableHTML = `
      <div>
        <h2 style="color: #2563eb; font-size: 18px; margin-bottom: 15px; font-weight: bold;">Revenue by Project</h2>
        <table style="width: 100%; border-collapse: collapse; border: 1px solid #e5e7eb;">
          <thead>
            <tr style="background-color: #2563eb; color: white;">
              <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Project</th>
              <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Revenue</th>
              <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Invoice Count</th>
            </tr>
          </thead>
          <tbody>
            ${data.byProject
              .map((item: any, idx: number) => {
                const bgColor = idx % 2 === 0 ? "#f9fafb" : "white"
                return `
                  <tr style="background-color: ${bgColor};">
                    <td style="padding: 8px; border: 1px solid #e5e7eb;">${item.projectName || ""}</td>
                    <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb;">${formatCurrency(item.revenue || 0)}</td>
                    <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb;">${item.invoiceCount || 0}</td>
                  </tr>
                `
              })
              .join("")}
          </tbody>
        </table>
      </div>
    `
  } else if (data.bySupplier && Array.isArray(data.bySupplier)) {
    tableHTML = `
      <div>
        <h2 style="color: #2563eb; font-size: 18px; margin-bottom: 15px; font-weight: bold;">Expenses by Supplier</h2>
        <table style="width: 100%; border-collapse: collapse; border: 1px solid #e5e7eb;">
          <thead>
            <tr style="background-color: #2563eb; color: white;">
              <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Supplier</th>
              <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Total</th>
              <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Order Count</th>
            </tr>
          </thead>
          <tbody>
            ${data.bySupplier
              .map((item: any, idx: number) => {
                const bgColor = idx % 2 === 0 ? "#f9fafb" : "white"
                return `
                  <tr style="background-color: ${bgColor};">
                    <td style="padding: 8px; border: 1px solid #e5e7eb;">${item.supplierName || ""}</td>
                    <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb;">${formatCurrency(item.total || 0)}</td>
                    <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb;">${item.orderCount || 0}</td>
                  </tr>
                `
              })
              .join("")}
          </tbody>
        </table>
      </div>
    `
  } else if (data.agingBuckets) {
    // Invoice Aging Report - Summary
    tableHTML = `
      <div>
        <h2 style="color: #2563eb; font-size: 18px; margin-bottom: 15px; font-weight: bold;">Aging Buckets Summary</h2>
        <table style="width: 100%; border-collapse: collapse; border: 1px solid #e5e7eb;">
          <thead>
            <tr style="background-color: #2563eb; color: white;">
              <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Period</th>
              <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Amount</th>
              <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Invoice Count</th>
            </tr>
          </thead>
          <tbody>
            ${Object.values(data.agingBuckets)
              .map((bucket: any, idx: number) => {
                const bgColor = idx % 2 === 0 ? "#f9fafb" : "white"
                return `
                  <tr style="background-color: ${bgColor};">
                    <td style="padding: 8px; border: 1px solid #e5e7eb;">${bucket.label || ""}</td>
                    <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb;">${formatCurrency(bucket.amount || 0)}</td>
                    <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb;">${bucket.count || 0}</td>
                  </tr>
                `
              })
              .join("")}
          </tbody>
        </table>
      </div>
    `

    // Add detailed invoices by bucket
    Object.entries(data.agingBuckets).forEach(([key, bucket]: [string, any]) => {
      if (bucket.invoices && bucket.invoices.length > 0) {
        const sortedInvoices = [...bucket.invoices].sort((a: any, b: any) => b.daysOverdue - a.daysOverdue)

        tableHTML += `
          <div style="margin-top: 30px;">
            <h2 style="color: #2563eb; font-size: 18px; margin-bottom: 15px; font-weight: bold;">${bucket.label} - Detailed Invoices (${bucket.count} invoices)</h2>
            <table style="width: 100%; border-collapse: collapse; border: 1px solid #e5e7eb;">
              <thead>
                <tr style="background-color: #2563eb; color: white;">
                  <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Invoice Number</th>
                  <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Client</th>
                  <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Project</th>
                  <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Issue Date</th>
                  <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Due Date</th>
                  <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Total Amount</th>
                  <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Outstanding</th>
                  <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Days Overdue</th>
                  <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Status</th>
                </tr>
              </thead>
              <tbody>
                ${sortedInvoices
                  .map((invoice: any, idx: number) => {
                    const bgColor = idx % 2 === 0 ? "#f9fafb" : "white"
                    const overdueColor = invoice.daysOverdue > 90 ? "#ef4444" : invoice.daysOverdue > 60 ? "#f97316" : invoice.daysOverdue > 30 ? "#eab308" : invoice.daysOverdue > 0 ? "#3b82f6" : "#10b981"
                    return `
                      <tr style="background-color: ${bgColor};">
                        <td style="padding: 8px; border: 1px solid #e5e7eb;">${invoice.invoiceNumber || `#${invoice.id}`}</td>
                        <td style="padding: 8px; border: 1px solid #e5e7eb;">${invoice.clientName || "N/A"}</td>
                        <td style="padding: 8px; border: 1px solid #e5e7eb;">${invoice.projectName || "N/A"}</td>
                        <td style="padding: 8px; border: 1px solid #e5e7eb;">${formatDate(invoice.issueDate)}</td>
                        <td style="padding: 8px; border: 1px solid #e5e7eb;">${formatDate(invoice.dueDate)}</td>
                        <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb;">${formatCurrency(invoice.total || 0)}</td>
                        <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb; color: #ef4444; font-weight: bold;">${formatCurrency(invoice.outstanding || 0)}</td>
                        <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb; color: ${overdueColor};">${invoice.daysOverdue > 0 ? `${invoice.daysOverdue} days` : "Current"}</td>
                        <td style="padding: 8px; border: 1px solid #e5e7eb;">${invoice.status || "N/A"}</td>
                      </tr>
                    `
                  })
                  .join("")}
              </tbody>
              <tfoot style="background-color: #f3f4f6; font-weight: bold;">
                <tr style="border-top: 2px solid #e5e7eb;">
                  <td colspan="5" style="padding: 10px; border: 1px solid #e5e7eb;">Total for ${bucket.label}</td>
                  <td style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">${formatCurrency(sortedInvoices.reduce((sum: number, inv: any) => sum + (inv.total || 0), 0))}</td>
                  <td style="padding: 10px; text-align: right; border: 1px solid #e5e7eb; color: #ef4444;">${formatCurrency(bucket.amount || 0)}</td>
                  <td colspan="2" style="padding: 10px; border: 1px solid #e5e7eb;">${bucket.count} invoices</td>
                </tr>
              </tfoot>
            </table>
          </div>
        `
      }
    })

    // Add all invoices summary
    if (data.invoices && Array.isArray(data.invoices) && data.invoices.length > 0) {
      tableHTML += `
        <div style="margin-top: 30px;">
          <h2 style="color: #2563eb; font-size: 18px; margin-bottom: 15px; font-weight: bold;">All Outstanding Invoices Summary</h2>
          <table style="width: 100%; border-collapse: collapse; border: 1px solid #e5e7eb;">
            <thead>
              <tr style="background-color: #2563eb; color: white;">
                <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Invoice Number</th>
                <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Client</th>
                <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Project</th>
                <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Due Date</th>
                <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Outstanding</th>
                <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Days Overdue</th>
              </tr>
            </thead>
            <tbody>
              ${data.invoices
                .map((invoice: any, idx: number) => {
                  const bgColor = idx % 2 === 0 ? "#f9fafb" : "white"
                  const overdueColor = invoice.daysOverdue > 90 ? "#ef4444" : invoice.daysOverdue > 60 ? "#f97316" : invoice.daysOverdue > 30 ? "#eab308" : invoice.daysOverdue > 0 ? "#3b82f6" : "#10b981"
                  return `
                    <tr style="background-color: ${bgColor};">
                      <td style="padding: 8px; border: 1px solid #e5e7eb;">${invoice.invoiceNumber || `#${invoice.id}`}</td>
                      <td style="padding: 8px; border: 1px solid #e5e7eb;">${invoice.clientName || "N/A"}</td>
                      <td style="padding: 8px; border: 1px solid #e5e7eb;">${invoice.projectName || "N/A"}</td>
                      <td style="padding: 8px; border: 1px solid #e5e7eb;">${formatDate(invoice.dueDate)}</td>
                      <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb; color: #ef4444; font-weight: bold;">${formatCurrency(invoice.outstanding || 0)}</td>
                      <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb; color: ${overdueColor};">${invoice.daysOverdue > 0 ? `${invoice.daysOverdue} days` : "Current"}</td>
                    </tr>
                  `
                })
                .join("")}
            </tbody>
            <tfoot style="background-color: #f3f4f6; font-weight: bold;">
              <tr style="border-top: 2px solid #e5e7eb;">
                <td colspan="4" style="padding: 10px; border: 1px solid #e5e7eb;">Total Outstanding</td>
                <td style="padding: 10px; text-align: right; border: 1px solid #e5e7eb; color: #ef4444;">${formatCurrency(data.invoices.reduce((sum: number, inv: any) => sum + (inv.outstanding || 0), 0))}</td>
                <td style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">${data.invoices.length} invoices</td>
              </tr>
            </tfoot>
          </table>
        </div>
      `
    }
  } else if (data.categoryUsage || data.itemUsage || data.stockLevels || data.detailedUsage) {
    // Inventory Usage Report
    tableHTML = ""

    if (data.categoryUsage && Array.isArray(data.categoryUsage) && data.categoryUsage.length > 0) {
      tableHTML += `
        <div>
          <h2 style="color: #2563eb; font-size: 18px; margin-bottom: 15px; font-weight: bold;">Usage by Category</h2>
          <table style="width: 100%; border-collapse: collapse; border: 1px solid #e5e7eb;">
            <thead>
              <tr style="background-color: #2563eb; color: white;">
                <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Category</th>
                <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Total Quantity</th>
                <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Total Value</th>
                <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Items Used</th>
                <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Projects</th>
              </tr>
            </thead>
            <tbody>
              ${data.categoryUsage
                .map((cat: any, idx: number) => {
                  const bgColor = idx % 2 === 0 ? "#f9fafb" : "white"
                  return `
                    <tr style="background-color: ${bgColor};">
                      <td style="padding: 8px; border: 1px solid #e5e7eb;">${cat.category || "Uncategorized"}</td>
                      <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb;">${cat.totalQuantity || 0}</td>
                      <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb; color: #10b981;">${formatCurrency(cat.totalValue || 0)}</td>
                      <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb;">${cat.itemCount || 0}</td>
                      <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb;">${cat.projects || 0}</td>
                    </tr>
                  `
                })
                .join("")}
            </tbody>
          </table>
        </div>
      `
    }

    if (data.itemUsage && Array.isArray(data.itemUsage) && data.itemUsage.length > 0) {
      const sortedItems = [...data.itemUsage].sort((a: any, b: any) => b.totalQuantity - a.totalQuantity)
      tableHTML += `
        <div style="margin-top: 30px;">
          <h2 style="color: #2563eb; font-size: 18px; margin-bottom: 15px; font-weight: bold;">Usage by Item</h2>
          <table style="width: 100%; border-collapse: collapse; border: 1px solid #e5e7eb;">
            <thead>
              <tr style="background-color: #2563eb; color: white;">
                <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Item Name</th>
                <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Category</th>
                <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Unit</th>
                <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Total Quantity</th>
                <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Total Value</th>
                <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Usage Count</th>
                <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Projects</th>
              </tr>
            </thead>
            <tbody>
              ${sortedItems
                .map((item: any, idx: number) => {
                  const bgColor = idx % 2 === 0 ? "#f9fafb" : "white"
                  return `
                    <tr style="background-color: ${bgColor};">
                      <td style="padding: 8px; border: 1px solid #e5e7eb;">${item.itemName || "Unknown"}</td>
                      <td style="padding: 8px; border: 1px solid #e5e7eb;">${item.category || "Uncategorized"}</td>
                      <td style="padding: 8px; border: 1px solid #e5e7eb;">${item.unit || "unit"}</td>
                      <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb;">${item.totalQuantity || 0}</td>
                      <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb; color: #10b981;">${formatCurrency(item.totalValue || 0)}</td>
                      <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb;">${item.usageCount || 0}</td>
                      <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb;">${item.projects || 0}</td>
                    </tr>
                  `
                })
                .join("")}
            </tbody>
          </table>
        </div>
      `
    }

    if (data.stockLevels && Array.isArray(data.stockLevels) && data.stockLevels.length > 0) {
      const sortedStock = [...data.stockLevels].sort((a: any, b: any) => a.availableStock - b.availableStock)
      tableHTML += `
        <div style="margin-top: 30px;">
          <h2 style="color: #2563eb; font-size: 18px; margin-bottom: 15px; font-weight: bold;">Stock Levels</h2>
          <table style="width: 100%; border-collapse: collapse; border: 1px solid #e5e7eb;">
            <thead>
              <tr style="background-color: #2563eb; color: white;">
                <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Item Name</th>
                <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Category</th>
                <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Unit</th>
                <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Current Stock</th>
                <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Available Stock</th>
                <th style="padding: 10px; text-align: center; border: 1px solid #e5e7eb;">Status</th>
              </tr>
            </thead>
            <tbody>
              ${sortedStock
                .map((stock: any, idx: number) => {
                  const bgColor = idx % 2 === 0 ? "#f9fafb" : "white"
                  const statusColor = stock.lowStock ? "#ef4444" : stock.availableStock < stock.currentStock * 0.2 ? "#eab308" : "#10b981"
                  const statusText = stock.lowStock ? "Low Stock" : stock.availableStock < stock.currentStock * 0.2 ? "Warning" : "In Stock"
                  return `
                    <tr style="background-color: ${bgColor};">
                      <td style="padding: 8px; border: 1px solid #e5e7eb;">${stock.itemName || "Unknown"}</td>
                      <td style="padding: 8px; border: 1px solid #e5e7eb;">${stock.category || "Uncategorized"}</td>
                      <td style="padding: 8px; border: 1px solid #e5e7eb;">${stock.unit || "unit"}</td>
                      <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb;">${stock.currentStock || 0}</td>
                      <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb;">${stock.availableStock || 0}</td>
                      <td style="padding: 8px; text-align: center; border: 1px solid #e5e7eb; color: ${statusColor}; font-weight: bold;">${statusText}</td>
                    </tr>
                  `
                })
                .join("")}
            </tbody>
          </table>
        </div>
      `
    }

    if (data.detailedUsage && Array.isArray(data.detailedUsage) && data.detailedUsage.length > 0) {
      tableHTML += `
        <div style="margin-top: 30px;">
          <h2 style="color: #2563eb; font-size: 18px; margin-bottom: 15px; font-weight: bold;">Detailed Usage Records</h2>
          <table style="width: 100%; border-collapse: collapse; border: 1px solid #e5e7eb;">
            <thead>
              <tr style="background-color: #2563eb; color: white;">
                <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Item Name</th>
                <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">SKU</th>
                <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Category</th>
                <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Project</th>
                <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Client</th>
                <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Supplier</th>
                <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Quantity</th>
                <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Unit Price</th>
                <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Total Value</th>
                <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Usage Date</th>
              </tr>
            </thead>
            <tbody>
              ${data.detailedUsage
                .map((usage: any, idx: number) => {
                  const bgColor = idx % 2 === 0 ? "#f9fafb" : "white"
                  return `
                    <tr style="background-color: ${bgColor};">
                      <td style="padding: 8px; border: 1px solid #e5e7eb;">${usage.itemName || "Unknown"}</td>
                      <td style="padding: 8px; border: 1px solid #e5e7eb;">${usage.itemSku || "N/A"}</td>
                      <td style="padding: 8px; border: 1px solid #e5e7eb;">${usage.category || "Uncategorized"}</td>
                      <td style="padding: 8px; border: 1px solid #e5e7eb;">${usage.projectName || "Unknown Project"}</td>
                      <td style="padding: 8px; border: 1px solid #e5e7eb;">${usage.projectClient || "N/A"}</td>
                      <td style="padding: 8px; border: 1px solid #e5e7eb;">${usage.supplierName || "N/A"}</td>
                      <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb;">${usage.quantity || 0}</td>
                      <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb;">${formatCurrency(usage.unitPrice || 0)}</td>
                      <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb; color: #10b981; font-weight: bold;">${formatCurrency(usage.totalValue || 0)}</td>
                      <td style="padding: 8px; border: 1px solid #e5e7eb;">${formatDate(usage.usageDate)}</td>
                    </tr>
                  `
                })
                .join("")}
            </tbody>
          </table>
        </div>
      `
    }
  } else if (data.items && Array.isArray(data.items)) {
    if (data.items.length > 0) {
      const headers = Object.keys(data.items[0])
      const headerLabels = headers.map((h) => h.replace(/([A-Z])/g, " $1").replace(/^./, (str) => str.toUpperCase()))

      tableHTML = `
        <div>
          <h2 style="color: #2563eb; font-size: 18px; margin-bottom: 15px; font-weight: bold;">Details</h2>
          <table style="width: 100%; border-collapse: collapse; border: 1px solid #e5e7eb;">
            <thead>
              <tr style="background-color: #2563eb; color: white;">
                ${headerLabels.map((h) => `<th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">${h}</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${data.items
                .map((item: any, idx: number) => {
                  const bgColor = idx % 2 === 0 ? "#f9fafb" : "white"
                  return `
                    <tr style="background-color: ${bgColor};">
                      ${headers
                        .map((header) => {
                          const value = item[header]
                          let displayValue = value
                          if (typeof value === "number" && value > 1000) {
                            displayValue = formatCurrency(value)
                          } else if (typeof value === "number" && value <= 1 && value > 0) {
                            displayValue = `${(value * 100).toFixed(1)}%`
                          } else {
                            // Check if value is a date - more specific check
                            const isDateValue = value instanceof Date || 
                              (typeof value === "string" && (
                                /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2})?/.test(value) ||
                                (!isNaN(Date.parse(value)) && value.length > 10)
                              ))
                            
                            if (isDateValue) {
                              displayValue = formatDate(value)
                            }
                          }
                          return `<td style="padding: 8px; border: 1px solid #e5e7eb;">${displayValue?.toString() || ""}</td>`
                        })
                        .join("")}
                    </tr>
                  `
                })
                .join("")}
            </tbody>
          </table>
        </div>
      `
    }
  } else if (data.monthly && Array.isArray(data.monthly)) {
    // Profit & Loss Statement - Monthly breakdown
    const sortedMonthly = [...data.monthly].sort((a: any, b: any) => {
      return new Date(b.month).getTime() - new Date(a.month).getTime()
    })

    tableHTML = `
      <div>
        <h2 style="color: #2563eb; font-size: 18px; margin-bottom: 15px; font-weight: bold;">Monthly Profit & Loss Breakdown</h2>
        <table style="width: 100%; border-collapse: collapse; border: 1px solid #e5e7eb;">
          <thead>
            <tr style="background-color: #2563eb; color: white;">
              <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Month</th>
              <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Revenue</th>
              <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Expenses</th>
              <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Profit/Loss</th>
              <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Margin</th>
            </tr>
          </thead>
          <tbody>
            ${sortedMonthly
              .map((month: any, idx: number) => {
                const bgColor = idx % 2 === 0 ? "#f9fafb" : "white"
                const profitColor = (month.profit || 0) >= 0 ? "#10b981" : "#ef4444"
                const marginColor = (month.margin || 0) >= 0 ? "#10b981" : "#ef4444"
                return `
                  <tr style="background-color: ${bgColor};">
                    <td style="padding: 8px; border: 1px solid #e5e7eb;">${month.month || ""}</td>
                    <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb; color: #10b981;">${formatCurrency(month.revenue || 0)}</td>
                    <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb; color: #ef4444;">${formatCurrency(month.expenses || 0)}</td>
                    <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb; color: ${profitColor};">${formatCurrency(month.profit || 0)}</td>
                    <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb; color: ${marginColor};">${(month.margin || 0).toFixed(2)}%</td>
                  </tr>
                `
              })
              .join("")}
          </tbody>
          ${data.summary
            ? `
            <tfoot style="background-color: #f3f4f6; font-weight: bold;">
              <tr style="border-top: 2px solid #e5e7eb;">
                <td style="padding: 10px; border: 1px solid #e5e7eb;">Total</td>
                <td style="padding: 10px; text-align: right; border: 1px solid #e5e7eb; color: #10b981;">${formatCurrency(data.summary.totalRevenue || 0)}</td>
                <td style="padding: 10px; text-align: right; border: 1px solid #e5e7eb; color: #ef4444;">${formatCurrency(data.summary.totalExpenses || 0)}</td>
                <td style="padding: 10px; text-align: right; border: 1px solid #e5e7eb; color: ${data.summary.grossProfit >= 0 ? "#10b981" : "#ef4444"};">${formatCurrency(data.summary.grossProfit || 0)}</td>
                <td style="padding: 10px; text-align: right; border: 1px solid #e5e7eb; color: ${data.summary.profitMargin >= 0 ? "#10b981" : "#ef4444"};">${(data.summary.profitMargin || 0).toFixed(2)}%</td>
              </tr>
            </tfoot>
            `
            : ""}
        </table>
      </div>
    `

    // Add revenue details (invoices)
    if (data.invoices && Array.isArray(data.invoices) && data.invoices.length > 0) {
      tableHTML += `
        <div style="margin-top: 30px;">
          <h2 style="color: #2563eb; font-size: 18px; margin-bottom: 15px; font-weight: bold;">Revenue Details - Paid Invoices</h2>
          <table style="width: 100%; border-collapse: collapse; border: 1px solid #e5e7eb;">
            <thead>
              <tr style="background-color: #2563eb; color: white;">
                <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Invoice Number</th>
                <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Project</th>
                <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Amount</th>
                <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Date</th>
              </tr>
            </thead>
            <tbody>
              ${data.invoices
                .map((invoice: any, idx: number) => {
                  const bgColor = idx % 2 === 0 ? "#f9fafb" : "white"
                  return `
                    <tr style="background-color: ${bgColor};">
                      <td style="padding: 8px; border: 1px solid #e5e7eb;">${invoice.invoiceNumber || `#${invoice.id}`}</td>
                      <td style="padding: 8px; border: 1px solid #e5e7eb;">${invoice.projectName || "N/A"}</td>
                      <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb; color: #10b981;">${formatCurrency(invoice.amount || 0)}</td>
                      <td style="padding: 8px; border: 1px solid #e5e7eb;">${formatDate(invoice.date)}</td>
                    </tr>
                  `
                })
                .join("")}
            </tbody>
            <tfoot style="background-color: #f3f4f6; font-weight: bold;">
              <tr style="border-top: 2px solid #e5e7eb;">
                <td colspan="2" style="padding: 10px; border: 1px solid #e5e7eb;">Total Revenue</td>
                <td style="padding: 10px; text-align: right; border: 1px solid #e5e7eb; color: #10b981;">${formatCurrency(data.invoices.reduce((sum: number, inv: any) => sum + (inv.amount || 0), 0))}</td>
                <td style="padding: 10px; border: 1px solid #e5e7eb;">${data.invoices.length} invoices</td>
              </tr>
            </tfoot>
          </table>
        </div>
      `
    }

    // Add expense details (purchase orders)
    if (data.expenses && Array.isArray(data.expenses) && data.expenses.length > 0) {
      tableHTML += `
        <div style="margin-top: 30px;">
          <h2 style="color: #2563eb; font-size: 18px; margin-bottom: 15px; font-weight: bold;">Expense Details - Purchase Orders</h2>
          <table style="width: 100%; border-collapse: collapse; border: 1px solid #e5e7eb;">
            <thead>
              <tr style="background-color: #2563eb; color: white;">
                <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Order Number</th>
                <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Supplier</th>
                <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Amount</th>
                <th style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">Items</th>
                <th style="padding: 10px; text-align: left; border: 1px solid #e5e7eb;">Date</th>
              </tr>
            </thead>
            <tbody>
              ${data.expenses
                .map((expense: any, idx: number) => {
                  const bgColor = idx % 2 === 0 ? "#f9fafb" : "white"
                  return `
                    <tr style="background-color: ${bgColor};">
                      <td style="padding: 8px; border: 1px solid #e5e7eb;">${expense.orderNumber || `#${expense.id}`}</td>
                      <td style="padding: 8px; border: 1px solid #e5e7eb;">${expense.supplierName || "N/A"}</td>
                      <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb; color: #ef4444;">${formatCurrency(expense.amount || 0)}</td>
                      <td style="padding: 8px; text-align: right; border: 1px solid #e5e7eb;">${expense.itemCount || 0}</td>
                      <td style="padding: 8px; border: 1px solid #e5e7eb;">${formatDate(expense.date)}</td>
                    </tr>
                  `
                })
                .join("")}
            </tbody>
            <tfoot style="background-color: #f3f4f6; font-weight: bold;">
              <tr style="border-top: 2px solid #e5e7eb;">
                <td colspan="2" style="padding: 10px; border: 1px solid #e5e7eb;">Total Expenses</td>
                <td style="padding: 10px; text-align: right; border: 1px solid #e5e7eb; color: #ef4444;">${formatCurrency(data.expenses.reduce((sum: number, exp: any) => sum + (exp.amount || 0), 0))}</td>
                <td style="padding: 10px; text-align: right; border: 1px solid #e5e7eb;">${data.expenses.reduce((sum: number, exp: any) => sum + (exp.itemCount || 0), 0)} items</td>
                <td style="padding: 10px; border: 1px solid #e5e7eb;">${data.expenses.length} orders</td>
              </tr>
            </tfoot>
          </table>
        </div>
      `
    }
  }

  const dateRangeText = startDate || endDate
    ? `<p style="color: #6b7280; font-size: 12px; margin-bottom: 20px;">Date Range: ${startDate ? formatDate(startDate) : "All"} - ${endDate ? formatDate(endDate) : "All"}</p>`
    : ""

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <style>
          * {
            box-sizing: border-box;
          }
          body {
            font-family: Arial, sans-serif;
            padding: 20px;
            color: #1f2937;
            margin: 0;
          }
          h1 {
            color: #2563eb;
            font-size: 24px;
            margin-bottom: 10px;
            font-weight: bold;
          }
          h2 {
            color: #2563eb;
            font-size: 18px;
            margin-top: 30px;
            margin-bottom: 15px;
            font-weight: bold;
            page-break-after: avoid;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 20px;
            font-size: 11px;
            page-break-inside: auto;
          }
          thead {
            display: table-header-group;
          }
          tbody {
            display: table-row-group;
          }
          tr {
            page-break-inside: avoid;
            page-break-after: auto;
          }
          th, td {
            padding: 8px;
            text-align: left;
            border: 1px solid #e5e7eb;
            word-wrap: break-word;
            max-width: 150px;
          }
          th {
            background-color: #2563eb;
            color: white;
            font-weight: bold;
            font-size: 11px;
          }
          @media print {
            body {
              padding: 10px;
            }
            table {
              font-size: 9px;
            }
            th, td {
              padding: 6px;
              max-width: 120px;
            }
          }
        </style>
      </head>
      <body>
        <h1>${reportName}</h1>
        ${dateRangeText}
        <p style="color: #6b7280; font-size: 12px; margin-bottom: 30px;">Generated: ${formatDate(new Date())}</p>
        <hr style="border: 1px solid #e5e7eb; margin: 20px 0;">
        ${summaryHTML}
        ${tableHTML}
      </body>
    </html>
  `
}

