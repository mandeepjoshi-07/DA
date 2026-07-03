"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Eye, Download, Filter, Search } from "lucide-react"
import { format } from "date-fns"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { DatePicker } from "@/components/ui/date-picker"

const strToDate = (s: string | null | undefined) => s ? new Date(s + "T12:00:00") : undefined
const dateToStr = (d: Date | undefined) => d ? d.toISOString().split("T")[0] : ""

interface Transaction {
  id: string
  companyId: string
  amount: number
  currency: string
  status: string
  paymentId: string | null
  orderId: string | null
  subscriptionPlan: string
  billingCycle: string
  startDate: Date
  endDate: Date | null
  paymentMethod: string | null
  createdAt: Date
  updatedAt: Date
  company: {
    name: string
    email: string
  }
}

export default function TransactionsPage() {
  const { formatDate } = useFormatting()
  const { getDatePlaceholder } = usePreferences()
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filters, setFilters] = useState({
    status: "",
    plan: "",
    search: "",
    startDate: "",
    endDate: ""
  })

  useEffect(() => {
    fetchTransactions()
  }, [])

  const fetchTransactions = async () => {
    try {
      setLoading(true)
      const queryParams = new URLSearchParams()
      
      Object.entries(filters).forEach(([key, value]) => {
        if (value) queryParams.append(key, value)
      })

      const response = await fetch(`/api/admin/transactions?${queryParams.toString()}`)
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to fetch transactions")
      }

      setTransactions(data.transactions || [])
    } catch (error) {
      console.error("Error fetching transactions:", error)
      setError(error instanceof Error ? error.message : "Failed to fetch transactions")
    } finally {
      setLoading(false)
    }
  }

  const handleFilterChange = (key: string, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value }))
  }

  const applyFilters = () => {
    fetchTransactions()
  }

  const clearFilters = () => {
    setFilters({
      status: "",
      plan: "",
      search: "",
      startDate: "",
      endDate: ""
    })
  }

  const exportTransactions = async () => {
    try {
      const response = await fetch("/api/admin/transactions/export")
      const blob = await response.blob()
      
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `transactions_${format(new Date(), "yyyy-MM-dd")}.csv`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (error) {
      console.error("Error exporting transactions:", error)
    }
  }

  const getStatusBadge = (status: string) => {
    const variants: { [key: string]: "default" | "secondary" | "destructive" | "outline" } = {
      initiated: "outline",
      completed: "default",
      failed: "destructive"
    }
    
    return (
      <Badge variant={variants[status] || "secondary"}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </Badge>
    )
  }

  const getPlanBadge = (plan: string) => {
    const colors: { [key: string]: string } = {
      Professional: "bg-blue-100 text-blue-800",
      Enterprise: "bg-purple-100 text-purple-800",
      Starter: "bg-green-100 text-green-800"
    }
    
    return (
      <Badge className={colors[plan] || "bg-gray-100 text-gray-800"}>
        {plan}
      </Badge>
    )
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading transactions...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-7xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Transaction Management</span>
              <Button onClick={exportTransactions} variant="outline">
                <Download className="h-4 w-4 mr-2" />
                Export CSV
              </Button>
            </CardTitle>
            <CardDescription>
              View and manage all subscription payments
            </CardDescription>
          </CardHeader>
          
          <CardContent>
            {/* Filters */}
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
              <div>
                <Label htmlFor="search">Search</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    id="search"
                    placeholder="Company name, email..."
                    value={filters.search}
                    onChange={(e) => handleFilterChange("search", e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
              
              <div>
                <Label htmlFor="status">Status</Label>
                <select 
                  value={filters.status} 
                  onChange={(e) => handleFilterChange("status", e.target.value)}
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="">All statuses</option>
                  <option value="initiated">Initiated</option>
                  <option value="completed">Completed</option>
                  <option value="failed">Failed</option>
                </select>
              </div>
              
              <div>
                <Label htmlFor="plan">Plan</Label>
                <select 
                  value={filters.plan} 
                  onChange={(e) => handleFilterChange("plan", e.target.value)}
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="">All plans</option>
                  <option value="Professional">Professional</option>
                  <option value="Enterprise">Enterprise</option>
                  <option value="Starter">Starter</option>
                </select>
              </div>
              
              <div>
                <Label htmlFor="startDate">Start Date</Label>
                <DatePicker
                  value={strToDate(filters.startDate)}
                  onChange={(d) => handleFilterChange("startDate", dateToStr(d))}
                />
              </div>
              
              <div>
                <Label htmlFor="endDate">End Date</Label>
                <DatePicker
                  value={strToDate(filters.endDate)}
                  onChange={(d) => handleFilterChange("endDate", dateToStr(d))}
                  disabled={filters.startDate ? (date) => {
                    const start = new Date(filters.startDate + "T00:00:00")
                    return date < start
                  } : undefined}
                />
              </div>
              
              <div className="flex items-end gap-2">
                <Button onClick={applyFilters} className="flex-1">
                  <Filter className="h-4 w-4 mr-2" />
                  Apply
                </Button>
                <Button onClick={clearFilters} variant="outline">
                  Clear
                </Button>
              </div>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-md p-4 mb-6">
                <p className="text-red-800">{error}</p>
              </div>
            )}

            {/* Transactions Table */}
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Company</TableHead>
                    <TableHead>Plan</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Payment Method</TableHead>
                    <TableHead>Billing Cycle</TableHead>
                    <TableHead>Start Date</TableHead>
                    <TableHead>End Date</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transactions.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={10} className="text-center py-8 text-gray-500">
                        No transactions found
                      </TableCell>
                    </TableRow>
                  ) : (
                    transactions.map((transaction) => (
                      <TableRow key={transaction.id}>
                        <TableCell>
                          <div>
                            <div className="font-medium">{transaction.company.name}</div>
                            <div className="text-sm text-gray-500">{transaction.company.email}</div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {getPlanBadge(transaction.subscriptionPlan)}
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">
                            {transaction.currency} {transaction.amount.toLocaleString()}
                          </div>
                        </TableCell>
                        <TableCell>
                          {getStatusBadge(transaction.status)}
                        </TableCell>
                        <TableCell>
                          {transaction.paymentMethod || "-"}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {transaction.billingCycle}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {formatDate(new Date(transaction.startDate))}
                        </TableCell>
                        <TableCell>
                          {transaction.endDate
                            ? formatDate(new Date(transaction.endDate))
                            : "-"
                          }
                        </TableCell>
                        <TableCell>
                          {formatDate(new Date(transaction.createdAt))}
                        </TableCell>
                        <TableCell>
                          <Button variant="ghost" size="sm">
                            <Eye className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
