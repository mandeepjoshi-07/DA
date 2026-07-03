"use client"

import { useState, useEffect } from "react"
import { Search, BookOpen, CheckCircle, XCircle, Eye, Loader2 } from "lucide-react"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"
import { accountService, type Ledger, type AccountHead } from "@/lib/services/account.service"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { ledgerSchema } from "@/lib/validations/account.validation"
import { useSubscription } from "@/hooks/use-subscription"
import { useFeatureLimits } from "@/hooks/use-feature-limits"
import { PlanWarningDialog } from "@/components/plan-warning-dialog"
import { isSubscriptionActive } from "@/lib/utils/subscription-utils"
import { FeatureModule } from "@/lib/enums/feature-module"
import { ScrollableTable } from "@/components/ui/scrollable-table"
import { DatePicker } from "@/components/ui/date-picker"

const strToDate = (s: string) => s ? new Date(s + "T12:00:00") : undefined
const dateToStr = (d: Date | undefined) => d ? d.toISOString().split("T")[0] : ""

export default function LedgersPage() {
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all")
  const [ledgers, setLedgers] = useState<Ledger[]>([])
  const [accountHeads, setAccountHeads] = useState<AccountHead[]>([])
  const [loading, setLoading] = useState(true)
  const [statementDialogOpen, setStatementDialogOpen] = useState(false)
  const [selectedLedger, setSelectedLedger] = useState<Ledger | null>(null)
  const [statementData, setStatementData] = useState<any>(null)
  const [statementLoading, setStatementLoading] = useState(false)
  const [fromDate, setFromDate] = useState("")
  const [toDate, setToDate] = useState("")
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [selectedAccountHeadId, setSelectedAccountHeadId] = useState("")
  const [ledgerErrors, setLedgerErrors] = useState<Record<string, string>>({})
  const [creatingLedger, setCreatingLedger] = useState(false)
  const [searching, setSearching] = useState(false)
  const [dateError, setDateError] = useState<string>("")
  const { formatCurrency, formatDate } = useFormatting()
  const { getDatePlaceholder } = usePreferences()

  // Subscription and feature limits
  const { subscription, loading: subscriptionLoading } = useSubscription()
  const { canCreate, loading: limitsLoading } = useFeatureLimits()
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false)

  useEffect(() => {
    loadData()
  }, [statusFilter])

  const loadData = async () => {
    try {
      setLoading(true)
      const [ledgersRes, headsRes] = await Promise.all([
        accountService.getLedgers({
          isActive: statusFilter === "all" ? undefined : statusFilter === "active",
          search: searchQuery || undefined,
        }),
        accountService.getAccountHeads({ isActive: true }),
      ])

      if (ledgersRes.success && ledgersRes.data) {
        setLedgers(ledgersRes.data)
      }
      if (headsRes.success && headsRes.data) {
        setAccountHeads(headsRes.data)
      }
    } catch (error) {
      console.error("Error loading data:", error)
      toast.error("Failed to load ledgers")
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = async () => {
    setSearching(true)
    try {
      await loadData()
    } finally {
      setSearching(false)
    }
  }

  const openStatement = async (ledger: Ledger) => {
    setSelectedLedger(ledger)
    setStatementDialogOpen(true)
    setStatementData(null)
    // Reset filters when opening statement to show all data initially
    setFromDate("")
    setToDate("")
    setDateError("")
    await loadStatement(ledger.id)
  }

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

  const loadStatement = async (ledgerId: string) => {
    // Only validate and apply filter when both dates are provided
    if (fromDate && toDate) {
      if (!validateDates()) {
        return
      }
    }
    try {
      setStatementLoading(true)
      // Only send date filters when both dates are selected
      const res = await accountService.getLedgerStatement(ledgerId, {
        fromDate: (fromDate && toDate) ? fromDate : undefined,
        toDate: (fromDate && toDate) ? toDate : undefined,
      })

      if (res.success && res.data) {
        setStatementData(res.data)
      } else {
        toast.error(res.message || "Failed to load statement")
        setStatementData(null)
      }
    } catch (error) {
      console.error("Error loading statement:", error)
      toast.error("Failed to load ledger statement")
      setStatementData(null)
    } finally {
      setStatementLoading(false)
    }
  }

  const clearFilters = () => {
    setFromDate("")
    setToDate("")
    setDateError("")
    if (selectedLedger) {
      loadStatement(selectedLedger.id)
    }
  }

  const handleCreateLedger = async () => {
    try {
      // Validate with Zod
      const result = ledgerSchema.safeParse({
        accountHeadId: selectedAccountHeadId,
      })

      if (!result.success) {
        const errors: Record<string, string> = {}
        result.error.issues.forEach((err: any) => {
          const field = err.path[0] as string
          errors[field] = err.message
        })
        setLedgerErrors(errors)
        return
      }

      setLedgerErrors({})
      setCreatingLedger(true)

      const res = await accountService.createLedger({
        accountHeadId: selectedAccountHeadId,
      })

      if (res.success) {
        toast.success("Ledger created successfully")
        setCreateDialogOpen(false)
        setSelectedAccountHeadId("")
        setLedgerErrors({})
        loadData()
      } else {
        toast.error(res.message || "Failed to create ledger")
      }
    } catch (error) {
      console.error("Error creating ledger:", error)
      toast.error("Failed to create ledger")
    } finally {
      setCreatingLedger(false)
    }
  }

  const filteredLedgers = ledgers.filter((ledger) => {
    const searchLower = searchQuery.toLowerCase()
    const accountHeadName = ledger.accountHead?.name?.toLowerCase() || ""
    const accountHeadCode = ledger.accountHead?.code?.toLowerCase() || ""
    return (
      accountHeadName.includes(searchLower) ||
      accountHeadCode.includes(searchLower)
    )
  })

  const activeLedgers = filteredLedgers.filter((l) => l.isActive).length
  const inactiveLedgers = filteredLedgers.filter((l) => !l.isActive).length

  const availableHeads = accountHeads.filter(
    (head) => !ledgers.some((l) => l.accountHeadId === head.id)
  )

  // Check if user can create ledgers
  const handleCreateClick = async () => {
    // Check subscription status first
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true)
      return
    }

    // Check feature limits
    if (!(await canCreate(FeatureModule.ACCOUNTS))) {
      setIsPlanWarningOpen(true)
      return
    }

    setCreateDialogOpen(true)
    setLedgerErrors({})
    setSelectedAccountHeadId("")
  }

  return (
    <div className="flex flex-col h-full w-full">
      {/* Header */}
      <div className="px-4 py-3  flex-shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg md:text-xl font-semibold">Ledgers</h1>
              <PageInfoTooltip pageKey="ledgers" />
            </div>
            <p className="text-xs md:text-sm text-gray-600">Manage your account ledgers and transactions.</p>
          </div>
          <Button 
            onClick={handleCreateClick}
            className="flex items-center gap-2"
          >
            <BookOpen className="h-4 w-4" />
            Create Ledger
          </Button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="px-4 py-3  bg-white flex-shrink-0 mx-3">
        <div className="flex gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              placeholder="Search ledgers..."
              className="pl-10"
            />
          </div>
          <Select value={statusFilter} onValueChange={(value: any) => setStatusFilter(value)}>
            <SelectTrigger className="w-[150px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
          <Button onClick={handleSearch} disabled={searching}>
            {searching ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Searching...
              </>
            ) : (
              "Search"
            )}
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="px-4 py-4  bg-gray-50">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500 mb-1">Total Ledgers</p>
                  <p className="text-xl font-semibold">{filteredLedgers.length}</p>
                </div>
                <BookOpen className="h-8 w-8 text-blue-500" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500 mb-1">Active</p>
                  <p className="text-xl font-semibold text-green-600">{activeLedgers}</p>
                </div>
                <CheckCircle className="h-8 w-8 text-green-500" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500 mb-1">Inactive</p>
                  <p className="text-xl font-semibold text-red-600">{inactiveLedgers}</p>
                </div>
                <XCircle className="h-8 w-8 text-red-500" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500 mb-1">Available Heads</p>
                  <p className="text-xl font-semibold">{availableHeads.length}</p>
                </div>
                <BookOpen className="h-8 w-8 text-gray-500" />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <Card>
          <CardContent className="p-0">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : filteredLedgers.length === 0 ? (
              <div className="text-center py-12">
                <BookOpen className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-700 mb-2">No ledgers found</h3>
                <p className="text-sm text-gray-500 mb-4">
                  Get started by creating your first ledger account.
                </p>
                <Button onClick={handleCreateClick}>
                  Create Ledger
                </Button>
              </div>
            ) : (
              <ScrollableTable>
              <Table className="min-w-[900px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Account Head</TableHead>
                    <TableHead>Group</TableHead>
                    <TableHead className="text-right">Opening Balance</TableHead>
                    <TableHead className="text-right">Current Balance</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLedgers.map((ledger) => (
                    <TableRow key={ledger.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">
                            {ledger.accountHead?.name || "N/A"}
                          </div>
                          {ledger.accountHead?.code && (
                            <div className="text-xs text-gray-500">{ledger.accountHead.code}</div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {ledger.accountHead?.accountGroup?.name && (
                          <Badge variant="outline">
                            {ledger.accountHead.accountGroup.name}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(ledger.openingBalance)}
                        <div className="text-xs text-gray-500">
                          {ledger.openingBalanceType}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className={`font-semibold ${
                          (ledger.currentBalance || 0) >= 0 ? "text-green-600" : "text-red-600"
                        }`}>
                          {formatCurrency(Math.abs(ledger.currentBalance || 0))}
                        </div>
                        <div className="text-xs text-gray-500">
                          {ledger.balanceType || "debit"}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={ledger.isActive ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>
                          {ledger.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openStatement(ledger)}
                          disabled={statementLoading && selectedLedger?.id === ledger.id}
                        >
                          {statementLoading && selectedLedger?.id === ledger.id ? (
                            <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                          ) : (
                            <Eye className="h-4 w-4 mr-1" />
                          )}
                          Statement
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              </ScrollableTable>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Create Ledger Dialog */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Ledger</DialogTitle>
            <DialogDescription>
              Create a ledger from an account head. Each account head can have only one ledger.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="accountHeadId">
                Account Head <span className="text-red-500">*</span>
              </Label>
              <Select
                value={selectedAccountHeadId}
                onValueChange={(value) => {
                  setSelectedAccountHeadId(value)
                  if (ledgerErrors.accountHeadId) {
                    setLedgerErrors({ ...ledgerErrors, accountHeadId: "" })
                  }
                }}
              >
                <SelectTrigger className={ledgerErrors.accountHeadId ? "border-red-500" : ""}>
                  <SelectValue placeholder="Select account head" />
                </SelectTrigger>
                <SelectContent>
                  {availableHeads.map((head) => (
                    <SelectItem key={head.id} value={head.id}>
                      {head.name} {head.code && `(${head.code})`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {ledgerErrors.accountHeadId && (
                <p className="text-sm text-red-500 mt-1">{ledgerErrors.accountHeadId}</p>
              )}
              {availableHeads.length === 0 && !ledgerErrors.accountHeadId && (
                <p className="text-xs text-gray-500 mt-1">
                  All account heads already have ledgers. Create a new account head first.
                </p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setCreateDialogOpen(false)}
              disabled={creatingLedger}
            >
              Cancel
            </Button>
            <Button 
              onClick={handleCreateLedger} 
              disabled={!selectedAccountHeadId || creatingLedger}
            >
              {creatingLedger ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Statement Dialog */}
      <Dialog open={statementDialogOpen} onOpenChange={setStatementDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Ledger Statement - {selectedLedger?.accountHead?.name}
            </DialogTitle>
            <DialogDescription>
              View all transactions for this ledger account
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="fromDate">From Date</Label>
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
                <Label htmlFor="toDate">To Date</Label>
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
            <div className="flex gap-2">
              <Button 
                onClick={() => selectedLedger && loadStatement(selectedLedger.id)}
                disabled={statementLoading || !selectedLedger || dateError !== "" || !fromDate || !toDate}
              >
                {statementLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Loading...
                  </>
                ) : (
                  "Apply Filter"
                )}
              </Button>
              <Button 
                variant="outline"
                onClick={clearFilters}
                disabled={statementLoading || (!fromDate && !toDate)}
              >
                Clear Filter
              </Button>
            </div>
            {(!fromDate || !toDate) && (
              <p className="text-xs text-gray-500 mt-1">
                Please select both From Date and To Date to apply filter
              </p>
            )}

            {statementLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
              </div>
            ) : statementData ? (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-4 p-4 bg-gray-50 rounded">
                  <div>
                    <p className="text-xs text-gray-500">Opening Balance</p>
                    <p className={`font-semibold ${statementData.openingBalance >= 0 ? "text-green-600" : "text-red-600"}`}>
                      {formatCurrency(Math.abs(statementData.openingBalance || 0))}
                    </p>
                    <p className="text-xs text-gray-500">
                      {statementData.openingBalance >= 0 ? "Debit" : "Credit"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Closing Balance</p>
                    <p className={`font-semibold ${statementData.closingBalance >= 0 ? "text-green-600" : "text-red-600"}`}>
                      {formatCurrency(Math.abs(statementData.closingBalance || 0))}
                    </p>
                    <p className="text-xs text-gray-500">
                      {statementData.closingBalance >= 0 ? "Debit" : "Credit"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Total Entries</p>
                    <p className="font-semibold">{statementData.entries?.length || 0}</p>
                  </div>
                </div>

                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Voucher</TableHead>
                      <TableHead>Narration</TableHead>
                      <TableHead className="text-right">Debit</TableHead>
                      <TableHead className="text-right">Credit</TableHead>
                      <TableHead className="text-right">Balance</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {statementData.entries && statementData.entries.length > 0 ? (
                      [...(statementData.entries || [])].reverse().map((entry: any, index: number) => (
                      <TableRow key={entry.id || index}>
                        <TableCell>
                          {formatDate(entry.date)}
                        </TableCell>
                        <TableCell>
                          <div>
                            <div className="font-medium">{entry.voucherNumber}</div>
                            <div className="text-xs text-gray-500">{entry.voucherType}</div>
                          </div>
                        </TableCell>
                        <TableCell className="max-w-xs truncate">
                          {entry.narration || "-"}
                        </TableCell>
                        <TableCell className="text-right">
                          {entry.entryType === "debit" ? formatCurrency(entry.amount) : "-"}
                        </TableCell>
                        <TableCell className="text-right">
                          {entry.entryType === "credit" ? formatCurrency(entry.amount) : "-"}
                        </TableCell>
                        <TableCell className="text-right">
                          {entry.balance >= 0 ? (
                            <div className="font-medium text-green-600">
                              {formatCurrency(Math.abs(entry.balance || 0))}
                              <div className="text-xs text-gray-500">Debit</div>
                            </div>
                          ) : (
                            <div className="font-medium text-red-600">
                              {formatCurrency(Math.abs(entry.balance || 0))}
                              <div className="text-xs text-gray-500">Credit</div>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-gray-500">
                          No transactions found
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            ) : null}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setStatementDialogOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Plan Warning Dialog */}
      <PlanWarningDialog
        open={isPlanWarningOpen}
        onOpenChange={setIsPlanWarningOpen}
        feature={FeatureModule.ACCOUNTS}
        action="create ledgers"
      />
    </div>
  )
}
