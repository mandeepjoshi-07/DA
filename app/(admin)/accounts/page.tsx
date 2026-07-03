"use client"

import { useState } from "react"
import { Search, Plus, Filter, Download, FileText, CreditCard, TrendingUp, TrendingDown } from "lucide-react"

export default function AccountsPage() {
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedFilter, setSelectedFilter] = useState("all")

  return (
    <div className="flex flex-col h-full w-full relative -m-6">
      {/* Header */}
      <div className="px-4 py-3 border-b bg-white flex-shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg md:text-xl font-semibold">Accounts</h1>
            <p className="text-xs md:text-sm text-gray-600">Manage your accounts and financial records.</p>
          </div>
          <div className="flex items-center gap-2">
            <button className="px-3 py-2 text-sm border rounded-lg hover:bg-gray-50 flex items-center gap-2">
              <Filter className="h-4 w-4" />
              Filter
            </button>
            <button className="px-3 py-2 text-sm border rounded-lg hover:bg-gray-50 flex items-center gap-2">
              <Download className="h-4 w-4" />
              Export
            </button>
            <button className="px-3 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2">
              <Plus className="h-4 w-4" />
              New Account
            </button>
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="px-4 py-3 border-b bg-white flex-shrink-0">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search accounts, transactions, or invoices..."
            className="w-full pl-10 pr-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Stats Cards */}
      <div className="px-4 py-4 border-b bg-gray-50">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-lg p-4 border shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 mb-1">Total Balance</p>
                <p className="text-xl font-semibold">$0.00</p>
              </div>
              <CreditCard className="h-8 w-8 text-blue-500" />
            </div>
          </div>
          <div className="bg-white rounded-lg p-4 border shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 mb-1">Income</p>
                <p className="text-xl font-semibold text-green-600">$0.00</p>
              </div>
              <TrendingUp className="h-8 w-8 text-green-500" />
            </div>
          </div>
          <div className="bg-white rounded-lg p-4 border shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 mb-1">Expenses</p>
                <p className="text-xl font-semibold text-red-600">$0.00</p>
              </div>
              <TrendingDown className="h-8 w-8 text-red-500" />
            </div>
          </div>
          <div className="bg-white rounded-lg p-4 border shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 mb-1">Transactions</p>
                <p className="text-xl font-semibold">0</p>
              </div>
              <FileText className="h-8 w-8 text-gray-500" />
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto px-4 py-4 min-h-0">
        <div className="bg-white rounded-lg border shadow-sm">
          <div className="p-6">
            <div className="text-center py-12">
              <FileText className="h-16 w-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-700 mb-2">No accounts found</h3>
              <p className="text-sm text-gray-500 mb-4">
                Get started by creating your first account or importing existing data.
              </p>
              <button className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium">
                Create Account
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Coming Soon Modal - Non-dismissible, always visible */}
      <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/50 pointer-events-auto">
        <div className="bg-white rounded-lg shadow-lg p-6 max-w-md w-full mx-4 sm:max-w-[425px]">
          <div className="space-y-4">
            <h2 className="text-xl font-semibold">Coming Soon</h2>
            <p className="text-sm text-gray-600">
              The Accounts feature is currently under development and will be available soon. We're working hard to bring you comprehensive account management and financial tracking capabilities. Stay tuned for updates!
            </p>
          </div>
        </div>
      </div>

      {/* Overlay to disable background interactions */}
      <div className="absolute inset-0 z-40 pointer-events-auto" />
    </div>
  )
}

