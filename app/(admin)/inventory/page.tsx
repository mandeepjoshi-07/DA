"use client"

import { DialogFooter } from "@/components/ui/dialog"

import React, { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import {
  Download,
  Edit,
  Eye,
  Filter,
  MoreHorizontal,
  Package,
  Search,
  Thermometer,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Loader2,
  Info,
} from "lucide-react"
import { ScrollableTable } from "@/components/ui/scrollable-table"
import { toast } from "sonner"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { useRouter } from "next/navigation"
import api from "@/lib/axios"

interface InventoryItem {
  id: string
  name: string
  description?: string
  sku?: string
  category: string
  unit: string
  brand?: string
  model?: string
  specifications?: string
  quantity: number
  minStock: number
  blockQty?: number
  unitPrice?: number
  capacity?: number
  location?: string
  status: string
  supplier?: {
    id: string
    name: string
  }
  suppliers?: Array<{
    id: string
    name: string
    quantity: number
    blockQty: number
    inventoryId: string
  }>
  supplierId?: string
  inventoryItemId?: string
  inventoryItem?: {
    id: string
    name: string
    category: string
    unit: string
  }
  serialNumbers?: Array<{
    id: string
    serialNumber: string
    isBlocked?: boolean
  }>
  serialNumbersCount?: number
  latestPrice?: number
  latestPriceDate?: string | null
  priceHistory?: Array<{
    id: string
    price: number
    receivedDate: string
    createdAt: string
  }>
  createdAt: string
  updatedAt: string
}

interface Supplier {
  id: string
  name: string
  category?: string
}

const COUNTABLE_UNITS = new Set(["piece", "pieces", "pcs", "pc", "nos", "no.", "unit", "units", "each", "set", "sets", "box", "boxes", "roll", "rolls", "bag", "bags", "bundle", "bundles"])

function formatQty(qty: number, unit: string): string {
  const u = (unit || "").toLowerCase().trim()
  const isCountable = COUNTABLE_UNITS.has(u) || u === ""
  return isCountable ? String(Math.round(qty)) : String(qty)
}

interface PaginationData {
  page: number
  limit: number
  totalCount: number
  totalPages: number
  hasNext: boolean
  hasPrev: boolean
}

export default function InventoryPage() {
  const router = useRouter()
  const { formatCurrency, formatIndianCurrency, preferences, formatDate } = useFormatting()
  const [activeTab, setActiveTab] = useState("ac-systems")
  const [acSystems, setAcSystems] = useState<InventoryItem[]>([])
  const [otherItems, setOtherItems] = useState<InventoryItem[]>([])
  const [acPagination, setAcPagination] = useState<PaginationData | null>(null)
  const [otherPagination, setOtherPagination] = useState<PaginationData | null>(null)
  const [loading, setLoading] = useState(false)
  const [searchLoading, setSearchLoading] = useState(false)
  const [initialLoading, setInitialLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [suppliersLoading, setSuppliersLoading] = useState(true)
  const [suppliersError, setSuppliersError] = useState<string | null>(null)

  // Dialog states for row actions
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isRestockDialogOpen, setIsRestockDialogOpen] = useState(false)

  // Sorting states
  const [sortField, setSortField] = useState<keyof InventoryItem | null>(null)
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc")
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)

  // Selected item states
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null) as any;
  const [editingItem, setEditingItem] = useState<Partial<InventoryItem>>({})
  const [restockQuantity, setRestockQuantity] = useState(0)


  // AC Systems filters
  const [acSearchTerm, setAcSearchTerm] = useState("")
  const [acFilters, setAcFilters] = useState({
    category: "all",
    supplier: "all",
    status: "all",
    priceMin: "",
    priceMax: "",
  })
  const [acPage, setAcPage] = useState(1)
  const [acItemsPerPage, setAcItemsPerPage] = useState(10)
  // Other Items filters
  const [otherSearchTerm, setOtherSearchTerm] = useState("")
  const [otherFilters, setOtherFilters] = useState({
    category: "all",
    supplier: "all",
    status: "all",
    priceMin: "",
    priceMax: "",
  })
  const [otherPage, setOtherPage] = useState(1)
  const [otherItemsPerPage, setOtherItemsPerPage] = useState(10)

  // On-site quantities for Returnable items { inventoryId -> onSiteQty }
  const [onSiteMap, setOnSiteMap] = useState<Record<string, number>>({})

  const fetchOnSiteQty = async () => {
    try {
      const res = await api.get("/api/stock-return/on-site")
      if (res.data.success) setOnSiteMap(res.data.data)
    } catch { /* silently ignore */ }
  }

  const fetchSuppliers = async () => {
    setSuppliersLoading(true)
    setSuppliersError(null)
    try {
      const response = await api.get("/api/suppliers/dropdown")
      if (response.data.success) {
        setSuppliers(response.data.data)
      } else {
        const errorMsg = response.data.error || "Failed to fetch suppliers"
        setSuppliersError(errorMsg)
        toast.error(errorMsg)
      }
    } catch (error) {
      const errorMsg = "Failed to fetch suppliers"
      setSuppliersError(errorMsg)
      toast.error(errorMsg)
    } finally {
      setSuppliersLoading(false)
    }
  }

  const fetchInventoryData = async (tab: string, page = 1, filters: any = {}, search = "", limit?: number) => {
    if (page === 1) {
      setLoading(true)
    }
    setError(null)

    const itemsPerPage = limit || (tab === "ac-systems" ? acItemsPerPage : otherItemsPerPage)

    try {
      const params = new URLSearchParams({
        tab,
        page: page.toString(),
        limit: itemsPerPage.toString(),
      })

      if (search && search.trim()) params.append("search", search.trim())
      if (filters.category && filters.category !== "all") params.append("category", filters.category)
      if (filters.supplier && filters.supplier !== "all") params.append("supplierId", filters.supplier)
      if (filters.status && filters.status !== "all") params.append("status", filters.status)
      if (filters.priceMin && `${filters.priceMin}`.trim() !== "") params.append("priceMin", `${filters.priceMin}`.trim())
      if (filters.priceMax && `${filters.priceMax}`.trim() !== "") params.append("priceMax", `${filters.priceMax}`.trim())

      console.log("Fetching inventory data:", {
        tab,
        page,
        search: search.trim(),
        filters,
        url: `/api/inventory/stock?${params}`
      })

      // Use the new inventory stock API endpoint
      const response = await api.get(`/api/inventory/stock?${params}`)
      const data = response.data

      console.log("Inventory Stock API response:", data)

      if (data.success) {
        if (tab === "ac-systems") {
          setAcSystems(data.data.items)
          setAcPagination(data.data.pagination)
        } else {
          setOtherItems(data.data.items)
          setOtherPagination(data.data.pagination)
        }
      } else {
        setError(data.error || "Failed to fetch inventory data")
        toast.error(data.error || "Failed to fetch inventory data")
      }
    } catch (error) {
      console.error("Error fetching inventory:", error)
      setError("Failed to fetch inventory data")
      toast.error("Failed to fetch inventory data")
    } finally {
      setLoading(false)
      setInitialLoading(false)
    }
  }

  // Sorting functions
  const handleSort = (field: keyof InventoryItem) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc")
    } else {
      setSortField(field)
      setSortDirection("asc")
    }
  }


  // Sort inventory items
  const sortedAcSystems = React.useMemo(() => {
    if (!sortField) return acSystems

    return [...acSystems].sort((a, b) => {
      let aValue: any = a[sortField]
      let bValue: any = b[sortField]

      // Handle different data types
      if (sortField === "quantity" || sortField === "minStock" || sortField === "unitPrice" || sortField === "capacity") {
        aValue = aValue || 0
        bValue = bValue || 0
      } else if (sortField === "supplier") {
        aValue = a.supplier?.name || ""
        bValue = b.supplier?.name || ""
      } else {
        // String fields
        aValue = (aValue || "").toString().toLowerCase()
        bValue = (bValue || "").toString().toLowerCase()
      }

      if (aValue < bValue) return sortDirection === "asc" ? -1 : 1
      if (aValue > bValue) return sortDirection === "asc" ? 1 : -1
      return 0
    })
  }, [acSystems, sortField, sortDirection])

  const sortedOtherItems = React.useMemo(() => {
    if (!sortField) return otherItems

    return [...otherItems].sort((a, b) => {
      let aValue: any = a[sortField]
      let bValue: any = b[sortField]

      // Handle different data types
      if (sortField === "quantity" || sortField === "minStock" || sortField === "unitPrice" || sortField === "capacity") {
        aValue = aValue || 0
        bValue = bValue || 0
      } else if (sortField === "supplier") {
        aValue = a.supplier?.name || ""
        bValue = b.supplier?.name || ""
      } else {
        // String fields
        aValue = (aValue || "").toString().toLowerCase()
        bValue = (bValue || "").toString().toLowerCase()
      }

      if (aValue < bValue) return sortDirection === "asc" ? -1 : 1
      if (aValue > bValue) return sortDirection === "asc" ? 1 : -1
      return 0
    })
  }, [otherItems, sortField, sortDirection])

  // Refs must be declared before the effects that use them
  const initialLoadDoneRef = React.useRef(false)
  const acSearchIsFirstRun = React.useRef(true)
  const otherSearchIsFirstRun = React.useRef(true)
  const prevActiveTab = React.useRef(activeTab)

  // Initial data loading for both tabs — runs once on mount
  useEffect(() => {
    const loadInitialData = async () => {
      setInitialLoading(true)
      await Promise.all([
        fetchInventoryData("ac-systems", 1, acFilters, ""),
        fetchInventoryData("other-items", 1, otherFilters, ""),
        fetchSuppliers(),
        fetchOnSiteQty(),
      ])
      initialLoadDoneRef.current = true
    }
    loadInitialData()
  }, [])

  // Handle tab change — only re-fetch when user actually switches tabs, not on mount
  useEffect(() => {
    if (prevActiveTab.current === activeTab) return
    prevActiveTab.current = activeTab
    if (!initialLoadDoneRef.current) return
    if (activeTab === "ac-systems" && acSystems.length === 0) {
      fetchInventoryData("ac-systems", 1, acFilters, acSearchTerm)
    } else if (activeTab === "other-items" && otherItems.length === 0) {
      fetchInventoryData("other-items", 1, otherFilters, otherSearchTerm)
    }
  }, [activeTab])

  // Debounced search for AC Systems — skip on initial mount
  useEffect(() => {
    if (acSearchIsFirstRun.current) {
      acSearchIsFirstRun.current = false
      return
    }
    const timeoutId = setTimeout(() => {
      if (activeTab === "ac-systems" && acSearchTerm.trim()) {
        setSearchLoading(true)
        setAcPage(1)
        fetchInventoryData("ac-systems", 1, acFilters, acSearchTerm).finally(() => {
          setSearchLoading(false)
        })
      } else if (activeTab === "ac-systems" && !acSearchTerm.trim()) {
        setAcPage(1)
        fetchInventoryData("ac-systems", 1, acFilters, "")
      }
    }, 1000)
    return () => clearTimeout(timeoutId)
  }, [acSearchTerm, acFilters])

  // Debounced search for Other Items — skip on initial mount
  useEffect(() => {
    if (otherSearchIsFirstRun.current) {
      otherSearchIsFirstRun.current = false
      return
    }
    const timeoutId = setTimeout(() => {
      if (activeTab === "other-items" && otherSearchTerm.trim()) {
        setSearchLoading(true)
        setOtherPage(1)
        fetchInventoryData("other-items", 1, otherFilters, otherSearchTerm).finally(() => {
          setSearchLoading(false)
        })
      } else if (activeTab === "other-items" && !otherSearchTerm.trim()) {
        setOtherPage(1)
        fetchInventoryData("other-items", 1, otherFilters, "")
      }
    }, 500)
    return () => clearTimeout(timeoutId)
  }, [otherSearchTerm, otherFilters])

  const handleAcPageChange = (newPage: number) => {
    setAcPage(newPage)
    fetchInventoryData("ac-systems", newPage, acFilters, acSearchTerm, acItemsPerPage)
  }

  const handleOtherPageChange = (newPage: number) => {
    setOtherPage(newPage)
    fetchInventoryData("other-items", newPage, otherFilters, otherSearchTerm, otherItemsPerPage)
  }


  const getItemStatusColor = (status: string): string => {
    switch (status) {
      case "active": return "bg-green-100 text-green-800"
      case "inactive": return "bg-gray-100 text-gray-800"
      case "discontinued": return "bg-red-100 text-red-800"
      default: return "bg-gray-100 text-gray-800"
    }
  }

  const getStockBadge = (stock: number, minStock: number) => {
    if (stock === 0) {
      return <Badge variant="destructive">Out of Stock</Badge>
    } else if (stock <= minStock) {
      return <Badge variant="destructive">Low Stock</Badge>
    } else if (stock <= minStock * 2) {
      return <Badge variant="outline">Good</Badge>
    } else {
      return (
        <Badge variant="default" className="bg-green-100 text-green-800">
          Good
        </Badge>
      )
    }
  }

  // Action handlers
  const handleEditItem = (item: InventoryItem) => {
    setSelectedItem(item)
    setEditingItem(item)
    setIsEditDialogOpen(true)
  }

  const handleRestock = (item: InventoryItem) => {
    setSelectedItem(item)
    setRestockQuantity(0)
    setIsRestockDialogOpen(true)
  }

  const handleViewDetails = (item: InventoryItem) => {
    router.push(`/inventory/${item.id}`)
  }

  const handleDelete = (item: InventoryItem) => {
    setSelectedItem(item)
    setIsDeleteDialogOpen(true)
  }


  const clearAcFilters = () => {
    setAcFilters({
      category: "all",
      supplier: "all",
      status: "all",
      priceMin: "",
      priceMax: "",
    })
    setAcSearchTerm("")
    // search effect will fire and re-fetch automatically
  }

  const clearOtherFilters = () => {
    setOtherFilters({
      category: "all",
      supplier: "all",
      status: "all",
      priceMin: "",
      priceMax: "",
    })
    setOtherSearchTerm("")
    // search effect will fire and re-fetch automatically
  }

  const getActiveAcFiltersCount = () => {
    let count = 0
    if (acSearchTerm) count++
    Object.values(acFilters).forEach((value) => {
      if (value && value !== "all") count++
    })
    return count
  }

  const getActiveOtherFiltersCount = () => {
    let count = 0
    if (otherSearchTerm) count++
    Object.entries(otherFilters).forEach(([key, value]) => {
      if (value && value !== "all" && value !== "") count++
    })
    return count
  }

  const handleTabChange = (value: string) => {
    setActiveTab(value)
  }

  // Show loading state for initial load
  if (initialLoading || suppliersLoading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center flex-wrap gap-2">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Inventory Management</h1>
            <p className="text-muted-foreground">
              View and manage your current inventory. Items are automatically added through the receiving process.
            </p>
          </div>
        </div>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto mb-4"></div>
            <p className="text-muted-foreground">
              {initialLoading ? "Loading inventory data..." : "Loading suppliers..."}
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 py-6 px-4">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold tracking-tight">Inventory Management</h1>
            <PageInfoTooltip pageKey="inventory" />
          </div>
          <p className="text-muted-foreground">
            View and manage your current inventory. Items are automatically added through the receiving process.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {/* <Button
            variant="outline"
            onClick={() => {
              if (activeTab === "ac-systems") {
                fetchInventoryData("ac-systems", 1, acFilters, acSearchTerm)
              } else {
                fetchInventoryData("other-items", 1, otherFilters, otherSearchTerm)
              }
            }}
            disabled={loading || searchLoading}
          >
            <div className={`h-4 w-4 mr-2 ${loading || searchLoading ? 'animate-spin' : ''}`}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
                <path d="M21 3v5h-5" />
                <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
                <path d="M3 21v-5h5" />
              </svg>
            </div>
            Refresh
          </Button> */}
          {/* <Button
            variant="outline"
            onClick={fetchSuppliers}
            disabled={suppliersLoading}
          >
            <div className={`h-4 w-4 mr-2 ${suppliersLoading ? 'animate-spin' : ''}`}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
                <path d="M21 3v5h-5" />
                <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
                <path d="M3 21v-5h5" />
              </svg>
            </div>
            Refresh Suppliers
          </Button> */}
          <Button variant="outline" onClick={async () => {
            const params = new URLSearchParams()
            params.set('tab', activeTab)
            if (activeTab === 'ac-systems') {
              if (acFilters.category && acFilters.category !== 'all') params.set('category', acFilters.category)
              if (acFilters.supplier && acFilters.supplier !== 'all') params.set('supplierId', acFilters.supplier)
              if (acFilters.status && acFilters.status !== 'all') params.set('status', acFilters.status)
              if (acFilters.priceMin && acFilters.priceMin.trim() !== '') params.set('priceMin', acFilters.priceMin.trim())
              if (acFilters.priceMax && acFilters.priceMax.trim() !== '') params.set('priceMax', acFilters.priceMax.trim())
              if (acSearchTerm && acSearchTerm.trim()) params.set('search', acSearchTerm.trim())
            } else {
              if (otherFilters.category && otherFilters.category !== 'all') params.set('category', otherFilters.category)
              if (otherFilters.supplier && otherFilters.supplier !== 'all') params.set('supplierId', otherFilters.supplier)
              if (otherFilters.status && otherFilters.status !== 'all') params.set('status', otherFilters.status)
              if (otherFilters.priceMin && `${otherFilters.priceMin}`.trim() !== '') params.set('priceMin', `${otherFilters.priceMin}`.trim())
              if (otherFilters.priceMax && `${otherFilters.priceMax}`.trim() !== '') params.set('priceMax', `${otherFilters.priceMax}`.trim())
              if (otherSearchTerm && otherSearchTerm.trim()) params.set('search', otherSearchTerm.trim())
            }
            try {
              const res = await fetch(`/api/inventory/export?${params.toString()}`, {
                method: 'GET',
                headers: { 'Accept': 'text/csv' },
              })
              if (!res.ok) {
                throw new Error('Export failed')
              }
              const blob = await res.blob()
              const url = window.URL.createObjectURL(blob)
              const a = document.createElement('a')
              a.href = url
              a.download = `inventory-${activeTab}.csv`
              document.body.appendChild(a)
              a.click()
              a.remove()
              window.URL.revokeObjectURL(url)
            } catch (e) {
              toast.error('Unable to export CSV right now.')
            }
          }}>
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-4">
        <TabsList
          className="grid w-full h-auto grid-cols-2 gap-2 overflow-x-hidden"
        >
          <TabsTrigger
            value="ac-systems"
            className="flex items-center gap-2 justify-center text-sm sm:text-base px-2 sm:px-4"
          >
            <Thermometer className="h-4 w-4 shrink-0" />
            <span className="truncate">
              AC/VRF/VRV Systems ({acPagination?.totalCount || 0})
            </span>
          </TabsTrigger>

          <TabsTrigger
            value="other-items"
            className="flex items-center gap-2 justify-center text-sm sm:text-base px-2 sm:px-4"
          >
            <Package className="h-4 w-4 shrink-0" />
            <span className="truncate">
              Other Inventory ({otherPagination?.totalCount || 0})
            </span>
          </TabsTrigger>
        </TabsList>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-md p-4">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-red-800">Error loading inventory data</h3>
                <div className="mt-2 text-sm text-red-700">
                  <p>{error}</p>
                </div>
                <div className="mt-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (activeTab === "ac-systems") {
                        fetchInventoryData("ac-systems", 1, acFilters, acSearchTerm)
                      } else {
                        fetchInventoryData("other-items", 1, otherFilters, otherSearchTerm)
                      }
                    }}
                  >
                    Try Again
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {suppliersError && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-yellow-800">Warning: Suppliers not loaded</h3>
                <div className="mt-2 text-sm text-yellow-700">
                  <p>{suppliersError}</p>
                </div>
                <div className="mt-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={fetchSuppliers}
                    disabled={suppliersLoading}
                  >
                    {suppliersLoading ? "Loading..." : "Retry Loading Suppliers"}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        <TabsContent value="ac-systems" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>AC/VRF/VRV Systems</CardTitle>
              <CardDescription>View your air conditioning systems inventory with advanced filtering</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col gap-4 mb-6">
                <div className="flex gap-4">
                  <div className="flex-1">
                    <div className="relative">
                      <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Search by name, make, model, or supplier..."
                        value={acSearchTerm}
                        onChange={(e) => setAcSearchTerm(e.target.value)}
                        className="pl-8"
                        disabled={searchLoading}
                      />
                      {searchLoading && (
                        <div className="absolute right-2 top-2.5">
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-900"></div>
                        </div>
                      )}
                    </div>
                  </div>
                  <select
                    value={acFilters.category}
                    onChange={(e) => setAcFilters((prev) => ({ ...prev, category: e.target.value }))}
                    className="flex h-10 w-48 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="all">All categories</option>
                    <option value="AC Systems">AC Systems</option>
                    <option value="Ductwork">Ductwork</option>
                    <option value="Fittings">Fittings</option>
                    <option value="Insulation">Insulation</option>
                    <option value="Controls">Controls</option>
                    <option value="Refrigerants">Refrigerants</option>
                    <option value="Equipment">Equipment</option>
                    <option value="Tools">Tools</option>
                    <option value="Hardware">Hardware</option>
                  </select>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="flex items-center gap-2 bg-transparent">
                        <Filter className="h-4 w-4" />
                        Advanced Filters
                        {getActiveAcFiltersCount() > 0 && (
                          <Badge variant="secondary" className="ml-1">
                            {getActiveAcFiltersCount()}
                          </Badge>
                        )}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-80" align="end">
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <h4 className="font-medium">Filters</h4>
                          <Button variant="ghost" size="sm" onClick={clearAcFilters}>
                            Clear All
                          </Button>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label>Supplier</Label>
                            <select
                              value={acFilters.supplier}
                              onChange={(e) => setAcFilters((prev) => ({ ...prev, supplier: e.target.value }))}
                              className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <option value="all">All suppliers</option>
                              {suppliersLoading ? (
                                <option value="all" disabled>Loading suppliers...</option>
                              ) : suppliers.length === 0 ? (
                                <option value="none" disabled>No suppliers available</option>
                              ) : (
                                suppliers.map((supplier) => (
                                  <option key={supplier.id} value={supplier.id}>
                                    {supplier.name}
                                  </option>
                                ))
                              )}
                            </select>
                          </div>

                          <div className="space-y-2">
                            <Label>Status</Label>
                            <select
                              value={acFilters.status}
                              onChange={(e) => setAcFilters((prev) => ({ ...prev, status: e.target.value }))}
                              className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <option value="all">All status</option>
                              <option value="active">Active</option>
                              <option value="inactive">Inactive</option>
                              <option value="discontinued">Discontinued</option>
                            </select>
                          </div>
                        </div>

                        <Separator />

                        <div className="space-y-2">
                          <Label>Price Range</Label>
                          <div className="grid grid-cols-2 gap-2">
                            <Input
                              placeholder="Min price"
                              type="number"
                              value={acFilters.priceMin}
                              onChange={(e) => setAcFilters((prev) => ({ ...prev, priceMin: e.target.value }))}
                            />
                            <Input
                              placeholder="Max price"
                              type="number"
                              value={acFilters.priceMax}
                              onChange={(e) => setAcFilters((prev) => ({ ...prev, priceMax: e.target.value }))}
                            />
                          </div>
                        </div>

                      </div>
                    </PopoverContent>
                  </Popover>
                </div>

                {/* Active Filters Display */}
                {/* {getActiveAcFiltersCount() > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {acSearchTerm && (
                      <Badge variant="secondary" className="flex items-center gap-1">
                        Search: {acSearchTerm}
                        <X className="h-3 w-3 cursor-pointer" onClick={() => setAcSearchTerm("")} />
                      </Badge>
                    )}
                    {Object.entries(acFilters).map(([key, value]) => {
                      if (!value || value === "all") return null
                      return (
                        <Badge key={key} variant="secondary" className="flex items-center gap-1">
                          {key}: {value}
                          <X
                            className="h-3 w-3 cursor-pointer"
                            onClick={() => setAcFilters((prev) => ({ ...prev, [key]: "all" }))}
                          />
                        </Badge>
                      )
                    })}
                  </div>
                )} */}
              </div>


              <ScrollableTable>
                <Table className="min-w-[900px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => handleSort("name")}
                      >
                        <div className="flex items-center gap-2">
                          System Details
                          {sortField === "name" ? (
                            sortDirection === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />
                          ) : (
                            <ArrowUpDown className="h-4 w-4 opacity-50" />
                          )}
                        </div>
                      </TableHead>
                      <TableHead
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => handleSort("category")}
                      >
                        <div className="flex items-center gap-2">
                          Type & Capacity
                          {sortField === "category" ? (
                            sortDirection === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />
                          ) : (
                            <ArrowUpDown className="h-4 w-4 opacity-50" />
                          )}
                        </div>
                      </TableHead>
                      <TableHead
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => handleSort("specifications")}
                      >
                        <div className="flex items-center gap-2">
                          Specifications
                          {sortField === "specifications" ? (
                            sortDirection === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />
                          ) : (
                            <ArrowUpDown className="h-4 w-4 opacity-50" />
                          )}
                        </div>
                      </TableHead>
                      <TableHead
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => handleSort("quantity")}
                      >
                        <div className="flex items-center gap-2">
                          Stock Status
                          {sortField === "quantity" ? (
                            sortDirection === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />
                          ) : (
                            <ArrowUpDown className="h-4 w-4 opacity-50" />
                          )}
                        </div>
                      </TableHead>
                      <TableHead
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => handleSort("location")}
                      >
                        <div className="flex items-center gap-2">
                          Location
                          {sortField === "location" ? (
                            sortDirection === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />
                          ) : (
                            <ArrowUpDown className="h-4 w-4 opacity-50" />
                          )}
                        </div>
                      </TableHead>
                      <TableHead>Status</TableHead>
                      {acSystems.some(item => (item.blockQty || 0) > 0) && (
                        <TableHead>Block qty for project</TableHead>
                      )}
                      <TableHead className="w-[70px]">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(loading || searchLoading) ? (
                      <TableRow>
                        <TableCell colSpan={acSystems.some(item => (item.blockQty || 0) > 0) ? 7 : 6} className="text-center py-8">
                          <div className="flex items-center justify-center gap-2">
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-900"></div>
                            {searchLoading ? "Searching..." : "Loading..."}
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : acSystems.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={acSystems.some(item => (item.blockQty || 0) > 0) ? 7 : 6} className="text-center py-8 text-muted-foreground">
                          <Thermometer className="mx-auto h-12 w-12 mb-4 opacity-50" />
                          <h3 className="text-lg font-medium mb-2">
                            {acSearchTerm || Object.values(acFilters).some(v => v !== "all")
                              ? "No AC systems found"
                              : "No AC systems in inventory"
                            }
                          </h3>
                          <p>
                            {acSearchTerm || Object.values(acFilters).some(v => v !== "all")
                              ? "Try adjusting your search criteria or filters."
                              : "AC systems will appear here once they are added to your inventory."
                            }
                          </p>
                        </TableCell>
                      </TableRow>
                    ) : (
                      sortedAcSystems.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell>
                            <div>
                              <div className="font-medium">{item.name}</div>
                              <div className="text-sm text-muted-foreground">
                                {item.brand}  {item.model ? `• ${item.model}` : ""}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {item.suppliers && item.suppliers.length > 1
                                  ? `${item.suppliers.length} suppliers`
                                  : item.supplier?.name || "-"}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div>
                              <div>{item.category}</div>
                              {item.capacity && (
                                <div className="text-sm font-medium mt-1">{item.capacity} {item.unit || "TR"}</div>
                              )}
                              <div className="text-sm mt-1">{item.specifications}</div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <div className="text-sm">{item.description}</div>
                              {item.sku && <div className="text-xs text-muted-foreground">SKU: {item.sku}</div>}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <div className="text-sm font-medium">
                                {item.capacity && item.unit !== "TR"
                                  ? `${formatQty(item.quantity * item.capacity, item.unit)} ${item.unit}`
                                  : `${formatQty(item.quantity, item.unit)} ${item.unit}`}
                              </div>
                              {item.capacity && item.unit !== "TR" && (
                                <div className="text-xs text-muted-foreground">{Math.round(item.quantity)} pcs</div>
                              )}
                              {getStockBadge(item.quantity, item.minStock)}
                              {item.serialNumbersCount !== undefined && item.serialNumbersCount > 0 && (
                                <div className="text-xs text-muted-foreground mt-1">
                                  {item.serialNumbersCount} serial{item.serialNumbersCount > 1 ? 's' : ''}
                                </div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm">{item.location || "-"}</div>
                          </TableCell>
                          <TableCell>
                            <Badge className={getItemStatusColor(item.status)}>
                              {item.status ? item.status.charAt(0).toUpperCase() + item.status.slice(1) : "Active"}
                            </Badge>
                          </TableCell>
                          {acSystems.some(i => (i.blockQty || 0) > 0) && (
                            <TableCell>
                              {(item.blockQty || 0) > 0 ? (
                                <div className="text-sm font-medium">
                                  {formatQty(item.blockQty, item.unit)} {item.unit}
                                </div>
                              ) : (
                                <div className="text-sm text-muted-foreground">-</div>
                              )}
                            </TableCell>
                          )}
                          <TableCell>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" className="h-8 w-8 p-0">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                {/* <DropdownMenuItem onClick={() => handleEditItem(item)}>
                                  <Edit className="mr-2 h-4 w-4" />
                                  Edit
                                </DropdownMenuItem> */}

                                <DropdownMenuItem onClick={() => handleViewDetails(item)}>
                                  <Eye className="mr-2 h-4 w-4" />
                                  View Details
                                </DropdownMenuItem>
                                {/* <DropdownMenuItem className="text-red-600" onClick={() => handleDelete(item)}>
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  Delete
                                </DropdownMenuItem> */}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </ScrollableTable>

              {acPagination && acPagination.totalPages > 1 && (
                <div className="flex items-center justify-between mt-6">
                  <div className="text-sm text-muted-foreground">
                    Showing {(acPagination.page - 1) * acPagination.limit + 1} to{" "}
                    {Math.min(acPagination.page * acPagination.limit, acPagination.totalCount)} of{" "}
                    {acPagination.totalCount} results
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleAcPageChange(acPage - 1)}
                      disabled={!acPagination.hasPrev}
                    >
                      Previous
                    </Button>
                    <span className="text-sm">
                      Page {acPagination.page} of {acPagination.totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleAcPageChange(acPage + 1)}
                      disabled={!acPagination.hasNext}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="other-items" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Other Inventory Items</CardTitle>
              <CardDescription>View ductwork, fittings, equipment, and other HVAC components</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col gap-4 mb-6">
                <div className="flex gap-4">
                  <div className="flex-1">
                    <div className="relative">
                      <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Search by name, category, or supplier..."
                        value={otherSearchTerm}
                        onChange={(e) => setOtherSearchTerm(e.target.value)}
                        className="pl-8"
                        disabled={searchLoading}
                      />
                      {searchLoading && (
                        <div className="absolute right-2 top-2.5">
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-900"></div>
                        </div>
                      )}
                    </div>
                  </div>
                  <select
                    value={otherFilters.category}
                    onChange={(e) => setOtherFilters((prev) => ({ ...prev, category: e.target.value }))}
                    className="flex h-10 w-48 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="all">All categories</option>
                    <option value="AC Systems">AC Systems</option>
                    <option value="Ductwork">Ductwork</option>
                    <option value="Fittings">Fittings</option>
                    <option value="Insulation">Insulation</option>
                    <option value="Controls">Controls</option>
                    <option value="Refrigerants">Refrigerants</option>
                    <option value="Equipment">Equipment</option>
                    <option value="Tools">Tools</option>
                    <option value="Hardware">Hardware</option>
                  </select>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="flex items-center gap-2 bg-transparent">
                        <Filter className="h-4 w-4" />
                        Advanced Filters
                        {getActiveOtherFiltersCount() > 0 && (
                          <Badge variant="secondary" className="ml-1">
                            {getActiveOtherFiltersCount()}
                          </Badge>
                        )}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-80" align="end">
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <h4 className="font-medium">Advanced Filters</h4>
                          <Button variant="ghost" size="sm" onClick={clearOtherFilters}>
                            Clear All
                          </Button>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label>Supplier</Label>
                            <select
                              value={otherFilters.supplier}
                              onChange={(e) => setOtherFilters((prev) => ({ ...prev, supplier: e.target.value }))}
                              className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <option value="all">All suppliers</option>
                              {suppliersLoading ? (
                                <option value="none" disabled>Loading suppliers...</option>
                              ) : suppliers.length === 0 ? (
                                <option value="none" disabled>No suppliers available</option>
                              ) : (
                                suppliers.map((supplier) => (
                                  <option key={supplier.id} value={supplier.id}>
                                    {supplier.name}
                                  </option>
                                ))
                              )}
                            </select>
                          </div>

                          <div className="space-y-2">
                            <Label>Status</Label>
                            <select
                              value={otherFilters.status}
                              onChange={(e) => setOtherFilters((prev) => ({ ...prev, status: e.target.value }))}
                              className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <option value="all">All status</option>
                              <option value="active">Active</option>
                              <option value="inactive">Inactive</option>
                              <option value="discontinued">Discontinued</option>
                            </select>
                          </div>
                        </div>

                        <Separator />

                        <div className="space-y-2">
                          <Label>Price Range</Label>
                          <div className="grid grid-cols-2 gap-2">
                            <Input
                              placeholder="Min price"
                              type="number"
                              value={otherFilters.priceMin}
                              onChange={(e) => setOtherFilters((prev) => ({ ...prev, priceMin: e.target.value }))}
                            />
                            <Input
                              placeholder="Max price"
                              type="number"
                              value={otherFilters.priceMax}
                              onChange={(e) => setOtherFilters((prev) => ({ ...prev, priceMax: e.target.value }))}
                            />
                          </div>
                        </div>

                      </div>
                    </PopoverContent>
                  </Popover>
                </div>

                {/* Active Filters Display */}
                {getActiveOtherFiltersCount() > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {otherSearchTerm && (
                      <Badge variant="secondary" className="flex items-center gap-1">
                        Search: {otherSearchTerm}
                        <X className="h-3 w-3 cursor-pointer" onClick={() => setOtherSearchTerm("")} />
                      </Badge>
                    )}
                    {Object.entries(otherFilters).map(([key, value]) => {
                      if (!value || value === "all") return null
                      return (
                        <Badge key={key} variant="secondary" className="flex items-center gap-1">
                          {key}: {value}
                          <X
                            className="h-3 w-3 cursor-pointer"
                            onClick={() =>
                              setOtherFilters((prev) => ({
                                ...prev,
                                [key]: key === "priceMin" || key === "priceMax" ? "" : "all",
                              }))
                            }
                          />
                        </Badge>
                      )
                    })}
                  </div>
                )}
              </div>


              <ScrollableTable>
                <Table className="min-w-[900px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => handleSort("name")}
                      >
                        <div className="flex items-center gap-2">
                          Item Details
                          {sortField === "name" ? (
                            sortDirection === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />
                          ) : (
                            <ArrowUpDown className="h-4 w-4 opacity-50" />
                          )}
                        </div>
                      </TableHead>
                      <TableHead
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => handleSort("category")}
                      >
                        <div className="flex items-center gap-2">
                          Category
                          {sortField === "category" ? (
                            sortDirection === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />
                          ) : (
                            <ArrowUpDown className="h-4 w-4 opacity-50" />
                          )}
                        </div>
                      </TableHead>
                      <TableHead
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => handleSort("supplier")}
                      >
                        <div className="flex items-center gap-2">
                          Supplier
                          {sortField === "supplier" ? (
                            sortDirection === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />
                          ) : (
                            <ArrowUpDown className="h-4 w-4 opacity-50" />
                          )}
                        </div>
                      </TableHead>
                      <TableHead
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => handleSort("quantity")}
                      >
                        <div className="flex items-center gap-2">
                          Stock Status
                          {sortField === "quantity" ? (
                            sortDirection === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />
                          ) : (
                            <ArrowUpDown className="h-4 w-4 opacity-50" />
                          )}
                        </div>
                      </TableHead>
                      <TableHead
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => handleSort("location")}
                      >
                        <div className="flex items-center gap-2">
                          Location
                          {sortField === "location" ? (
                            sortDirection === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />
                          ) : (
                            <ArrowUpDown className="h-4 w-4 opacity-50" />
                          )}
                        </div>
                      </TableHead>
                      <TableHead>Status</TableHead>
                      {otherItems.some(item => (item.blockQty || 0) > 0) && (
                        <TableHead>Block qty for project</TableHead>
                      )}
                      {otherItems.some(item => item.category === "Returnable") && (
                        <TableHead>On Site</TableHead>
                      )}
                      <TableHead className="w-[70px]">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(loading || searchLoading) ? (
                      <TableRow>
                        <TableCell colSpan={otherItems.some(item => (item.blockQty || 0) > 0) ? 8 : 7} className="text-center py-8">
                          <div className="flex items-center justify-center gap-2">
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-900"></div>
                            {searchLoading ? "Searching..." : "Loading..."}
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : otherItems.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={otherItems.some(item => (item.blockQty || 0) > 0) ? 7 : 6} className="text-center py-8 text-muted-foreground">
                          <Package className="mx-auto h-12 w-12 mb-4 opacity-50" />
                          <h3 className="text-lg font-medium mb-2">
                            {otherSearchTerm || Object.values(otherFilters).some(v => v !== "all" && v !== "")
                              ? "No items found"
                              : "No other items in inventory"
                            }
                          </h3>
                          <p>
                            {otherSearchTerm || Object.values(otherFilters).some(v => v !== "all" && v !== "")
                              ? "Try adjusting your search criteria or filters."
                              : "Other inventory items will appear here once they are added to your inventory."
                            }
                          </p>
                        </TableCell>
                      </TableRow>
                    ) : (
                      sortedOtherItems.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell>
                            <div>
                              <div className="font-medium">{item.name}</div>
                              <div className="text-sm text-muted-foreground">
                                {item.brand && item.model ? `${item.brand} • ${item.model}` : item.description}
                              </div>
                              {item.sku && <div className="text-xs text-muted-foreground">SKU: {item.sku}</div>}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div>{item.category}</div>
                            {item.capacity ? (
                              <div className="text-sm font-medium mt-1">{item.capacity} {item.unit || "TR"}</div>
                            ) : null}
                          </TableCell>
                          <TableCell>
                            <div className="text-sm">{item.supplier?.name || "-"}</div>
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <div className="text-sm font-medium">
                                {item.capacity && item.unit !== "TR"
                                  ? `${formatQty(item.quantity * item.capacity, item.unit)} ${item.unit}`
                                  : `${formatQty(item.quantity, item.unit)} ${item.unit}`}
                              </div>
                              {item.capacity && item.unit !== "TR" && (
                                <div className="text-xs text-muted-foreground">{Math.round(item.quantity)} pcs</div>
                              )}
                              {getStockBadge(item.quantity, item.minStock)}
                              {item.serialNumbersCount !== undefined && item.serialNumbersCount > 0 && (
                                <div className="text-xs text-muted-foreground mt-1">
                                  {item.serialNumbersCount} serial{item.serialNumbersCount > 1 ? 's' : ''}
                                </div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm">{item.location || "-"}</div>
                          </TableCell>
                          <TableCell>
                            <Badge className={getItemStatusColor(item.status)}>
                              {item.status ? item.status.charAt(0).toUpperCase() + item.status.slice(1) : "Active"}
                            </Badge>
                          </TableCell>
                          {otherItems.some(i => (i.blockQty || 0) > 0) && (
                            <TableCell>
                              {(item.blockQty || 0) > 0 ? (
                                <div className="text-sm font-medium">
                                  {formatQty(item.blockQty, item.unit)} {item.unit}
                                </div>
                              ) : (
                                <div className="text-sm text-muted-foreground">-</div>
                              )}
                            </TableCell>
                          )}
                          {otherItems.some(i => i.category === "Returnable") && (
                            <TableCell>
                              {item.category === "Returnable" ? (
                                (() => {
                                  const onSite = onSiteMap[item.id] ?? 0
                                  return onSite > 0 ? (
                                    <div className="flex items-center gap-1">
                                      <span className="h-2 w-2 rounded-full bg-orange-400 animate-pulse" />
                                      <span className="text-sm font-medium text-orange-600">{formatQty(onSite, item.unit)} {item.unit}</span>
                                    </div>
                                  ) : (
                                    <div className="text-sm text-muted-foreground">0</div>
                                  )
                                })()
                              ) : (
                                <div className="text-sm text-muted-foreground">—</div>
                              )}
                            </TableCell>
                          )}
                          <TableCell>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" className="h-8 w-8 p-0">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                {/* <DropdownMenuItem onClick={() => handleEditItem(item)}>
                                  <Edit className="mr-2 h-4 w-4" />
                                  Edit
                                </DropdownMenuItem> */}

                                <DropdownMenuItem onClick={() => handleViewDetails(item)}>
                                  <Eye className="mr-2 h-4 w-4" />
                                  View Details
                                </DropdownMenuItem>
                                {/* <DropdownMenuItem className="text-red-600" onClick={() => handleDelete(item)}>
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  Delete
                                </DropdownMenuItem> */}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </ScrollableTable>

              {otherPagination && otherPagination.totalPages > 1 && (
                <div className="flex items-center justify-between mt-6">
                  <div className="text-sm text-muted-foreground">
                    Showing {(otherPagination.page - 1) * otherPagination.limit + 1} to{" "}
                    {Math.min(otherPagination.page * otherPagination.limit, otherPagination.totalCount)} of{" "}
                    {otherPagination.totalCount} results
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOtherPageChange(otherPage - 1)}
                      disabled={!otherPagination.hasPrev}
                    >
                      Previous
                    </Button>
                    <span className="text-sm">
                      Page {otherPagination.page} of {otherPagination.totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOtherPageChange(otherPage + 1)}
                      disabled={!otherPagination.hasNext}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Inventory Item</DialogTitle>
            {/* <DialogDescription>Update the details of the selected inventory item.</DialogDescription> */}
          </DialogHeader>

          {activeTab === "ac-systems" && selectedItem ? (
            <div className="grid grid-cols-2 gap-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="edit-ac-name">System Name <span className="text-red-500">*</span></Label>
                <Input
                  id="edit-ac-name"
                  value={editingItem.name || ""}
                  onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-ac-make">Make <span className="text-red-500">*</span></Label>
                <Input
                  id="edit-ac-make"
                  value={editingItem.brand || ""}
                  onChange={(e) => setEditingItem({ ...editingItem, brand: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-ac-model">Model <span className="text-red-500">*</span></Label>
                <Input
                  id="edit-ac-model"
                  value={editingItem.model || ""}
                  onChange={(e) => setEditingItem({ ...editingItem, model: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-ac-type">Category</Label>
                <select
                  value={editingItem.category || "VRF"}
                  onChange={(e) => setEditingItem({ ...editingItem, category: e.target.value })}
                  id="edit-ac-type"
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="VRF">VRF</option>
                  <option value="VRV">VRV</option>
                  <option value="Chiller">Chiller</option>
                  <option value="Split System">Split System</option>
                  <option value="Package Unit">Package Unit</option>
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-ac-capacity">Capacity (TR)</Label>
                <select
                  value={editingItem.capacity?.toString() || ""}
                  onChange={(e) => setEditingItem({ ...editingItem, capacity: e.target.value ? parseFloat(e.target.value) : undefined })}
                  id="edit-ac-capacity"
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="">Select capacity</option>
                  <option value="1.5">1.5 TR</option>
                  <option value="2">2 TR</option>
                  <option value="2.5">2.5 TR</option>
                  <option value="3">3 TR</option>
                  <option value="3.5">3.5 TR</option>
                  <option value="4">4 TR</option>
                  <option value="5">5 TR</option>
                  <option value="6">6 TR</option>
                  <option value="8">8 TR</option>
                  <option value="10">10 TR</option>
                  <option value="12">12 TR</option>
                  <option value="16">16 TR</option>
                  <option value="20">20 TR</option>
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-ac-specifications">Specifications</Label>
                <Input
                  id="edit-ac-specifications"
                  value={editingItem.specifications || ""}
                  onChange={(e) => setEditingItem({ ...editingItem, specifications: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-ac-seer">Description</Label>
                <Input
                  id="edit-ac-seer"
                  type="text"
                  value={editingItem.description || ""}
                  onChange={(e) => setEditingItem({ ...editingItem, description: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-ac-supplier">Supplier <span className="text-red-500">*</span></Label>
                <select
                  value={editingItem.supplier?.id || ""}
                  onChange={(e) => {
                    const selectedSupplier = suppliers.find(s => s.id === e.target.value)
                    setEditingItem({
                      ...editingItem,
                      supplier: selectedSupplier ? { id: selectedSupplier.id, name: selectedSupplier.name } : { id: "", name: "" }
                    })
                  }}
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="" disabled>Select supplier</option>
                  {suppliers.length === 0 ? (
                    <option value="none" disabled>No suppliers available</option>
                  ) : (
                    suppliers.map((supplier) => (
                      <option key={supplier.id} value={supplier.id}>
                        {supplier.name}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-ac-stock">Stock Quantity</Label>
                <Input
                  id="edit-ac-stock"
                  type="number"
                  step="1"
                  min="0"
                  value={editingItem.quantity || 0}
                  onChange={(e) => setEditingItem({ ...editingItem, quantity: Math.max(0, parseInt(e.target.value) || 0) })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-ac-min-stock">Minimum Stock Level</Label>
                <Input
                  id="edit-ac-min-stock"
                  type="number"
                  step="1"
                  min="0"
                  value={editingItem.minStock || 0}
                  onChange={(e) => setEditingItem({ ...editingItem, minStock: Math.max(0, parseInt(e.target.value) || 0) })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-ac-price">Price</Label>
                <Input
                  id="edit-ac-price"
                  type="number"
                  value={editingItem.unitPrice || 0}
                  onChange={(e) => setEditingItem({ ...editingItem, unitPrice: Number(e.target.value) })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-ac-location">Location</Label>
                <Input
                  id="edit-ac-location"
                  value={editingItem.location || ""}
                  onChange={(e) => setEditingItem({ ...editingItem, location: e.target.value })}
                />
              </div>
            </div>
          ) : selectedItem ? (
            <div className="grid grid-cols-2 gap-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="edit-item-name">Item Name <span className="text-red-500">*</span></Label>
                <Input
                  id="edit-item-name"
                  value={editingItem.name || ""}
                  onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-item-category">Category <span className="text-red-500">*</span></Label>
                <select
                  value={editingItem.category || "Ductwork"}
                  onChange={(e) => setEditingItem({ ...editingItem, category: e.target.value })}
                  id="edit-item-category"
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="Ductwork">Ductwork</option>
                  <option value="Fittings">Fittings</option>
                  <option value="Insulation">Insulation</option>
                  <option value="Controls">Controls</option>
                  <option value="Refrigerants">Refrigerants</option>
                  <option value="Equipment">Equipment</option>
                  <option value="Tools">Tools</option>
                  <option value="Hardware">Hardware</option>
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-item-supplier">Supplier <span className="text-red-500">*</span></Label>
                <select
                  value={editingItem.supplier?.id || ""}
                  onChange={(e) => {
                    const selectedSupplier = suppliers.find(s => s.id === e.target.value)
                    setEditingItem({
                      ...editingItem,
                      supplier: selectedSupplier ? { id: selectedSupplier.id, name: selectedSupplier.name } : { id: "", name: "" }
                    })
                  }}
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="" disabled>Select supplier</option>
                  {suppliers.length === 0 ? (
                    <option value="none" disabled>No suppliers available</option>
                  ) : (
                    suppliers.map((supplier) => (
                      <option key={supplier.id} value={supplier.id}>
                        {supplier.name}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-item-stock">Stock Quantity</Label>
                <Input
                  id="edit-item-stock"
                  type="number"
                  step={COUNTABLE_UNITS.has((editingItem.unit || "piece").toLowerCase().trim()) ? "1" : "any"}
                  min="0"
                  value={editingItem.quantity || 0}
                  onChange={(e) => {
                    const isCountable = COUNTABLE_UNITS.has((editingItem.unit || "piece").toLowerCase().trim())
                    setEditingItem({ ...editingItem, quantity: isCountable ? Math.max(0, parseInt(e.target.value) || 0) : Number(e.target.value) })
                  }}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-item-min-stock">Minimum Stock Level</Label>
                <Input
                  id="edit-item-min-stock"
                  type="number"
                  step={COUNTABLE_UNITS.has((editingItem.unit || "piece").toLowerCase().trim()) ? "1" : "any"}
                  min="0"
                  value={editingItem.minStock || 0}
                  onChange={(e) => {
                    const isCountable = COUNTABLE_UNITS.has((editingItem.unit || "piece").toLowerCase().trim())
                    setEditingItem({ ...editingItem, minStock: isCountable ? Math.max(0, parseInt(e.target.value) || 0) : Number(e.target.value) })
                  }}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-item-price">Price</Label>
                <Input
                  id="edit-item-price"
                  type="number"
                  step="0.01"
                  value={editingItem.unitPrice || 0}
                  onChange={(e) => setEditingItem({ ...editingItem, unitPrice: Number(e.target.value) })}
                />
              </div>

              {(editingItem.category === "AC Systems" || editingItem.category === "Equipment") && (
                <div className="space-y-2">
                  <Label htmlFor="edit-item-capacity">Capacity (TR)</Label>
                  <select
                    value={editingItem.capacity?.toString() || ""}
                    onChange={(e) => setEditingItem({ ...editingItem, capacity: e.target.value ? parseFloat(e.target.value) : undefined })}
                    id="edit-item-capacity"
                    className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="">Select capacity</option>
                    <option value="1.5">1.5 TR</option>
                    <option value="2">2 TR</option>
                    <option value="2.5">2.5 TR</option>
                    <option value="3">3 TR</option>
                    <option value="3.5">3.5 TR</option>
                    <option value="4">4 TR</option>
                    <option value="5">5 TR</option>
                    <option value="6">6 TR</option>
                    <option value="8">8 TR</option>
                    <option value="10">10 TR</option>
                    <option value="12">12 TR</option>
                    <option value="16">16 TR</option>
                    <option value="20">20 TR</option>
                  </select>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="edit-item-unit">Unit</Label>
                <select
                  value={editingItem.unit || "piece"}
                  onChange={(e) => setEditingItem({ ...editingItem, unit: e.target.value })}
                  id="edit-item-unit"
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="piece">Piece</option>
                  <option value="ft">Feet</option>
                  <option value="m">Meters</option>
                  <option value="sq ft">Square Feet</option>
                  <option value="lb">Pounds</option>
                  <option value="kg">Kilograms</option>
                  <option value="rolls">Rolls</option>
                  <option value="box">Box</option>
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-item-location">Location</Label>
                <Input
                  id="edit-item-location"
                  value={editingItem.location || ""}
                  onChange={(e) => setEditingItem({ ...editingItem, location: e.target.value })}
                />
              </div>
            </div>
          ) : null}

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                // Basic validation
                if (!editingItem.name || !editingItem.category || !editingItem.supplier?.name) {
                  toast.error("Please fill in all required fields.")
                  return
                }

                // Update the item in the appropriate state array
                if (activeTab === "ac-systems") {
                  setAcSystems(
                    acSystems.map((item) => (item.id === selectedItem?.id ? { ...item, ...editingItem } : item)),
                  )
                } else {
                  setOtherItems(
                    otherItems.map((item) => (item.id === selectedItem?.id ? { ...item, ...editingItem } : item)),
                  )
                }

                // Close the dialog and reset state
                setIsEditDialogOpen(false)
                setSelectedItem(null)
                setEditingItem({})

                toast.success("Item updated successfully!")
              }}
            >
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Restock Dialog */}
      <Dialog open={isRestockDialogOpen} onOpenChange={setIsRestockDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Restock Item</DialogTitle>
            <DialogDescription>Add stock to {selectedItem?.name}</DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-medium">Current Stock</Label>
                  <div className="text-2xl font-bold">
                    {selectedItem?.quantity} {selectedItem?.unit}
                  </div>
                </div>
                <div>
                  <Label className="text-sm font-medium">Minimum Stock</Label>
                  <div className="text-lg">
                    {selectedItem?.minStock} {selectedItem?.unit}
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="restock-quantity">Quantity to Add</Label>
                <Input
                  id="restock-quantity"
                  type="number"
                  step={COUNTABLE_UNITS.has((selectedItem?.unit || "piece").toLowerCase().trim()) ? "1" : "any"}
                  min="1"
                  value={restockQuantity}
                  onChange={(e) => {
                    const isCountable = COUNTABLE_UNITS.has((selectedItem?.unit || "piece").toLowerCase().trim())
                    setRestockQuantity(isCountable ? Math.max(1, parseInt(e.target.value) || 1) : Number(e.target.value))
                  }}
                  placeholder="Enter quantity to add"
                />
              </div>
              {restockQuantity > 0 && (
                <div className="p-3 bg-muted rounded-lg">
                  <div className="text-sm text-muted-foreground">New stock level will be:</div>
                  <div className="text-lg">
                    {selectedItem?.quantity + restockQuantity} {selectedItem?.unit}
                  </div>
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsRestockDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (restockQuantity <= 0) {
                  toast.error("Please enter a valid quantity to restock.")
                  return
                }

                // Update the item in the appropriate state array
                if (activeTab === "ac-systems") {
                  setAcSystems(
                    acSystems.map((item) =>
                      item.id === selectedItem?.id ? { ...item, quantity: item.quantity + restockQuantity } : item,
                    ),
                  )
                } else {
                  setOtherItems(
                    otherItems.map((item) =>
                      item.id === selectedItem?.id ? { ...item, quantity: item.quantity + restockQuantity } : item,
                    ),
                  )
                }

                setIsRestockDialogOpen(false)
                setRestockQuantity(0)

                toast.success(`Successfully restocked ${selectedItem?.name} with ${restockQuantity} units.`)
              }}
              disabled={restockQuantity <= 0}
            >
              Add Stock
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>



      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Deletion</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete
              <span className="font-semibold">{selectedItem?.name}</span>? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
              <div className="flex items-center gap-2 text-destructive">
                <Trash2 className="h-4 w-4" />
                <span className="font-medium">This will permanently remove the item from inventory</span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                // Delete the item from the appropriate state array
                if (activeTab === "ac-systems") {
                  setAcSystems(acSystems.filter((item) => item.id !== selectedItem?.id))
                } else {
                  setOtherItems(otherItems.filter((item) => item.id !== selectedItem?.id))
                }

                setIsDeleteDialogOpen(false)
                setSelectedItem(null)

                toast.success("Item deleted successfully!")
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
