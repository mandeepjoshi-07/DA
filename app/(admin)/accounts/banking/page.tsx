"use client"

import { useState, useEffect } from "react"
import { Search, Plus, Edit, Trash2, Download, Upload, CreditCard, Building2, TrendingUp, TrendingDown, Loader2, Eye } from "lucide-react"
import { DatePicker } from "@/components/ui/date-picker"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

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
import { Textarea } from "@/components/ui/textarea"
import { toast } from "sonner"
import { accountService, type AccountHead } from "@/lib/services/account.service"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import { useFormatting } from "@/lib/hooks/use-formatting"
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

export default function BankingPage() {
  const { formatCurrency, formatDate } = useFormatting()
  const [searchQuery, setSearchQuery] = useState("")
  const [bankAccounts, setBankAccounts] = useState<any[]>([])
  const [accountHeads, setAccountHeads] = useState<AccountHead[]>([])
  const [loading, setLoading] = useState(true)
  const [accountDialogOpen, setAccountDialogOpen] = useState(false)
  const [transactionDialogOpen, setTransactionDialogOpen] = useState(false)
  const [viewTransactionsDialogOpen, setViewTransactionsDialogOpen] = useState(false)
  const [editingAccount, setEditingAccount] = useState<any>(null)
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null)
  const [transactions, setTransactions] = useState<any[]>([])
  const [saving, setSaving] = useState(false)
  const [deletingAccount, setDeletingAccount] = useState<string | null>(null)
  const [loadingTransactions, setLoadingTransactions] = useState<string | null>(null)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [accountToDelete, setAccountToDelete] = useState<{ id: string; name: string } | null>(null)
  const [accountErrors, setAccountErrors] = useState<Record<string, string>>({})

  // Subscription and feature limits
  const { subscription, loading: subscriptionLoading } = useSubscription()
  const { canCreate, loading: limitsLoading } = useFeatureLimits()
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false)

  // Form states
  const [accountForm, setAccountForm] = useState({
    accountName: "",
    accountNumber: "",
    bankName: "",
    ifscCode: "",
    branch: "",
    accountHeadId: "",
    openingBalance: "",
  })

  const [transactionForm, setTransactionForm] = useState({
    transactionDate: "",
    description: "",
    amount: "",
    type: "debit" as "debit" | "credit",
    referenceNo: "",
  })

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    try {
      setLoading(true)
      const [accountsRes, headsRes] = await Promise.all([
        accountService.getBankAccounts(),
        accountService.getAccountHeads({ isActive: true }),
      ])

      console.log('accountsRes', accountsRes);
      console.log('headsRes', headsRes);

      if (accountsRes.success && accountsRes.data) {
        setBankAccounts(accountsRes.data)
      }
      if (headsRes.success && headsRes.data) {
        setAccountHeads(headsRes.data)
      }
    } catch (error) {
      console.error("Error loading data:", error)
      toast.error("Failed to load data")
    } finally {
      setLoading(false)
    }
  }

  const loadTransactions = async (accountId: string) => {
    try {
      setLoadingTransactions(accountId)
      const res = await accountService.getBankTransactions(accountId)
      if (res.success && res.data) {
        setTransactions(res.data)
      }
    } catch (error) {
      console.error("Error loading transactions:", error)
      toast.error("Failed to load transactions")
    } finally {
      setLoadingTransactions(null)
    }
  }

  const handleAccountSubmit = async () => {
    // Clear previous errors
    setAccountErrors({})
    
    // Validate required fields
    const errors: Record<string, string> = {}
    if (!accountForm.accountName) {
      errors.accountName = "Account name is required"
    }
    if (!accountForm.accountNumber) {
      errors.accountNumber = "Account number is required"
    }
    if (!accountForm.bankName) {
      errors.bankName = "Bank name is required"
    }
    if (!accountForm.accountHeadId) {
      errors.accountHeadId = "Account head is required"
    }

    if (Object.keys(errors).length > 0) {
      setAccountErrors(errors)
      toast.error("Please fill all required fields")
      return
    }

    setSaving(true)
    try {
      const data = {
        accountName: accountForm.accountName,
        accountNumber: accountForm.accountNumber,
        bankName: accountForm.bankName,
        ifscCode: accountForm.ifscCode || undefined,
        branch: accountForm.branch || undefined,
        accountHeadId: accountForm.accountHeadId,
        openingBalance: accountForm.openingBalance ? parseFloat(accountForm.openingBalance) : 0,
      }

      let res
      if (editingAccount) {
        res = await accountService.updateBankAccount(editingAccount.id, data)
      } else {
        res = await accountService.createBankAccount(data)
      }

      if (res.success) {
        toast.success(editingAccount ? "Bank account updated successfully" : "Bank account created successfully")
        resetAccountForm()
        loadData()
      } else {
        toast.error(res.message || "Failed to save bank account")
      }
    } catch (error) {
      console.error("Error saving bank account:", error)
      toast.error("Failed to save bank account")
    } finally {
      setSaving(false)
    }
  }

  const handleTransactionSubmit = async () => {
    if (!selectedAccountId || !transactionForm.transactionDate || !transactionForm.description || !transactionForm.amount) {
      toast.error("Please fill all required fields")
      return
    }

    setSaving(true)
    try {
      const res = await accountService.createBankTransaction(selectedAccountId, {
        transactionDate: transactionForm.transactionDate,
        description: transactionForm.description,
        amount: parseFloat(transactionForm.amount),
        type: transactionForm.type,
        referenceNo: transactionForm.referenceNo || undefined,
      })

      if (res.success) {
        toast.success("Transaction added successfully")
        resetTransactionForm()
        loadData()
        if (selectedAccountId) {
          loadTransactions(selectedAccountId)
        }
      } else {
        toast.error(res.message || "Failed to add transaction")
      }
    } catch (error) {
      console.error("Error adding transaction:", error)
      toast.error("Failed to add transaction")
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteClick = (account: any) => {
    setAccountToDelete({ id: account.id, name: account.accountName })
    setDeleteConfirmOpen(true)
  }

  const handleDeleteAccount = async () => {
    if (!accountToDelete) return

    setDeletingAccount(accountToDelete.id)
    try {
      const res = await accountService.deleteBankAccount(accountToDelete.id)
      if (res.success) {
        toast.success("Bank account deleted successfully")
        loadData()
        setDeleteConfirmOpen(false)
        setAccountToDelete(null)
      } else {
        toast.error(res.message || "Failed to delete bank account")
      }
    } catch (error) {
      console.error("Error deleting bank account:", error)
      toast.error("Failed to delete bank account")
    } finally {
      setDeletingAccount(null)
    }
  }

  const resetAccountForm = () => {
    setAccountForm({
      accountName: "",
      accountNumber: "",
      bankName: "",
      ifscCode: "",
      branch: "",
      accountHeadId: "",
      openingBalance: "",
    })
    setEditingAccount(null)
    setAccountErrors({})
    setAccountDialogOpen(false)
  }

  // Check if user can create bank accounts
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

    resetAccountForm()
    setAccountDialogOpen(true)
  }

  const resetTransactionForm = () => {
    setTransactionForm({
      transactionDate: "",
      description: "",
      amount: "",
      type: "debit",
      referenceNo: "",
    })
    setTransactionDialogOpen(false)
  }

  const openEditDialog = (account: any) => {
    setEditingAccount(account)
    setAccountForm({
      accountName: account.accountName,
      accountNumber: account.accountNumber,
      bankName: account.bankName,
      ifscCode: account.ifscCode || "",
      branch: account.branch || "",
      accountHeadId: account.accountHeadId,
      openingBalance: account.openingBalance?.toString() || "0",
    })
    setAccountDialogOpen(true)
  }

  const openViewTransactions = async (accountId: string) => {
    setSelectedAccountId(accountId)
    await loadTransactions(accountId)
    setViewTransactionsDialogOpen(true)
  }


  const filteredAccounts = bankAccounts.filter((account) => {
    const searchLower = searchQuery.toLowerCase()
    return (
      account.accountName.toLowerCase().includes(searchLower) ||
      account.accountNumber.toLowerCase().includes(searchLower) ||
      account.bankName.toLowerCase().includes(searchLower)
    )
  })

  const stats = {
    totalAccounts: bankAccounts.length,
    totalBalance: bankAccounts.reduce((sum, acc) => sum + (acc.currentBalance || 0), 0),
    totalDeposits: bankAccounts.reduce((sum, acc) => {
      // This would need to be calculated from transactions
      return sum
    }, 0),
    totalWithdrawals: 0,
  }

  return (
    <div className="flex flex-col h-full w-full relative">
      {/* Header */}
      <div className="px-4 py-3  flex-shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg md:text-xl font-semibold">Banking</h1>
              <PageInfoTooltip pageKey="banking" />
            </div>
            <p className="text-xs md:text-sm text-gray-600">Manage bank accounts and transactions.</p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleCreateClick}
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Bank Account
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
            placeholder="Search bank accounts..."
            className="pl-10"
          />
        </div>
      </div>

      {/* Stats Cards */}
      <div className="px-4 py-4  bg-gray-50">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500 mb-1">Bank Accounts</p>
                  <p className="text-xl font-semibold">{stats.totalAccounts}</p>
                </div>
                <Building2 className="h-8 w-8 text-blue-500" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500 mb-1">Total Balance</p>
                  <p className="text-xl font-semibold">{formatCurrency(stats.totalBalance)}</p>
                </div>
                <CreditCard className="h-8 w-8 text-green-500" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500 mb-1">Deposits</p>
                  <p className="text-xl font-semibold text-green-600">{formatCurrency(stats.totalDeposits)}</p>
                </div>
                <TrendingUp className="h-8 w-8 text-green-500" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500 mb-1">Withdrawals</p>
                  <p className="text-xl font-semibold text-red-600">{formatCurrency(stats.totalWithdrawals)}</p>
                </div>
                <TrendingDown className="h-8 w-8 text-red-500" />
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
        ) : filteredAccounts.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <Building2 className="h-16 w-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-700 mb-2">No bank accounts found</h3>
              <p className="text-sm text-gray-500 mb-4">Get started by adding your first bank account.</p>
              <Button
                onClick={handleCreateClick}
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Bank Account
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {filteredAccounts.map((account) => (
              <Card key={account.id}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-lg">{account.accountName}</CardTitle>
                      <p className="text-sm text-gray-500">
                        {account.bankName} - {account.accountNumber}
                        {account.ifscCode && ` (IFSC: ${account.ifscCode})`}
                      </p>
                      <p className="text-sm font-semibold mt-1">
                        Balance: {formatCurrency(account.currentBalance || 0)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={account.isActive ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>
                        {account.isActive ? "Active" : "Inactive"}
                      </Badge>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openViewTransactions(account.id)}
                        disabled={loadingTransactions === account.id}
                      >
                        {loadingTransactions === account.id ? (
                          <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                        ) : (
                          <Eye className="h-4 w-4 mr-1" />
                        )}
                        View
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSelectedAccountId(account.id)
                          setTransactionDialogOpen(true)
                        }}
                      >
                        <Plus className="h-4 w-4 mr-1" />
                        Transaction
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEditDialog(account)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteClick(account)}
                        disabled={deletingAccount === account.id}
                      >
                        {deletingAccount === account.id ? (
                          <Loader2 className="h-4 w-4 animate-spin text-red-600" />
                        ) : (
                          <Trash2 className="h-4 w-4 text-red-600" />
                        )}
                      </Button>
                    </div>
                  </div>
                </CardHeader>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Bank Account Dialog */}
      <Dialog open={accountDialogOpen} onOpenChange={setAccountDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingAccount ? "Edit Bank Account" : "New Bank Account"}</DialogTitle>
            <DialogDescription>
              {editingAccount ? "Update bank account details" : "Add a new bank account"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label>
                Account Name <span className="text-red-500">*</span>
              </Label>
              <Input
                value={accountForm.accountName}
                onChange={(e) => {
                  setAccountForm({ ...accountForm, accountName: e.target.value })
                  if (accountErrors.accountName) {
                    setAccountErrors({ ...accountErrors, accountName: "" })
                  }
                }}
                placeholder="e.g., Main Current Account"
                className={accountErrors.accountName ? "border-red-500" : ""}
              />
              {accountErrors.accountName && (
                <p className="text-sm text-red-500 mt-1">{accountErrors.accountName}</p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>
                  Account Number <span className="text-red-500">*</span>
                </Label>
                <Input
                  value={accountForm.accountNumber}
                  onChange={(e) => {
                    setAccountForm({ ...accountForm, accountNumber: e.target.value })
                    if (accountErrors.accountNumber) {
                      setAccountErrors({ ...accountErrors, accountNumber: "" })
                    }
                  }}
                  placeholder="Account number"
                  className={accountErrors.accountNumber ? "border-red-500" : ""}
                />
                {accountErrors.accountNumber && (
                  <p className="text-sm text-red-500 mt-1">{accountErrors.accountNumber}</p>
                )}
              </div>
              <div>
                <Label>
                  Bank Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  value={accountForm.bankName}
                  onChange={(e) => {
                    setAccountForm({ ...accountForm, bankName: e.target.value })
                    if (accountErrors.bankName) {
                      setAccountErrors({ ...accountErrors, bankName: "" })
                    }
                  }}
                  placeholder="Bank name"
                  className={accountErrors.bankName ? "border-red-500" : ""}
                />
                {accountErrors.bankName && (
                  <p className="text-sm text-red-500 mt-1">{accountErrors.bankName}</p>
                )}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>IFSC Code</Label>
                <Input
                  value={accountForm.ifscCode}
                  onChange={(e) => setAccountForm({ ...accountForm, ifscCode: e.target.value })}
                  placeholder="IFSC code"
                />
              </div>
              <div>
                <Label>Branch</Label>
                <Input
                  value={accountForm.branch}
                  onChange={(e) => setAccountForm({ ...accountForm, branch: e.target.value })}
                  placeholder="Branch name"
                />
              </div>
            </div>
            <div>
              <Label>
                Account Head <span className="text-red-500">*</span>
              </Label>
              <Select
                value={accountForm.accountHeadId}
                onValueChange={(value) => {
                  setAccountForm({ ...accountForm, accountHeadId: value })
                  if (accountErrors.accountHeadId) {
                    setAccountErrors({ ...accountErrors, accountHeadId: "" })
                  }
                }}
              >
                <SelectTrigger className={accountErrors.accountHeadId ? "border-red-500" : ""}>
                  <SelectValue placeholder="Select account head" />
                </SelectTrigger>
                <SelectContent>
                  {accountHeads.map((head) => (
                    <SelectItem key={head.id} value={head.id}>
                      {head.name} {head.code && `(${head.code})`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {accountErrors.accountHeadId && (
                <p className="text-sm text-red-500 mt-1">{accountErrors.accountHeadId}</p>
              )}
            </div>
            <div>
              <Label>Opening Balance</Label>
              <Input
                type="number"
                step="0.01"
                value={accountForm.openingBalance}
                onChange={(e) => setAccountForm({ ...accountForm, openingBalance: e.target.value })}
                placeholder="0.00"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={resetAccountForm} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleAccountSubmit} disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  {editingAccount ? "Updating..." : "Creating..."}
                </>
              ) : (
                editingAccount ? "Update" : "Create"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Transaction Dialog */}
      <Dialog open={transactionDialogOpen} onOpenChange={setTransactionDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Transaction</DialogTitle>
            <DialogDescription>Add a new bank transaction</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label>
                Transaction Date <span className="text-red-500">*</span>
              </Label>
              <DatePicker
                value={strToDate(transactionForm.transactionDate)}
                onChange={(d) => setTransactionForm({ ...transactionForm, transactionDate: dateToStr(d) })}
              />
            </div>
            <div>
              <Label>
                Description <span className="text-red-500">*</span>
              </Label>
              <Textarea
                value={transactionForm.description}
                onChange={(e) => setTransactionForm({ ...transactionForm, description: e.target.value })}
                placeholder="Transaction description"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>
                  Amount <span className="text-red-500">*</span>
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  value={transactionForm.amount}
                  onChange={(e) => setTransactionForm({ ...transactionForm, amount: e.target.value })}
                  placeholder="0.00"
                />
              </div>
              <div>
                <Label>
                  Type <span className="text-red-500">*</span>
                </Label>
                <Select
                  value={transactionForm.type}
                  onValueChange={(value: any) => setTransactionForm({ ...transactionForm, type: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="debit">Debit (Withdrawal)</SelectItem>
                    <SelectItem value="credit">Credit (Deposit)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Reference Number</Label>
              <Input
                value={transactionForm.referenceNo}
                onChange={(e) => setTransactionForm({ ...transactionForm, referenceNo: e.target.value })}
                placeholder="Cheque/Reference number"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={resetTransactionForm} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleTransactionSubmit} disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Adding...
                </>
              ) : (
                "Add Transaction"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* View Transactions Dialog */}
      <Dialog open={viewTransactionsDialogOpen} onOpenChange={setViewTransactionsDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Bank Transactions</DialogTitle>
            <DialogDescription>View all transactions for this bank account</DialogDescription>
          </DialogHeader>
          <div className="mt-4">
            {transactions.length === 0 ? (
              <p className="text-center text-gray-500 py-8">No transactions found</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead className="text-right">Debit</TableHead>
                    <TableHead className="text-right">Credit</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transactions.map((txn) => (
                    <TableRow key={txn.id}>
                      <TableCell>{formatDate(txn.transactionDate)}</TableCell>
                      <TableCell>{txn.description}</TableCell>
                      <TableCell>{txn.referenceNo || "-"}</TableCell>
                      <TableCell className="text-right">
                        {txn.type === "debit" ? formatCurrency(Number(txn.amount)) : ""}
                      </TableCell>
                      <TableCell className="text-right">
                        {txn.type === "credit" ? formatCurrency(Number(txn.amount)) : ""}
                      </TableCell>
                      <TableCell>
                        <Badge className={txn.isReconciled ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"}>
                          {txn.isReconciled ? "Reconciled" : "Pending"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Bank Account</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete the bank account "{accountToDelete?.name}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 mt-4">
            <Button
              variant="outline"
              onClick={() => {
                setDeleteConfirmOpen(false)
                setAccountToDelete(null)
              }}
              disabled={deletingAccount !== null}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteAccount}
              disabled={deletingAccount !== null}
            >
              {deletingAccount ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Plan Warning Dialog */}
      <PlanWarningDialog
        open={isPlanWarningOpen}
        onOpenChange={setIsPlanWarningOpen}
        feature={FeatureModule.ACCOUNTS}
        action="create bank accounts"
      />
    </div>
  )
}
