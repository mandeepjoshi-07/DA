"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Download, FileText, Loader2, CheckCircle, AlertCircle, Clock } from "lucide-react"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { usePreferences } from "@/lib/contexts/preferences-context"
import api from "@/lib/axios"
import { toast } from "sonner"
import { exportReportToPDF } from "@/lib/utils/report-pdf-export"
import { DatePicker } from "@/components/ui/date-picker"

const strToDate = (s: string | null | undefined) => s ? new Date(s + "T12:00:00") : undefined
const dateToStr = (d: Date | undefined) => d ? d.toISOString().split("T")[0] : ""

interface InlineReportDetailProps {
  reportName: string
  reportType: string
  isOpen: boolean
  onOpenChange: (open: boolean) => void
}

const reportTypeMap: Record<string, string> = {
  "Monthly Revenue Report": "monthly-revenue",
  "Expense Analysis": "expense-analysis",
  "Profit & Loss Statement": "profit-loss",
  "Invoice Aging Report": "invoice-aging",
  "Project Status Overview": "project-status",
  "Project Timeline Analysis": "project-timeline",
  "Resource Utilization": "resource-utilization",
  "Associate Performance": "worker-performance",
  "Inventory Usage Report": "inventory-usage",
}

export function InlineReportDetail({ reportName, reportType, isOpen, onOpenChange }: InlineReportDetailProps) {
  const { formatCurrency, formatDate } = useFormatting()
  const { getDatePlaceholder } = usePreferences()
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState<any>(null)
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [exportingExcel, setExportingExcel] = useState(false)
  const [exportingPDF, setExportingPDF] = useState(false)

  useEffect(() => {
    if (isOpen && reportType && !data) {
      fetchReportData()
    }
  }, [isOpen, reportType])

  useEffect(() => {
    if (isOpen && (startDate || endDate)) {
      fetchReportData()
    }
  }, [startDate, endDate])

  const fetchReportData = async () => {
    setLoading(true)
    setError(null)
    try {
      const apiEndpoint = reportTypeMap[reportType] || reportType.toLowerCase().replace(/\s+/g, "-")
      const params = new URLSearchParams()
      if (startDate) params.append("startDate", startDate)
      if (endDate) params.append("endDate", endDate)

      const response = await api.get(`/api/reports/${apiEndpoint}?${params.toString()}`)
      if (response.data.success) {
        setData(response.data.data)
      } else {
        setError(response.data.error || "Failed to load report data")
      }
    } catch (err: any) {
      console.error("Error fetching report data:", err)
      setError(err.response?.data?.error || "Failed to load report data")
    } finally {
      setLoading(false)
    }
  }

  const handleExportExcel = async () => {
    if (!data) {
      toast.error("No data available to export")
      return
    }

    setExportingExcel(true)
    toast.loading("Preparing Excel export...", { id: "export-excel" })

    try {
      // Dynamically import ExcelJS
      const ExcelJS = await import("exceljs")
      const workbook = new ExcelJS.Workbook()
      const sheetName = reportName.length > 31 ? reportName.substring(0, 31) : reportName
      const worksheet = workbook.addWorksheet(sheetName)

      // Add report title
      worksheet.addRow([reportName])
      worksheet.getRow(1).font = { bold: true, size: 16 }
      worksheet.mergeCells(1, 1, 1, 5)

      if (startDate || endDate) {
        worksheet.addRow([
          `Date Range: ${startDate ? formatDate(new Date(startDate)) : "All"} - ${endDate ? formatDate(new Date(endDate)) : "All"}`,
        ])
        worksheet.mergeCells(2, 1, 2, 5)
      }

      worksheet.addRow([])

      // Add summary section
      if (data.summary) {
        worksheet.addRow(["Summary"])
        worksheet.getRow(worksheet.rowCount).font = { bold: true, size: 14 }
        worksheet.mergeCells(worksheet.rowCount, 1, worksheet.rowCount, 5)

        if (typeof data.summary === "object") {
          Object.entries(data.summary).forEach(([key, value]) => {
            const label = key.replace(/([A-Z])/g, " $1").replace(/^./, (str) => str.toUpperCase())
            const displayValue =
              typeof value === "number" && value > 1000
                ? formatCurrency(value as number)
                : typeof value === "number" && value <= 1 && value > 0
                  ? `${((value as number) * 100).toFixed(1)}%`
                  : String(value)
            worksheet.addRow([label, displayValue])
          })
        }
        worksheet.addRow([])
      }

      // Add detailed data based on report type
      if (data.projects && Array.isArray(data.projects)) {
        worksheet.addRow(["Project Details"])
        worksheet.getRow(worksheet.rowCount).font = { bold: true }

        if (data.projects.length > 0) {
          const headers = Object.keys(data.projects[0]).filter((h) => h !== "stages" && h !== "projectId")
          worksheet.addRow(headers.map((h) => h.replace(/([A-Z])/g, " $1").replace(/^./, (str) => str.toUpperCase())))
          worksheet.getRow(worksheet.rowCount).font = { bold: true }

          data.projects.forEach((project: any) => {
            const row = headers.map((header) => {
              const value = project[header]
              if (value instanceof Date || (typeof value === "string" && value.includes("T"))) {
                return formatDate(new Date(value))
              }
              if (typeof value === "boolean") {
                return value ? "Yes" : "No"
              }
              return value ?? ""
            })
            worksheet.addRow(row)
          })
        }
      } else if (data.byProject && Array.isArray(data.byProject)) {
        worksheet.addRow(["Revenue by Project"])
        worksheet.getRow(worksheet.rowCount).font = { bold: true }
        worksheet.addRow(["Project", "Revenue", "Invoice Count"])
        worksheet.getRow(worksheet.rowCount).font = { bold: true }

        data.byProject.forEach((item: any) => {
          worksheet.addRow([item.projectName || "", formatCurrency(item.revenue || 0), item.invoiceCount || 0])
        })
      } else if (data.bySupplier && Array.isArray(data.bySupplier)) {
        worksheet.addRow(["Expenses by Supplier"])
        worksheet.getRow(worksheet.rowCount).font = { bold: true }
        worksheet.addRow(["Supplier", "Total", "Order Count"])
        worksheet.getRow(worksheet.rowCount).font = { bold: true }

        data.bySupplier.forEach((item: any) => {
          worksheet.addRow([item.supplierName || "", formatCurrency(item.total || 0), item.orderCount || 0])
        })
      } else if (data.agingBuckets) {
        worksheet.addRow(["Aging Buckets"])
        worksheet.getRow(worksheet.rowCount).font = { bold: true }
        worksheet.addRow(["Period", "Amount", "Invoice Count"])
        worksheet.getRow(worksheet.rowCount).font = { bold: true }

        Object.values(data.agingBuckets).forEach((bucket: any) => {
          worksheet.addRow([bucket.label || "", formatCurrency(bucket.amount || 0), bucket.count || 0])
        })
      } else if (data.items && Array.isArray(data.items)) {
        worksheet.addRow(["Details"])
        worksheet.getRow(worksheet.rowCount).font = { bold: true }

        if (data.items.length > 0) {
          const headers = Object.keys(data.items[0])
          worksheet.addRow(headers.map((h) => h.replace(/([A-Z])/g, " $1").replace(/^./, (str) => str.toUpperCase())))
          worksheet.getRow(worksheet.rowCount).font = { bold: true }

          data.items.forEach((item: any) => {
            const row = headers.map((header) => {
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
            worksheet.addRow(row)
          })
        }
      }

      // Style the worksheet
      worksheet.columns.forEach((column: any) => {
        column.width = 20
      })

      // Generate Excel buffer
      const buffer = await workbook.xlsx.writeBuffer()

      // Create download
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      })

      const url = window.URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      const sanitizedReportName = reportName.replace(/[^a-zA-Z0-9]/g, "_")
      link.download = `${sanitizedReportName}_${new Date().toISOString().split("T")[0]}.xlsx`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)

      toast.success("Excel export completed!", { id: "export-excel" })
    } catch (error) {
      console.error("Error exporting report:", error)
      toast.error("Failed to export report. Please try again.", { id: "export-excel" })
    } finally {
      setExportingExcel(false)
    }
  }

  const handleExportPDF = async () => {
    if (!data) {
      toast.error("No data available to export")
      return
    }

    setExportingPDF(true)
    toast.loading("Preparing PDF export...", { id: "export-pdf" })

    try {
      await exportReportToPDF({
        reportName,
        reportType,
        data,
        startDate,
        endDate,
        formatCurrency,
        formatDate,
      })
      toast.success("PDF export completed!", { id: "export-pdf" })
    } catch (error) {
      console.error("Error exporting PDF:", error)
      toast.error("Failed to export PDF. Please try again.", { id: "export-pdf" })
    } finally {
      setExportingPDF(false)
    }
  }

  const renderReportContent = () => {
    if (loading) {
      return (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      )
    }

    if (error) {
      return (
        <div className="py-12 text-center">
          <p className="text-red-600">{error}</p>
          <Button onClick={fetchReportData} className="mt-4" variant="outline">
            Retry
          </Button>
        </div>
      )
    }

    if (!data) {
      return <div className="py-12 text-center text-muted-foreground">No data available</div>
    }

    // Render based on report type
    switch (reportType) {
      case "Monthly Revenue Report":
        return (
          <div className="space-y-6">
            {data.summary && (
              <div className="grid grid-cols-3 gap-4">
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Total Revenue</p>
                  <p className="text-2xl font-bold">{formatCurrency(data.summary.totalRevenue)}</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Total Invoices</p>
                  <p className="text-2xl font-bold">{data.summary.totalInvoices}</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Average Invoice</p>
                  <p className="text-2xl font-bold">{formatCurrency(data.summary.averageInvoice)}</p>
                </div>
              </div>
            )}
            {data.byProject && data.byProject.length > 0 && (
              <div>
                <h3 className="font-semibold mb-3">Revenue by Project</h3>
                <div className="border rounded-lg overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-muted">
                        <tr>
                          <th className="p-3 text-left text-sm font-medium">Project</th>
                          <th className="p-3 text-right text-sm font-medium">Revenue</th>
                          <th className="p-3 text-right text-sm font-medium">Invoices</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.byProject.map((item: any, idx: number) => (
                          <tr key={idx} className="border-t">
                            <td className="p-3">{item.projectName}</td>
                            <td className="p-3 text-right">{formatCurrency(item.revenue)}</td>
                            <td className="p-3 text-right">{item.invoiceCount}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        )

      case "Expense Analysis":
        return (
          <div className="space-y-6">
            {data.summary && (
              <div className="grid grid-cols-3 gap-4">
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Total Expenses</p>
                  <p className="text-2xl font-bold">{formatCurrency(data.summary.totalExpenses)}</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Total Orders</p>
                  <p className="text-2xl font-bold">{data.summary.totalOrders}</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Average Order</p>
                  <p className="text-2xl font-bold">{formatCurrency(data.summary.averageOrder)}</p>
                </div>
              </div>
            )}
            {data.bySupplier && data.bySupplier.length > 0 && (
              <div>
                <h3 className="font-semibold mb-3">Expenses by Supplier</h3>
                <div className="border rounded-lg overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-muted">
                        <tr>
                          <th className="p-3 text-left text-sm font-medium">Supplier</th>
                          <th className="p-3 text-right text-sm font-medium">Total</th>
                          <th className="p-3 text-right text-sm font-medium">Orders</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.bySupplier.map((item: any, idx: number) => (
                          <tr key={idx} className="border-t">
                            <td className="p-3">{item.supplierName}</td>
                            <td className="p-3 text-right">{formatCurrency(item.total)}</td>
                            <td className="p-3 text-right">{item.orderCount}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        )

      case "Profit & Loss Statement":
        return (
          <div className="space-y-6">
            {data.summary && (
              <div className="grid grid-cols-4 gap-4">
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Total Revenue</p>
                  <p className="text-2xl font-bold text-green-600">{formatCurrency(data.summary.totalRevenue)}</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Total Expenses</p>
                  <p className="text-2xl font-bold text-red-600">{formatCurrency(data.summary.totalExpenses)}</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Gross Profit</p>
                  <p className="text-2xl font-bold">{formatCurrency(data.summary.grossProfit)}</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Profit Margin</p>
                  <p className="text-2xl font-bold">{data.summary.profitMargin.toFixed(2)}%</p>
                </div>
              </div>
            )}
          </div>
        )

      case "Invoice Aging Report":
        return (
          <div className="space-y-6">
            {data.agingBuckets && (
              <div className="grid grid-cols-5 gap-4">
                {Object.values(data.agingBuckets).map((bucket: any, idx: number) => (
                  <div key={idx} className="p-4 border rounded-lg">
                    <p className="text-sm text-muted-foreground">{bucket.label}</p>
                    <p className="text-2xl font-bold">{formatCurrency(bucket.amount)}</p>
                    <p className="text-xs text-muted-foreground mt-1">{bucket.count} invoices</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )

      case "Project Status Overview":
        return (
          <div className="space-y-6">
            {data.summary && (
              <div className="grid grid-cols-4 gap-4">
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Total Projects</p>
                  <p className="text-2xl font-bold">{data.summary.totalProjects}</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Active</p>
                  <p className="text-2xl font-bold">{data.summary.activeProjects}</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Completed</p>
                  <p className="text-2xl font-bold">{data.summary.completedProjects}</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">On Hold</p>
                  <p className="text-2xl font-bold">{data.summary.onHoldProjects}</p>
                </div>
              </div>
            )}
          </div>
        )

      case "Project Timeline Analysis":
        return (
          <div className="space-y-6">
            {data.summary && (
              <div className="grid grid-cols-4 gap-4">
                <div className="p-4 border rounded-lg bg-blue-50">
                  <p className="text-sm text-muted-foreground">Total Projects</p>
                  <p className="text-2xl font-bold text-blue-600">{data.summary.totalProjects}</p>
                </div>
                <div className="p-4 border rounded-lg bg-green-50">
                  <p className="text-sm text-muted-foreground">On Schedule</p>
                  <p className="text-2xl font-bold text-green-600">{data.summary.onScheduleProjects}</p>
                </div>
                <div className="p-4 border rounded-lg bg-red-50">
                  <p className="text-sm text-muted-foreground">Delayed</p>
                  <p className="text-2xl font-bold text-red-600">{data.summary.delayedProjects}</p>
                </div>
                <div className="p-4 border rounded-lg bg-orange-50">
                  <p className="text-sm text-muted-foreground">Avg. Delay (Days)</p>
                  <p className="text-2xl font-bold text-orange-600">{data.summary.averageDelay}</p>
                </div>
              </div>
            )}
            {data.projects && data.projects.length > 0 && (
              <div className="space-y-4">
                <h3 className="font-semibold text-lg">Project Details</h3>
                <div className="space-y-4 max-h-[600px] overflow-y-auto">
                  {data.projects.map((project: any, idx: number) => (
                    <div key={idx} className="border rounded-lg p-4 space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h4 className="font-semibold text-base">{project.projectName}</h4>
                          <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                            <span>
                              Status: <span className="font-medium capitalize">{project.status}</span>
                            </span>
                            <span>
                              Progress: <span className="font-medium">{project.averageProgress}%</span>
                            </span>
                          </div>
                        </div>
                        <div
                          className={`px-3 py-1 rounded-full text-xs font-medium ${
                            project.onSchedule ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                          }`}
                        >
                          {project.onSchedule ? "On Schedule" : "Delayed"}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                        <div>
                          <p className="text-muted-foreground">Start Date</p>
                          <p className="font-medium">{project.startDate ? formatDate(new Date(project.startDate)) : "N/A"}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">End Date</p>
                          <p className="font-medium">{project.endDate ? formatDate(new Date(project.endDate)) : "N/A"}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Stages</p>
                          <p className="font-medium">
                            {project.completedStages}/{project.totalStages} completed
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Delay</p>
                          <p className={`font-medium ${project.projectDelay > 0 ? "text-red-600" : "text-green-600"}`}>
                            {project.projectDelay > 0 ? `${project.projectDelay} days` : "None"}
                          </p>
                        </div>
                      </div>
                      {project.stages && project.stages.length > 0 && (
                        <div className="mt-3 pt-3 border-t">
                          <p className="text-sm font-medium mb-2 text-muted-foreground">Stages ({project.delayedStages} delayed)</p>
                          <div className="space-y-1">
                            {project.stages.map((stage: any, stageIdx: number) => (
                              <div key={stageIdx} className="flex items-center justify-between text-xs">
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`w-2 h-2 rounded-full ${
                                      stage.status === "completed"
                                        ? "bg-green-500"
                                        : stage.isDelayed
                                          ? "bg-red-500"
                                          : "bg-gray-300"
                                    }`}
                                  />
                                  <span>{stage.name}</span>
                                </div>
                                <span className="text-muted-foreground">{stage.progress}%</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )

      case "Resource Utilization":
      case "Associate Performance":
      case "Inventory Usage Report":
        return (
          <div className="space-y-6">
            {data.summary && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {Object.entries(data.summary).map(([key, value]: [string, any]) => (
                  <div key={key} className="p-4 border rounded-lg">
                    <p className="text-sm text-muted-foreground capitalize">{key.replace(/([A-Z])/g, " $1").trim()}</p>
                    <p className="text-2xl font-bold">
                      {typeof value === "number" && value > 1000
                        ? formatCurrency(value)
                        : typeof value === "number" && value <= 1 && value > 0
                          ? `${(value * 100).toFixed(1)}%`
                          : value}
                    </p>
                  </div>
                ))}
              </div>
            )}
            {data.items && data.items.length > 0 && (
              <div>
                <h3 className="font-semibold mb-3">Details</h3>
                <div className="border rounded-lg overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-muted">
                        <tr>
                          {Object.keys(data.items[0]).map((key) => (
                            <th key={key} className="p-3 text-left text-sm font-medium capitalize">
                              {key.replace(/([A-Z])/g, " $1").trim()}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {data.items.map((item: any, idx: number) => (
                          <tr key={idx} className="border-t">
                            {Object.values(item).map((value: any, valIdx: number) => (
                              <td key={valIdx} className="p-3">
                                {typeof value === "number" && value > 1000
                                  ? formatCurrency(value)
                                  : typeof value === "number" && value <= 1 && value > 0
                                    ? `${(value * 100).toFixed(1)}%`
                                    : value?.toString() || "N/A"}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        )

      default:
        return (
          <div className="space-y-4">
            <pre className="p-4 bg-muted rounded-lg overflow-auto text-xs">{JSON.stringify(data, null, 2)}</pre>
          </div>
        )
    }
  }

  if (!isOpen) return null

  return (
    <div className="space-y-4 pt-4">
      <div className="border rounded-lg p-6 bg-card">
        {/* Date Range Filter and Export Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 items-end mb-6">
          <div className="flex-1 grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor={`startDate-${reportName}`}>Start Date</Label>
              <DatePicker
                value={strToDate(startDate)}
                onChange={(d) => setStartDate(dateToStr(d))}
              />
            </div>
            <div>
              <Label htmlFor={`endDate-${reportName}`}>End Date</Label>
              <DatePicker
                value={strToDate(endDate)}
                onChange={(d) => setEndDate(dateToStr(d))}
                disabled={startDate ? (date) => {
                  const start = new Date(startDate + "T00:00:00")
                  return date < start
                } : undefined}
              />
            </div>
          </div>
          <div className="flex gap-2">
            <Button onClick={handleExportPDF} variant="outline" disabled={exportingPDF || !data || loading}>
              {exportingPDF ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Exporting...
                </>
              ) : (
                <>
                  <FileText className="mr-2 h-4 w-4" />
                  Export PDF
                </>
              )}
            </Button>
            <Button onClick={handleExportExcel} variant="outline" disabled={exportingExcel || !data || loading}>
              {exportingExcel ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Exporting...
                </>
              ) : (
                <>
                  <Download className="mr-2 h-4 w-4" />
                  Export Excel
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Report Content */}
        {renderReportContent()}
      </div>
    </div>
  )
}

