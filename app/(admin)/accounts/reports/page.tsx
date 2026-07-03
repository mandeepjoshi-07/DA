"use client"

import { useState, useEffect } from "react"
import { Search, Download, FileBarChart, Calendar, BookOpen, TrendingUp, TrendingDown, CreditCard, Users, Clock, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { DatePicker } from "@/components/ui/date-picker"

const strToDate = (s: string) => s ? new Date(s + "T12:00:00") : undefined
const dateToStr = (d: Date | undefined) => d ? d.toISOString().split("T")[0] : ""
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { toast } from "sonner"
import { accountService } from "@/lib/services/account.service"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { useSubscription } from "@/hooks/use-subscription"
import { PlanWarningDialog } from "@/components/plan-warning-dialog"
import { isSubscriptionActive } from "@/lib/utils/subscription-utils"

interface Report {
  id: string
  name: string
  description: string
  category: string
  icon: any
}

export default function ReportsPage() {
  const { formatCurrency, formatDate } = useFormatting()
  const { getDatePlaceholder } = usePreferences()
  const { subscription } = useSubscription()
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedReport, setSelectedReport] = useState<Report | null>(null)
  const [reportDialogOpen, setReportDialogOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [reportData, setReportData] = useState<any>(null)
  const [fromDate, setFromDate] = useState("")
  const [toDate, setToDate] = useState("")
  const [asOnDate, setAsOnDate] = useState("")
  const [bankAccountId, setBankAccountId] = useState("")
  const [reportType, setReportType] = useState<"debtors" | "creditors" | "all">("all")
  const [bankAccounts, setBankAccounts] = useState<any[]>([])
  const [dateError, setDateError] = useState<string>("")

  const reports: Report[] = [
    {
      id: "day-book",
      name: "Day Book",
      description: "All transactions day-wise",
      category: "Voucher Reports",
      icon: BookOpen,
    },
    {
      id: "cash-book",
      name: "Cash Book",
      description: "Cash receipts and payments",
      category: "Banking Reports",
      icon: CreditCard,
    },
    {
      id: "bank-book",
      name: "Bank Book",
      description: "Bank account transactions",
      category: "Banking Reports",
      icon: CreditCard,
    },
    {
      id: "outstanding",
      name: "Outstanding Report",
      description: "Debtors and creditors outstanding",
      category: "Account Reports",
      icon: Users,
    },
    {
      id: "ageing",
      name: "Ageing Analysis",
      description: "Age-wise outstanding analysis",
      category: "Account Reports",
      icon: Clock,
    },
  ]

  const categories = Array.from(new Set(reports.map((r) => r.category)))

  useEffect(() => {
    loadBankAccounts()
  }, [])

  const loadBankAccounts = async () => {
    try {
      const res = await accountService.getBankAccounts({ isActive: true })
      if (res.success && res.data) {
        setBankAccounts(res.data)
      }
    } catch (error) {
      console.error("Error loading bank accounts:", error)
    }
  }

  const filteredReports = reports.filter((report) => {
    const matchesSearch = report.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      report.description.toLowerCase().includes(searchQuery.toLowerCase())
    return matchesSearch
  })

  const validateDates = () => {
    if (fromDate && toDate) {
      const from = new Date(fromDate)
      const to = new Date(toDate)
      if (to < from) {
        setDateError("To date cannot be earlier than from date")
        return false
      }
    }
    setDateError("")
    return true
  }

  const handleGenerateReport = async () => {
    if (!isSubscriptionActive(subscription)) { setIsPlanWarningOpen(true); return }
    if (!selectedReport) return

    // Validate dates for reports that require date range
    if ((selectedReport.id === "day-book" || selectedReport.id === "cash-book" || selectedReport.id === "bank-book") && fromDate && toDate) {
      if (!validateDates()) {
        return
      }
    }

    setLoading(true)
    try {
      let res: any

      switch (selectedReport.id) {
        case "day-book":
          res = await accountService.getDayBook({
            fromDate: fromDate || undefined,
            toDate: toDate || undefined,
          })
          break
        case "cash-book":
          res = await accountService.getCashBook({
            fromDate: fromDate || undefined,
            toDate: toDate || undefined,
          })
          break
        case "bank-book":
          if (!bankAccountId) {
            toast.error("Please select a bank account")
            setLoading(false)
            return
          }
          res = await accountService.getBankBook(bankAccountId, {
            fromDate: fromDate || undefined,
            toDate: toDate || undefined,
          })
          break
        case "outstanding":
          res = await accountService.getOutstandingReport({
            type: reportType,
          })
          break
        case "ageing":
          res = await accountService.getAgeingReport({
            type: reportType === "all" ? "debtors" : reportType,
            asOnDate: asOnDate || undefined,
          })
          break
        default:
          toast.error("Invalid report type")
          setLoading(false)
          return
      }

      if (res.success) {
        setReportData(res.data)
        toast.success("Report generated successfully")
      } else {
        toast.error(res.message || "Failed to generate report")
      }
    } catch (error: any) {
      console.error("Error generating report:", error)
      toast.error("Failed to generate report")
    } finally {
      setLoading(false)
    }
  }

  const handleExportReport = () => {
    if (!isSubscriptionActive(subscription)) { setIsPlanWarningOpen(true); return }
    if (!reportData) {
      toast.error("No report data to export")
      return
    }

    setExporting(true)
    try {
      // Simple CSV export
      let csv = ""
      if (selectedReport?.id === "day-book" && reportData.dayBook) {
        csv = "Date,Voucher Number,Type,Debit,Credit\n"
        Object.keys(reportData.dayBook).forEach((date) => {
          reportData.dayBook[date].forEach((voucher: any) => {
            voucher.entries.forEach((entry: any) => {
              csv += `${date},${voucher.voucherNumber},${voucher.voucherType},${entry.entryType === "debit" ? entry.amount : ""},${entry.entryType === "credit" ? entry.amount : ""}\n`
            })
          })
        })
      }

      const blob = new Blob([csv], { type: "text/csv" })
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `${selectedReport?.name || "report"}-${formatDate(new Date()).replace(/\//g, "-")}.csv`
      a.click()
      window.URL.revokeObjectURL(url)
      toast.success("Report exported successfully")
    } catch (error) {
      console.error("Error exporting report:", error)
      toast.error("Failed to export report")
    } finally {
      setExporting(false)
    }
  }

  const openReportDialog = (report: Report) => {
    setSelectedReport(report)
    setReportData(null)
    setFromDate("")
    setToDate("")
    setAsOnDate("")
    setBankAccountId("")
    setReportType("all")
    setReportDialogOpen(true)
  }


  return (
    <div className="flex flex-col h-full w-full relative">
      {/* Header */}
      <div className="px-4 py-3  flex-shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg md:text-xl font-semibold">Reports</h1>
              <PageInfoTooltip pageKey="reports" />
            </div>
            <p className="text-xs md:text-sm text-gray-600">Generate and view various accounting reports.</p>
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="px-4 py-3 mx-3 bg-white flex-shrink-0">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search reports..."
            className="pl-10"
          />
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto px-4 py-4 min-h-0">
        {categories.map((category) => {
          const categoryReports = filteredReports.filter((r) => r.category === category)
          if (categoryReports.length === 0) return null

          return (
            <div key={category} className="mb-6">
              <h2 className="text-lg font-semibold mb-3">{category}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {categoryReports.map((report) => {
                  const Icon = report.icon
                  return (
                    <Card
                      key={report.id}
                      className="cursor-pointer hover:shadow-md transition-shadow"
                      onClick={() => openReportDialog(report)}
                    >
                      <CardHeader>
                        <div className="flex items-center justify-between">
                          <Icon className="h-5 w-5 text-blue-500" />
                        </div>
                        <CardTitle className="text-base">{report.name}</CardTitle>
                        <CardDescription className="text-sm">{report.description}</CardDescription>
                      </CardHeader>
                    </Card>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      {/* Report Dialog */}
      <Dialog open={reportDialogOpen} onOpenChange={setReportDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedReport?.name}</DialogTitle>
            <DialogDescription>{selectedReport?.description}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {selectedReport?.id === "bank-book" && (
              <div>
                <Label>Bank Account <span className="text-red-500">*</span></Label>
                <Select value={bankAccountId} onValueChange={setBankAccountId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select bank account" />
                  </SelectTrigger>
                  <SelectContent>
                    {bankAccounts.map((account) => (
                      <SelectItem key={account.id} value={account.id}>
                        {account.accountName} - {account.accountNumber}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {(selectedReport?.id === "day-book" || selectedReport?.id === "cash-book" || selectedReport?.id === "bank-book") && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>From Date</Label>
                  <DatePicker
                    value={strToDate(fromDate)}
                    onChange={(d) => {
                      setFromDate(dateToStr(d))
                      if (toDate) {
                        validateDates()
                      }
                    }}
                  />
                  {dateError && fromDate && toDate && (
                    <p className="text-xs text-red-500 mt-1">{dateError}</p>
                  )}
                </div>
                <div>
                  <Label>To Date</Label>
                  <DatePicker
                    value={strToDate(toDate)}
                    onChange={(d) => {
                      setToDate(dateToStr(d))
                      if (fromDate) {
                        validateDates()
                      }
                    }}
                  />
                  {dateError && fromDate && toDate && (
                    <p className="text-xs text-red-500 mt-1">{dateError}</p>
                  )}
                </div>
              </div>
            )}

            {selectedReport?.id === "outstanding" && (
              <div>
                <Label>Type</Label>
                <Select value={reportType} onValueChange={(value: any) => setReportType(value)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All</SelectItem>
                    <SelectItem value="debtors">Debtors</SelectItem>
                    <SelectItem value="creditors">Creditors</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {selectedReport?.id === "ageing" && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Type</Label>
                  <Select value={reportType === "all" ? "debtors" : reportType} onValueChange={(value: any) => setReportType(value)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="debtors">Debtors</SelectItem>
                      <SelectItem value="creditors">Creditors</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>As On Date</Label>
                  <DatePicker
                    value={strToDate(asOnDate)}
                    onChange={(d) => setAsOnDate(dateToStr(d))}
                  />
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <Button onClick={handleGenerateReport} disabled={loading || (dateError !== "")}>
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Generating...
                  </>
                ) : (
                  "Generate Report"
                )}
              </Button>
              {reportData && (
                <Button variant="outline" onClick={handleExportReport} disabled={exporting}>
                  {exporting ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Exporting...
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4 mr-2" />
                      Export
                    </>
                  )}
                </Button>
              )}
            </div>

            {reportData && (
              <div className="mt-4 border rounded-lg p-4">
                {selectedReport?.id === "day-book" && reportData.dayBook && (
                  <div>
                    <h3 className="font-semibold mb-2">Day Book</h3>
                    <div className="text-sm text-gray-600 mb-4">
                      Total Vouchers: {reportData.summary?.totalVouchers || 0} | 
                      Total Debit: {formatCurrency(reportData.summary?.totalDebit || 0)} | 
                      Total Credit: {formatCurrency(reportData.summary?.totalCredit || 0)}
                    </div>
                    <div className="space-y-4 max-h-96 overflow-y-auto">
                      {Object.keys(reportData.dayBook).map((date) => (
                        <div key={date} className="border-b pb-2">
                          <div className="font-semibold mb-2">{formatDate(date)}</div>
                          {reportData.dayBook[date].map((voucher: any) => (
                            <div key={voucher.id} className="ml-4 text-sm">
                              {voucher.voucherNumber} - {voucher.voucherType} - {voucher.narration || "No narration"}
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {selectedReport?.id === "cash-book" && reportData.cashBook && (
                  <div>
                    <h3 className="font-semibold mb-2">Cash Book</h3>
                    <div className="text-sm text-gray-600 mb-4">
                      Opening Balance: {formatCurrency(reportData.summary?.openingBalance || 0)} | 
                      Total Receipts: {formatCurrency(reportData.summary?.totalReceipts || 0)} | 
                      Total Payments: {formatCurrency(reportData.summary?.totalPayments || 0)} | 
                      Closing Balance: {formatCurrency(reportData.summary?.closingBalance || 0)}
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b">
                            <th className="text-left p-2">Date</th>
                            <th className="text-left p-2">Voucher</th>
                            <th className="text-right p-2">Receipt</th>
                            <th className="text-right p-2">Payment</th>
                            <th className="text-right p-2">Balance</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reportData.cashBook.map((entry: any, idx: number) => (
                            <tr key={idx} className="border-b">
                              <td className="p-2">{formatDate(entry.date)}</td>
                              <td className="p-2">{entry.voucherNumber}</td>
                              <td className="p-2 text-right">{entry.receipt > 0 ? formatCurrency(entry.receipt) : ""}</td>
                              <td className="p-2 text-right">{entry.payment > 0 ? formatCurrency(entry.payment) : ""}</td>
                              <td className="p-2 text-right">{formatCurrency(entry.balance)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {selectedReport?.id === "outstanding" && (
                  <div>
                    <h3 className="font-semibold mb-2">Outstanding Report</h3>
                    <div className="text-sm text-gray-600 mb-4">
                      Total Debtors: {formatCurrency(reportData.summary?.totalDebtors || 0)} | 
                      Total Creditors: {formatCurrency(reportData.summary?.totalCreditors || 0)} | 
                      Net Outstanding: {formatCurrency(reportData.summary?.netOutstanding || 0)}
                    </div>
                    {(reportData.debtors?.length > 0 || reportData.creditors?.length > 0) && (
                      <div className="space-y-4">
                        {reportData.debtors?.length > 0 && (
                          <div>
                            <h4 className="font-semibold mb-2">Debtors</h4>
                            <div className="space-y-2">
                              {reportData.debtors.map((item: any, idx: number) => (
                                <div key={idx} className="flex justify-between border-b pb-2">
                                  <span>{item.accountHead.name}</span>
                                  <span>{formatCurrency(item.balance)}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                        {reportData.creditors?.length > 0 && (
                          <div>
                            <h4 className="font-semibold mb-2">Creditors</h4>
                            <div className="space-y-2">
                              {reportData.creditors.map((item: any, idx: number) => (
                                <div key={idx} className="flex justify-between border-b pb-2">
                                  <span>{item.accountHead.name}</span>
                                  <span>{formatCurrency(item.balance)}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <PlanWarningDialog open={isPlanWarningOpen} onOpenChange={setIsPlanWarningOpen} action="generate reports" />
    </div>
  )
}
