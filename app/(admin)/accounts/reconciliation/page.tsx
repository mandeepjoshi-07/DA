"use client"

import { useState, useEffect } from "react"
import { Search, Plus, Edit, Trash2, CheckCircle2, Calendar, AlertCircle, Loader2, Eye } from "lucide-react"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { DatePicker } from "@/components/ui/date-picker"

const strToDate = (s: string) => s ? new Date(s + "T12:00:00") : undefined
const dateToStr = (d: Date | undefined) => d ? d.toISOString().split("T")[0] : ""
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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
import { useFormatting } from "@/lib/hooks/use-formatting"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { useSubscription } from "@/hooks/use-subscription"
import { useFeatureLimits } from "@/hooks/use-feature-limits"
import { PlanWarningDialog } from "@/components/plan-warning-dialog"
import { isSubscriptionActive } from "@/lib/utils/subscription-utils"
import { FeatureModule } from "@/lib/enums/feature-module"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Checkbox } from "@/components/ui/checkbox"

export default function ReconciliationPage() {
  const { formatCurrency, formatDate } = useFormatting()
  const { getDatePlaceholder } = usePreferences()
  const [searchQuery, setSearchQuery] = useState("")
  const [reconciliations, setReconciliations] = useState<any[]>([])
  const [bankAccounts, setBankAccounts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [reconciliationDialogOpen, setReconciliationDialogOpen] = useState(false)
  const [viewDialogOpen, setViewDialogOpen] = useState(false)
  const [selectedReconciliation, setSelectedReconciliation] = useState<any>(null)
  const [unreconciledTransactions, setUnreconciledTransactions] = useState<any[]>([])
  const [selectedTransactions, setSelectedTransactions] = useState<Set<string>>(new Set())
  const [saving, setSaving] = useState(false)
  const [deletingReconciliation, setDeletingReconciliation] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId]               = useState<string | null>(null)
  const [loadingReconciliation, setLoadingReconciliation] = useState<string | null>(null)

  // Subscription and feature limits
  const { subscription, loading: subscriptionLoading } = useSubscription()
  const { canCreate, loading: limitsLoading } = useFeatureLimits()
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false)

  // Form states
  const [reconciliationForm, setReconciliationForm] = useState({
    bankAccountId: "",
    statementDate: "",
    openingBalance: "",
    closingBalance: "",
  })

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    try {
      setLoading(true)
      const [reconciliationsRes, accountsRes] = await Promise.all([
        accountService.getReconciliations(),
        accountService.getBankAccounts({ isActive: true }),
      ])

      if (reconciliationsRes.success && reconciliationsRes.data) {
        setReconciliations(reconciliationsRes.data)
      }
      if (accountsRes.success && accountsRes.data) {
        setBankAccounts(accountsRes.data)
      }
    } catch (error) {
      console.error("Error loading data:", error)
      toast.error("Failed to load data")
    } finally {
      setLoading(false)
    }
  }

  const loadReconciliationDetails = async (id: string) => {
    try {
      setLoadingReconciliation(id)
      const res = await accountService.getReconciliation(id)
      if (res.success && res.data) {
        setSelectedReconciliation(res.data)
        setUnreconciledTransactions(res.data.unreconciledTransactions || [])
      }
    } catch (error) {
      console.error("Error loading reconciliation details:", error)
      toast.error("Failed to load reconciliation details")
    } finally {
      setLoadingReconciliation(null)
    }
  }

  const handleReconciliationSubmit = async () => {
    if (!reconciliationForm.bankAccountId || !reconciliationForm.statementDate || 
        reconciliationForm.openingBalance === "" || reconciliationForm.closingBalance === "") {
      toast.error("Please fill all required fields")
      return
    }

    setSaving(true)
    try {
      const res = await accountService.createReconciliation(reconciliationForm.bankAccountId, {
        statementDate: reconciliationForm.statementDate,
        openingBalance: parseFloat(reconciliationForm.openingBalance),
        closingBalance: parseFloat(reconciliationForm.closingBalance),
        transactionIds: Array.from(selectedTransactions),
      })

      if (res.success) {
        toast.success("Reconciliation created successfully")
        resetReconciliationForm()
        loadData()
      } else {
        toast.error(res.message || "Failed to create reconciliation")
      }
    } catch (error) {
      console.error("Error creating reconciliation:", error)
      toast.error("Failed to create reconciliation")
    } finally {
      setSaving(false)
    }
  }

  const handleCompleteReconciliation = async (id: string) => {
    setSaving(true)
    try {
      const res = await accountService.updateReconciliation(id, {
        status: "completed",
        transactionIds: Array.from(selectedTransactions),
      })

      if (res.success) {
        toast.success("Reconciliation completed successfully")
        loadData()
        setViewDialogOpen(false)
      } else {
        toast.error(res.message || "Failed to complete reconciliation")
      }
    } catch (error) {
      console.error("Error completing reconciliation:", error)
      toast.error("Failed to complete reconciliation")
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteReconciliation = async (id: string) => {
    setConfirmDeleteId(null)
    setDeletingReconciliation(id)
    try {
      const res = await accountService.deleteReconciliation(id)
      if (res.success) {
        toast.success("Reconciliation deleted successfully")
        loadData()
      } else {
        toast.error(res.message || "Failed to delete reconciliation")
      }
    } catch (error) {
      console.error("Error deleting reconciliation:", error)
      toast.error("Failed to delete reconciliation")
    } finally {
      setDeletingReconciliation(null)
    }
  }

  const resetReconciliationForm = () => {
    setReconciliationForm({
      bankAccountId: "",
      statementDate: "",
      openingBalance: "",
      closingBalance: "",
    })
    setSelectedTransactions(new Set())
    setReconciliationDialogOpen(false)
  }

  // Check if user can create reconciliations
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

    setReconciliationDialogOpen(true)
  }

  const openViewDialog = async (reconciliation: any) => {
    setSelectedReconciliation(reconciliation)
    await loadReconciliationDetails(reconciliation.id)
    setViewDialogOpen(true)
  }

  const toggleTransactionSelection = (transactionId: string) => {
    const newSet = new Set(selectedTransactions)
    if (newSet.has(transactionId)) {
      newSet.delete(transactionId)
    } else {
      newSet.add(transactionId)
    }
    setSelectedTransactions(newSet)
  }


  const filteredReconciliations = reconciliations.filter((recon) => {
    const searchLower = searchQuery.toLowerCase()
    return (
      recon.bankAccount?.accountName.toLowerCase().includes(searchLower) ||
      recon.bankAccount?.accountNumber.toLowerCase().includes(searchLower)
    )
  })

  const stats = {
    total: reconciliations.length,
    completed: reconciliations.filter((r) => r.status === "completed").length,
    pending: reconciliations.filter((r) => r.status === "draft").length,
    thisMonth: reconciliations.filter((r) => {
      const reconDate = new Date(r.statementDate)
      const now = new Date()
      return reconDate.getMonth() === now.getMonth() && reconDate.getFullYear() === now.getFullYear()
    }).length,
  }

  return (
    <div className="flex flex-col h-full w-full relative">
      {/* Header */}
      <div className="px-4 py-3 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg md:text-xl font-semibold">Bank Reconciliation</h1>
              <PageInfoTooltip pageKey="reconciliation" />
            </div>
            <p className="text-xs md:text-sm text-gray-600">Reconcile bank statements with your accounts.</p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              onClick={handleCreateClick}
            >
              <Plus className="h-4 w-4 mr-2" />
              New Reconciliation
            </Button>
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
            placeholder="Search reconciliations..."
            className="pl-10"
          />
        </div>
      </div>

      {/* Stats Cards */}
      <div className="px-4 py-4 bg-gray-50">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500 mb-1">Total Reconciliations</p>
                  <p className="text-xl font-semibold">{stats.total}</p>
                </div>
                <CheckCircle2 className="h-8 w-8 text-blue-500" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500 mb-1">Reconciled</p>
                  <p className="text-xl font-semibold text-green-600">{stats.completed}</p>
                </div>
                <CheckCircle2 className="h-8 w-8 text-green-500" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500 mb-1">Pending</p>
                  <p className="text-xl font-semibold text-orange-600">{stats.pending}</p>
                </div>
                <AlertCircle className="h-8 w-8 text-orange-500" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500 mb-1">This Month</p>
                  <p className="text-xl font-semibold">{stats.thisMonth}</p>
                </div>
                <Calendar className="h-8 w-8 text-gray-500" />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-4 py-4 min-h-0">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : filteredReconciliations.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <CheckCircle2 className="h-16 w-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-700 mb-2">No reconciliations found</h3>
              <p className="text-sm text-gray-500 mb-4">Get started by creating your first bank reconciliation.</p>
              <Button
                onClick={handleCreateClick}
              >
                <Plus className="h-4 w-4 mr-2" />
                New Reconciliation
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {filteredReconciliations.map((recon) => (
              <Card key={recon.id}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-lg">
                        {recon.bankAccount?.accountName || "Unknown Account"}
                      </CardTitle>
                      <p className="text-sm text-gray-500">
                        Statement Date: {formatDate(recon.statementDate)}
                      </p>
                      <div className="flex items-center gap-4 mt-2">
                        <div className="text-sm">
                          <span className="text-gray-500">Opening Balance: </span>
                          <span className="font-semibold">{formatCurrency(Number(recon.openingBalance))}</span>
                        </div>
                        <div className="text-sm">
                          <span className="text-gray-500">Closing Balance: </span>
                          <span className="font-semibold">{formatCurrency(Number(recon.closingBalance))}</span>
                        </div>
                        <div className="text-sm">
                          <span className="text-gray-500">Difference: </span>
                          <span className={`font-semibold ${Number(recon.difference) !== 0 ? "text-red-600" : "text-green-600"}`}>
                            {formatCurrency(Number(recon.difference))}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={
                        recon.status === "completed" || recon.status === "reconciled"
                          ? "bg-green-100 text-green-800"
                          : recon.status === "pending"
                          ? "bg-yellow-100 text-yellow-800"
                          : "bg-gray-100 text-gray-800"
                      }>
                        {recon.status === "completed" ? "Completed"
                          : recon.status === "reconciled" ? "Reconciled"
                          : recon.status === "pending" ? "Pending"
                          : "Draft"}
                      </Badge>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openViewDialog(recon)}
                        disabled={loadingReconciliation === recon.id}
                      >
                        {loadingReconciliation === recon.id ? (
                          <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                        ) : (
                          <Eye className="h-4 w-4 mr-1" />
                        )}
                        View
                      </Button>
                      {recon.status === "draft" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setConfirmDeleteId(recon.id)}
                          disabled={deletingReconciliation === recon.id}
                        >
                          {deletingReconciliation === recon.id ? (
                            <Loader2 className="h-4 w-4 animate-spin text-red-600" />
                          ) : (
                            <Trash2 className="h-4 w-4 text-red-600" />
                          )}
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Reconciliation Dialog */}
      <Dialog open={reconciliationDialogOpen} onOpenChange={setReconciliationDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>New Reconciliation</DialogTitle>
            <DialogDescription>Create a new bank reconciliation</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label>
                Bank Account <span className="text-red-500">*</span>
              </Label>
              <Select
                value={reconciliationForm.bankAccountId}
                onValueChange={(value) => setReconciliationForm({ ...reconciliationForm, bankAccountId: value })}
              >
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
            <div>
              <Label>
                Statement Date <span className="text-red-500">*</span>
              </Label>
              <DatePicker
                value={strToDate(reconciliationForm.statementDate)}
                onChange={(d) => setReconciliationForm({ ...reconciliationForm, statementDate: dateToStr(d) })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>
                  Opening Balance <span className="text-red-500">*</span>
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  value={reconciliationForm.openingBalance}
                  onChange={(e) => setReconciliationForm({ ...reconciliationForm, openingBalance: e.target.value })}
                  placeholder="0.00"
                />
              </div>
              <div>
                <Label>
                  Closing Balance <span className="text-red-500">*</span>
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  value={reconciliationForm.closingBalance}
                  onChange={(e) => setReconciliationForm({ ...reconciliationForm, closingBalance: e.target.value })}
                  placeholder="0.00"
                />
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={resetReconciliationForm} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleReconciliationSubmit} disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create Reconciliation"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* View Reconciliation Dialog */}
      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Reconciliation Details</DialogTitle>
            <DialogDescription>
              {selectedReconciliation?.bankAccount?.accountName} - {formatDate(selectedReconciliation?.statementDate || new Date())}
            </DialogDescription>
          </DialogHeader>
          {selectedReconciliation && (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-4 p-4 bg-gray-50 rounded-lg">
                <div>
                  <Label className="text-xs text-gray-500">Opening Balance</Label>
                  <p className="font-semibold">{formatCurrency(Number(selectedReconciliation.openingBalance))}</p>
                </div>
                <div>
                  <Label className="text-xs text-gray-500">Closing Balance</Label>
                  <p className="font-semibold">{formatCurrency(Number(selectedReconciliation.closingBalance))}</p>
                </div>
                <div>
                  <Label className="text-xs text-gray-500">Book Balance</Label>
                  <p className="font-semibold">{formatCurrency(Number(selectedReconciliation.bookBalance))}</p>
                </div>
                <div>
                  <Label className="text-xs text-gray-500">Difference</Label>
                  <p className={`font-semibold ${Number(selectedReconciliation.difference) !== 0 ? "text-red-600" : "text-green-600"}`}>
                    {formatCurrency(Number(selectedReconciliation.difference))}
                  </p>
                </div>
              </div>

              {unreconciledTransactions.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-2">Unreconciled Transactions</h3>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-12"></TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead>Reference</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {unreconciledTransactions.map((txn) => (
                        <TableRow key={txn.id}>
                          <TableCell>
                            <Checkbox
                              checked={selectedTransactions.has(txn.id)}
                              onCheckedChange={() => toggleTransactionSelection(txn.id)}
                            />
                          </TableCell>
                          <TableCell>{formatDate(txn.transactionDate)}</TableCell>
                          <TableCell>{txn.description}</TableCell>
                          <TableCell>{txn.referenceNo || "-"}</TableCell>
                          <TableCell className="text-right">
                            {txn.type === "credit" ? "+" : "-"} {formatCurrency(Number(txn.amount))}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              {selectedReconciliation.status === "draft" && (
                <div className="flex justify-end gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setViewDialogOpen(false)}
                    disabled={saving}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={() => handleCompleteReconciliation(selectedReconciliation.id)}
                    disabled={saving}
                  >
                    {saving ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Completing...
                      </>
                    ) : (
                      "Complete Reconciliation"
                    )}
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Plan Warning Dialog */}
      <PlanWarningDialog
        open={isPlanWarningOpen}
        onOpenChange={setIsPlanWarningOpen}
        feature={FeatureModule.ACCOUNTS}
        action="create reconciliations"
      />

      <ConfirmDialog
        open={!!confirmDeleteId}
        title="Delete Reconciliation"
        message="Are you sure you want to delete this reconciliation? This action cannot be undone."
        confirmLabel="Delete"
        onConfirm={() => { if (confirmDeleteId) handleDeleteReconciliation(confirmDeleteId) }}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  )
}
