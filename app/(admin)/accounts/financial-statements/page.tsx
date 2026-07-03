"use client"

import { useState, useEffect } from "react"
import { Download, BarChart3, TrendingUp, FileText, Loader2, Calendar, AlertCircle, CheckCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DatePicker } from "@/components/ui/date-picker"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"
import { accountService } from "@/lib/services/account.service"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { useSubscription } from "@/hooks/use-subscription"
import { ScrollableTable } from "@/components/ui/scrollable-table"
import { PlanWarningDialog } from "@/components/plan-warning-dialog"
import { isSubscriptionActive } from "@/lib/utils/subscription-utils"

const strToDate = (s: string) => s ? new Date(s + "T12:00:00") : undefined
const dateToStr = (d: Date | undefined) => d ? d.toISOString().split("T")[0] : ""

export default function FinancialStatementsPage() {
  const { subscription } = useSubscription()
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false)
  const [activeTab, setActiveTab] = useState("trial-balance")
  const [loading, setLoading] = useState(false)
  const { formatCurrency, formatDate } = useFormatting()
  const { getDatePlaceholder } = usePreferences()
  const currentYear = new Date().getFullYear()
  const [fromDate, setFromDate] = useState(new Date(currentYear, 0, 1).toISOString().split('T')[0])
  const [toDate, setToDate] = useState(new Date().toISOString().split('T')[0])
  const [asOnDate, setAsOnDate] = useState(new Date().toISOString().split('T')[0])

  // Data states
  const [trialBalanceData, setTrialBalanceData] = useState<any>(null)
  const [profitLossData, setProfitLossData] = useState<any>(null)
  const [balanceSheetData, setBalanceSheetData] = useState<any>(null)

  const loadTrialBalance = async () => {
    try {
      setLoading(true)
      const res = await accountService.getTrialBalance({
        fromDate,
        toDate,
      })

      if (res.success && res.data) {
        setTrialBalanceData(res.data)
      } else {
        toast.error(res.message || "Failed to load trial balance")
      }
    } catch (error) {
      console.error("Error loading trial balance:", error)
      toast.error("Failed to load trial balance")
    } finally {
      setLoading(false)
    }
  }

  const loadProfitLoss = async () => {
    try {
      setLoading(true)
      const res = await accountService.getProfitLoss({
        fromDate,
        toDate,
      })

      if (res.success && res.data) {
        setProfitLossData(res.data)
      } else {
        toast.error(res.message || "Failed to load profit & loss statement")
      }
    } catch (error) {
      console.error("Error loading profit & loss:", error)
      toast.error("Failed to load profit & loss statement")
    } finally {
      setLoading(false)
    }
  }

  const loadBalanceSheet = async () => {
    try {
      setLoading(true)
      const res = await accountService.getBalanceSheet({
        asOnDate,
      })

      if (res.success && res.data) {
        setBalanceSheetData(res.data)
      } else {
        toast.error(res.message || "Failed to load balance sheet")
      }
    } catch (error) {
      console.error("Error loading balance sheet:", error)
      toast.error("Failed to load balance sheet")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (activeTab === "trial-balance") {
      loadTrialBalance()
    } else if (activeTab === "profit-loss") {
      loadProfitLoss()
    } else if (activeTab === "balance-sheet") {
      loadBalanceSheet()
    }
  }, [activeTab])

  const handleGenerate = () => {
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true)
      return
    }
    if (activeTab === "trial-balance") {
      loadTrialBalance()
    } else if (activeTab === "profit-loss") {
      loadProfitLoss()
    } else if (activeTab === "balance-sheet") {
      loadBalanceSheet()
    }
  }

  const handleExport = () => {
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true)
      return
    }
    try {
      let csv = ""
      let filename = ""

      if (activeTab === "trial-balance" && trialBalanceData) {
        filename = `trial-balance-${fromDate}-to-${toDate}.csv`
        csv = "Account Head,Group,Opening Debit,Opening Credit,Debit,Credit,Closing Debit,Closing Credit\n"
        trialBalanceData.entries.forEach((entry: any) => {
          csv += `"${entry.accountHeadName}","${entry.accountGroupName}",${entry.openingBalance >= 0 ? entry.openingBalance : ""},${entry.openingBalance < 0 ? Math.abs(entry.openingBalance) : ""},${entry.debit},${entry.credit},${entry.closingBalance >= 0 ? entry.closingBalance : ""},${entry.closingBalance < 0 ? Math.abs(entry.closingBalance) : ""}\n`
        })
        csv += `"Total","",${trialBalanceData.totals.openingDebit},${trialBalanceData.totals.openingCredit},${trialBalanceData.totals.debit},${trialBalanceData.totals.credit},${trialBalanceData.totals.closingDebit},${trialBalanceData.totals.closingCredit}\n`
      } else if (activeTab === "profit-loss" && profitLossData) {
        filename = `profit-loss-${fromDate}-to-${toDate}.csv`
        csv = "Category,Group,Account Head,Amount\n"
        profitLossData.income.groups.forEach((group: any) => {
          group.heads.forEach((head: any) => {
            csv += `"Income","${group.groupName}","${head.accountHeadName}",${head.amount}\n`
          })
        })
        csv += `"Income","Total","Total Income",${profitLossData.income.total}\n`
        profitLossData.expenses.groups.forEach((group: any) => {
          group.heads.forEach((head: any) => {
            csv += `"Expenses","${group.groupName}","${head.accountHeadName}",${head.amount}\n`
          })
        })
        csv += `"Expenses","Total","Total Expenses",${profitLossData.expenses.total}\n`
        csv += `"Net","","${profitLossData.netProfit >= 0 ? "Net Profit" : "Net Loss"}",${Math.abs(profitLossData.netProfit)}\n`
      } else if (activeTab === "balance-sheet" && balanceSheetData) {
        filename = `balance-sheet-as-on-${asOnDate}.csv`
        csv = "Category,Group,Account Head,Amount\n"
        balanceSheetData.assets.groups.forEach((group: any) => {
          group.heads.forEach((head: any) => {
            csv += `"Assets","${group.groupName}","${head.accountHeadName}",${head.amount}\n`
          })
        })
        csv += `"Assets","Total","Total Assets",${balanceSheetData.assets.total}\n`
        balanceSheetData.liabilities.groups.forEach((group: any) => {
          group.heads.forEach((head: any) => {
            csv += `"Liabilities","${group.groupName}","${head.accountHeadName}",${head.amount}\n`
          })
        })
        balanceSheetData.capital.groups.forEach((group: any) => {
          group.heads.forEach((head: any) => {
            csv += `"Capital","${group.groupName}","${head.accountHeadName}",${head.amount}\n`
          })
        })
        csv += `"Profit/Loss","","Profit/Loss",${Math.abs(balanceSheetData.profitLoss)}\n`
        csv += `"Liabilities & Capital","Total","Total Liabilities & Capital",${balanceSheetData.totalLiabilitiesAndCapital}\n`
      } else {
        toast.error("No data available to export. Please generate the report first.")
        return
      }

      const bom = "﻿"
      const blob = new Blob([bom + csv], { type: "text/csv;charset=utf-8;" })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)
      toast.success("Report exported successfully")
    } catch (error) {
      console.error("Error exporting report:", error)
      toast.error("Failed to export report")
    }
  }

  if (loading && !trialBalanceData && !profitLossData && !balanceSheetData) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full w-full">
      {/* Header */}
      <div className="px-4 py-3  flex-shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg md:text-xl font-semibold">Financial Statements</h1>
              <PageInfoTooltip pageKey="financials" />
            </div>
            <p className="text-xs md:text-sm text-muted-foreground">Generate and view financial reports.</p>
          </div>
          <Button
            variant="outline"
            className="flex items-center gap-2"
            onClick={handleExport}
            disabled={!trialBalanceData && !profitLossData && !balanceSheetData}
          >
            <Download className="h-4 w-4" />
            Export
          </Button>
        </div>
      </div>

      {/* Date Range Selector */}
      <div className="px-4 py-3 mx-3 bg-card border border-border rounded-md flex-shrink-0">
        <div className="flex items-center gap-4">
          {activeTab === "balance-sheet" ? (
            <div className="flex items-center gap-2">
              <Label htmlFor="asOnDate">As On Date:</Label>
              <DatePicker
                value={strToDate(asOnDate)}
                onChange={(d) => setAsOnDate(dateToStr(d))}
                className="w-[200px]"
              />
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <Label htmlFor="fromDate">From:</Label>
                <DatePicker
                  value={strToDate(fromDate)}
                  onChange={(d) => setFromDate(dateToStr(d))}
                  className="w-[200px]"
                />
              </div>
              <div className="flex items-center gap-2">
                <Label htmlFor="toDate">To:</Label>
                <DatePicker
                  value={strToDate(toDate)}
                  onChange={(d) => setToDate(dateToStr(d))}
                  className="w-[200px]"
                />
              </div>
            </>
          )}
          <Button onClick={handleGenerate} disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Calendar className="h-4 w-4 mr-2" />
                Generate
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="trial-balance">Trial Balance</TabsTrigger>
            <TabsTrigger value="profit-loss">Profit & Loss</TabsTrigger>
            <TabsTrigger value="balance-sheet">Balance Sheet</TabsTrigger>
          </TabsList>

          {/* Trial Balance Tab */}
          <TabsContent value="trial-balance" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Trial Balance</CardTitle>
                <p className="text-sm text-muted-foreground">
                  {trialBalanceData && (
                    <>
                      {formatDate(trialBalanceData.fromDate)} to{" "}
                      {formatDate(trialBalanceData.toDate)}
                    </>
                  )}
                </p>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  </div>
                ) : trialBalanceData ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2">
                      {trialBalanceData.isBalanced ? (
                        <Badge className="bg-green-500/15 text-green-700 dark:text-green-400 border border-green-500/30">
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Balanced
                        </Badge>
                      ) : (
                        <Badge className="bg-red-500/15 text-red-700 dark:text-red-400 border border-red-500/30">
                          <AlertCircle className="h-3 w-3 mr-1" />
                          Not Balanced
                        </Badge>
                      )}
                    </div>

                    <ScrollableTable>
                    <Table className="min-w-[900px]">
                      <TableHeader>
                        <TableRow>
                          <TableHead>Account Head</TableHead>
                          <TableHead>Group</TableHead>
                          <TableHead className="text-right">Opening Debit</TableHead>
                          <TableHead className="text-right">Opening Credit</TableHead>
                          <TableHead className="text-right">Debit</TableHead>
                          <TableHead className="text-right">Credit</TableHead>
                          <TableHead className="text-right">Closing Debit</TableHead>
                          <TableHead className="text-right">Closing Credit</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {trialBalanceData.entries.map((entry: any, index: number) => (
                          <TableRow key={entry.accountHeadId || index}>
                            <TableCell>
                              <div>
                                <div className="font-medium">{entry.accountHeadName}</div>
                                {entry.accountHeadCode && (
                                  <div className="text-xs text-muted-foreground">{entry.accountHeadCode}</div>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline">{entry.accountGroupName}</Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              {entry.openingBalance >= 0 ? formatCurrency(entry.openingBalance) : "-"}
                            </TableCell>
                            <TableCell className="text-right">
                              {entry.openingBalance < 0 ? formatCurrency(Math.abs(entry.openingBalance)) : "-"}
                            </TableCell>
                            <TableCell className="text-right">{formatCurrency(entry.debit)}</TableCell>
                            <TableCell className="text-right">{formatCurrency(entry.credit)}</TableCell>
                            <TableCell className="text-right">
                              {entry.closingBalance >= 0 ? formatCurrency(entry.closingBalance) : "-"}
                            </TableCell>
                            <TableCell className="text-right">
                              {entry.closingBalance < 0 ? formatCurrency(Math.abs(entry.closingBalance)) : "-"}
                            </TableCell>
                          </TableRow>
                        ))}
                        <TableRow className="font-bold bg-muted">
                          <TableCell colSpan={2}>Total</TableCell>
                          <TableCell className="text-right">
                            {formatCurrency(trialBalanceData.totals.openingDebit)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatCurrency(trialBalanceData.totals.openingCredit)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatCurrency(trialBalanceData.totals.debit)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatCurrency(trialBalanceData.totals.credit)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatCurrency(trialBalanceData.totals.closingDebit)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatCurrency(trialBalanceData.totals.closingCredit)}
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                    </ScrollableTable>
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <BarChart3 className="h-16 w-16 text-muted-foreground/30 mx-auto mb-4" />
                    <p className="text-muted-foreground">Click Generate to view trial balance</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Profit & Loss Tab */}
          <TabsContent value="profit-loss" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Profit & Loss Statement</CardTitle>
                <p className="text-sm text-muted-foreground">
                  {profitLossData && (
                    <>
                      {formatDate(profitLossData.fromDate)} to{" "}
                      {formatDate(profitLossData.toDate)}
                    </>
                  )}
                </p>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  </div>
                ) : profitLossData ? (
                  <div className="space-y-6">
                    {/* Income Section */}
                    <div>
                      <h3 className="font-semibold text-lg mb-4 text-green-600 dark:text-green-400">Income</h3>
                      {profitLossData.income.groups.map((group: any) => (
                        <div key={group.groupId} className="mb-4">
                          <div className="flex items-center justify-between p-2 bg-green-500/10 rounded">
                            <span className="font-medium text-foreground">{group.groupName}</span>
                            <span className="font-semibold text-foreground">{formatCurrency(group.total)}</span>
                          </div>
                          {group.heads.length > 0 && (
                            <div className="ml-4 mt-2 space-y-1">
                              {group.heads.map((head: any) => (
                                <div key={head.accountHeadId} className="flex items-center justify-between text-sm">
                                  <span className="text-muted-foreground">{head.accountHeadName}</span>
                                  <span className="text-foreground">{formatCurrency(head.amount)}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                      <div className="flex items-center justify-between p-3 bg-green-500/20 rounded font-semibold text-foreground">
                        <span>Total Income</span>
                        <span>{formatCurrency(profitLossData.income.total)}</span>
                      </div>
                    </div>

                    {/* Expenses Section */}
                    <div>
                      <h3 className="font-semibold text-lg mb-4 text-red-600 dark:text-red-400">Expenses</h3>
                      {profitLossData.expenses.groups.map((group: any) => (
                        <div key={group.groupId} className="mb-4">
                          <div className="flex items-center justify-between p-2 bg-red-500/10 rounded">
                            <span className="font-medium text-foreground">{group.groupName}</span>
                            <span className="font-semibold text-foreground">{formatCurrency(group.total)}</span>
                          </div>
                          {group.heads.length > 0 && (
                            <div className="ml-4 mt-2 space-y-1">
                              {group.heads.map((head: any) => (
                                <div key={head.accountHeadId} className="flex items-center justify-between text-sm">
                                  <span className="text-muted-foreground">{head.accountHeadName}</span>
                                  <span className="text-foreground">{formatCurrency(head.amount)}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                      <div className="flex items-center justify-between p-3 bg-red-500/20 rounded font-semibold text-foreground">
                        <span>Total Expenses</span>
                        <span>{formatCurrency(profitLossData.expenses.total)}</span>
                      </div>
                    </div>

                    {/* Net Profit/Loss */}
                    <div className="border-t pt-4">
                      <div className="flex items-center justify-between p-4 bg-primary/10 rounded border border-primary/20">
                        <span className="font-bold text-lg text-foreground">
                          {profitLossData.netProfit >= 0 ? "Net Profit" : "Net Loss"}
                        </span>
                        <span
                          className={`font-bold text-lg ${
                            profitLossData.netProfit >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"
                          }`}
                        >
                          {formatCurrency(Math.abs(profitLossData.netProfit))}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <TrendingUp className="h-16 w-16 text-muted-foreground/30 mx-auto mb-4" />
                    <p className="text-muted-foreground">Click Generate to view profit & loss statement</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Balance Sheet Tab */}
          <TabsContent value="balance-sheet" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Balance Sheet</CardTitle>
                <p className="text-sm text-muted-foreground">
                  {balanceSheetData && (
                    <>As on {formatDate(new Date(asOnDate))}</>
                  )}
                </p>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  </div>
                ) : balanceSheetData ? (
                  <div className="space-y-6">
                    <div className="flex items-center gap-2">
                      {balanceSheetData.isBalanced ? (
                        <Badge className="bg-green-500/15 text-green-700 dark:text-green-400 border border-green-500/30">
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Balanced
                        </Badge>
                      ) : (
                        <Badge className="bg-red-500/15 text-red-700 dark:text-red-400 border border-red-500/30">
                          <AlertCircle className="h-3 w-3 mr-1" />
                          Not Balanced
                        </Badge>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-6">
                      {/* Assets */}
                      <div>
                        <h3 className="font-semibold text-lg mb-4 text-green-600 dark:text-green-400">Assets</h3>
                        {balanceSheetData.assets.groups.map((group: any) => (
                          <div key={group.groupId} className="mb-4">
                            <div className="flex items-center justify-between p-2 bg-green-500/10 rounded">
                              <span className="font-medium text-foreground">{group.groupName}</span>
                              <span className="font-semibold text-foreground">{formatCurrency(group.total)}</span>
                            </div>
                            {group.heads.length > 0 && (
                              <div className="ml-4 mt-2 space-y-1">
                                {group.heads.map((head: any) => (
                                  <div key={head.accountHeadId} className="flex items-center justify-between text-sm">
                                    <span className="text-muted-foreground">{head.accountHeadName}</span>
                                    <span className="text-foreground">{formatCurrency(head.amount)}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                        <div className="flex items-center justify-between p-3 bg-green-500/20 rounded font-semibold text-foreground">
                          <span>Total Assets</span>
                          <span>{formatCurrency(balanceSheetData.assets.total)}</span>
                        </div>
                      </div>

                      {/* Liabilities & Capital */}
                      <div>
                        <h3 className="font-semibold text-lg mb-4 text-red-600 dark:text-red-400">Liabilities & Capital</h3>
                        {balanceSheetData.liabilities.groups.map((group: any) => (
                          <div key={group.groupId} className="mb-4">
                            <div className="flex items-center justify-between p-2 bg-red-500/10 rounded">
                              <span className="font-medium text-foreground">{group.groupName}</span>
                              <span className="font-semibold text-foreground">{formatCurrency(group.total)}</span>
                            </div>
                            {group.heads.length > 0 && (
                              <div className="ml-4 mt-2 space-y-1">
                                {group.heads.map((head: any) => (
                                  <div key={head.accountHeadId} className="flex items-center justify-between text-sm">
                                    <span className="text-muted-foreground">{head.accountHeadName}</span>
                                    <span className="text-foreground">{formatCurrency(head.amount)}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                        {balanceSheetData.capital.groups.map((group: any) => (
                          <div key={group.groupId} className="mb-4">
                            <div className="flex items-center justify-between p-2 bg-primary/10 rounded">
                              <span className="font-medium text-foreground">{group.groupName}</span>
                              <span className="font-semibold text-foreground">{formatCurrency(group.total)}</span>
                            </div>
                            {group.heads.length > 0 && (
                              <div className="ml-4 mt-2 space-y-1">
                                {group.heads.map((head: any) => (
                                  <div key={head.accountHeadId} className="flex items-center justify-between text-sm">
                                    <span className="text-muted-foreground">{head.accountHeadName}</span>
                                    <span className="text-foreground">{formatCurrency(head.amount)}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between p-2 bg-primary/10 rounded">
                            <span className="font-medium text-foreground">Profit/Loss</span>
                            <span
                              className={`font-semibold ${
                                balanceSheetData.profitLoss >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"
                              }`}
                            >
                              {formatCurrency(Math.abs(balanceSheetData.profitLoss))}
                            </span>
                          </div>
                          <div className="flex items-center justify-between p-3 bg-red-500/20 rounded font-semibold text-foreground">
                            <span>Total Liabilities & Capital</span>
                            <span>{formatCurrency(balanceSheetData.totalLiabilitiesAndCapital)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <FileText className="h-16 w-16 text-muted-foreground/30 mx-auto mb-4" />
                    <p className="text-muted-foreground">Click Generate to view balance sheet</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      <PlanWarningDialog
        open={isPlanWarningOpen}
        onOpenChange={setIsPlanWarningOpen}
        action="generate financial statements"
      />
    </div>
  )
}
