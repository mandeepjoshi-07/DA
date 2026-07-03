"use client"

import React, { useState, useEffect } from "react"
import Link from "next/link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import { DatePicker } from "@/components/ui/date-picker"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Calendar } from "@/components/ui/calendar"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { useDebounce } from "@/hooks/use-debounce"
import { useFormatting } from "@/lib/hooks/use-formatting"
import {
  Search,
  MoreHorizontal,
  Eye,
  Trash2,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Plus,
  Calendar as CalendarIcon,
  Filter,
  X,
  Package,
  Loader2,
  Download,
  Paperclip,
  FileText,
  Image,
  Edit,
  RotateCcw,
} from "lucide-react"
import api from "@/lib/axios"
import { AddStockOutModal } from "@/components/stock-out/add-stock-out-modal"
import { AddIndividualStockOutModal } from "@/components/stock-out/add-individual-stock-out-modal"
import { AddServiceStockOutModal } from "@/components/stock-out/add-service-stock-out-modal"
import { StockOutTypeSelector, type StockOutType } from "@/components/stock-out/stock-out-type-selector"
import { ReceiptUpload } from "@/components/stock-out/receipt-upload"
import { ReturnItemsModal } from "@/components/stock-out/return-items-modal"
import { useSubscription } from "@/hooks/use-subscription"
import { PlanWarningDialog } from "@/components/plan-warning-dialog"
import { isSubscriptionActive } from "@/lib/utils/subscription-utils"
import { ScrollableTable } from "@/components/ui/scrollable-table"
import { PaginationControls } from "@/components/ui/pagination-controls"

interface StockOutItem {
  id: string
  procurementItemId?: string | null
  inventoryId: string
  quantity: number
  serialNumber: string
  supplierId?: string | null
  remarks?: string | null
  procurementItem?: {
    id: string
    itemCategory: string
    itemName: string
    unit: string
  } | null
  inventory: {
    id: string
    inventoryItem: {
      id: string
      name: string
      category: string
      unit: string
    }
    supplier?: {
      id: string
      name: string
    } | null
  }
  supplier?: {
    id: string
    name: string
  } | null
}

interface StockOutReceipt {
  id: string
  fileName: string
  originalName: string
  fileType: string
  fileSize: number
  filePath: string
  createdAt: string
  uploadedBy: {
    id: string
    firstName: string
    lastName: string
  }
}

interface StockOut {
  id: string
  stockOutType: string
  projectId?: string | null
  clientId?: string | null
  amcId?: string | null
  invoiceId?: string | null
  invoice?: { id: string; invoiceNumber: string; clientName: string | null; status: string; total: number } | null
  assignedToId?: string | null
  issuedAt: string
  createdAt: string
  project?: {
    id: string
    name: string
    clientName: string
    clientPhone?: string
    status: string
  } | null
  client?: { id: string; name: string } | null
  amc?: { id: string; contractNo: string } | null
  assignedTo?: { id: string; firstName: string; lastName: string; email: string } | null
  issuedBy: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  items: StockOutItem[]
  receipts?: StockOutReceipt[]
}

interface Project {
  id: string
  name: string
  label: string
  clientName: string
  status: string
}

interface Supplier {
  id: string
  name: string
}

interface PaginationData {
  page: number
  limit: number
  totalCount: number
  totalPages: number
  hasNext: boolean
  hasPrev: boolean
}

export default function StockOutPage() {
  const { formatDate } = useFormatting()
  const { subscription } = useSubscription()
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false)
  const [stockOuts, setStockOuts] = useState<StockOut[]>([])
  const [loading, setLoading] = useState(true)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState("")
  const debouncedSearch = useDebounce(searchTerm, 500)

  // Filters
  const [projectFilter, setProjectFilter] = useState<string>("all")
  const [supplierFilter, setSupplierFilter] = useState<string>("all")
  const [dateFrom, setDateFrom] = useState<Date | undefined>(undefined)
  const [dateTo, setDateTo] = useState<Date | undefined>(undefined)
  const [dateFromOpen, setDateFromOpen] = useState(false)
  const [dateToOpen, setDateToOpen] = useState(false)

  // Sorting
  const [sortField, setSortField] = useState<string | null>("issuedAt")
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc")

  // Pagination
  const [pageSize, setPageSize] = useState(10)
  const [pagination, setPagination] = useState<PaginationData>({
    page: 1,
    limit: 10,
    totalCount: 0,
    totalPages: 0,
    hasNext: false,
    hasPrev: false,
  })

  // Dropdowns
  const [projects, setProjects] = useState<Project[]>([])
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [projectsOpen, setProjectsOpen] = useState(false)
  const [suppliersOpen, setSuppliersOpen] = useState(false)

  // Type filter
  const [typeFilter, setTypeFilter] = useState<string>("all")

  // Dialogs
  const [isTypeSelectorOpen, setIsTypeSelectorOpen] = useState(false)
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [isIndividualModalOpen, setIsIndividualModalOpen] = useState(false)
  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false)
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [selectedStockOut, setSelectedStockOut] = useState<StockOut | null>(null)
  const [selectedItemFilter, setSelectedItemFilter] = useState<{
    inventoryId: string
    procurementItemId: string | null
  } | null>(null)
  const [exporting, setExporting] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false)
  const [selectedStockOutForReturn, setSelectedStockOutForReturn] = useState<StockOut | null>(null)

  const [isViewSerialModalOpen, setIsViewSerialModalOpen] = useState(false)
  const [selectedItemForSerial, setSelectedItemForSerial] = useState<{
    stockOutId: string
    inventoryId: string
    procurementItemId: string | null
    itemName: string
    itemCategory: string
    serialNumbers: string[]
    totalQuantity: number
    unit: string
  } | null>(null)

  // Group items for Stock Out Details modal
  const groupStockOutItems = (items: StockOutItem[]) => {
    const groupMap = new Map<string, {
      itemCategory: string
      itemName: string
      totalQuantity: number
      serialNumbers: string[]
      supplier: { id: string; name: string } | null
      remarks: string[]
      unit: string
      inventoryId: string
      procurementItemId: string | null
    }>()

    items.forEach((item) => {
      const groupKey = `${item.inventoryId}-${item.procurementItemId || 'null'}`
      const itemCategory = item.procurementItem?.itemCategory || item.inventory.inventoryItem.category
      const itemName = item.procurementItem?.itemName || item.inventory.inventoryItem.name
      const unit = item.procurementItem?.unit || item.inventory.inventoryItem.unit
      const supplier = (item.supplier || item.inventory.supplier) ?? null

      if (groupMap.has(groupKey)) {
        const existing = groupMap.get(groupKey)!
        existing.totalQuantity += item.quantity
        existing.serialNumbers.push(item.serialNumber)
        if (item.remarks && !existing.remarks.includes(item.remarks)) {
          existing.remarks.push(item.remarks)
        }
      } else {
        groupMap.set(groupKey, {
          itemCategory,
          itemName,
          totalQuantity: item.quantity,
          serialNumbers: [item.serialNumber],
          supplier,
          remarks: item.remarks ? [item.remarks] : [],
          unit,
          inventoryId: item.inventoryId,
          procurementItemId: item.procurementItemId ?? null,
        })
      }
    })

    return Array.from(groupMap.values())
  }

  // Fetch stock outs
  const fetchStockOuts = async (page = pagination.page, limit = pageSize) => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        sortBy: sortField || "issuedAt",
        sortOrder: sortDirection,
      })

      if (projectFilter !== "all") {
        params.append("projectId", projectFilter)
      }
      if (supplierFilter !== "all") {
        params.append("supplierId", supplierFilter)
      }
      if (dateFrom) {
        params.append("dateFrom", dateFrom.toISOString().split("T")[0])
      }
      if (dateTo) {
        params.append("dateTo", dateTo.toISOString().split("T")[0])
      }
      if (debouncedSearch) {
        params.append("search", debouncedSearch)
      }

      const response = await api.get(`/api/stock-out?${params}`)
      if (response.data?.success) {
        setStockOuts(response.data.data.items)
        setPagination(response.data.data.pagination)
      } else {
        toast.error(response.data?.error || "Failed to fetch stock outs")
      }
    } catch (error) {
      console.error("Error fetching stock outs:", error)
      toast.error("Failed to fetch stock outs")
    } finally {
      setLoading(false)
    }
  }

  // Fetch projects for dropdown
  const fetchProjects = async () => {
    try {
      const response = await api.get("/api/projects/dropdown")
      if (response.data?.success) {
        setProjects(response.data.data)
      }
    } catch (error) {
      console.error("Error fetching projects:", error)
    }
  }

  // Fetch suppliers for dropdown
  const fetchSuppliers = async () => {
    try {
      const response = await api.get("/api/suppliers/dropdown")
      if (response.data?.success) {
        setSuppliers(response.data.data)
      }
    } catch (error) {
      console.error("Error fetching suppliers:", error)
    }
  }

  useEffect(() => {
    fetchProjects()
    fetchSuppliers()
  }, [])

  useEffect(() => {
    fetchStockOuts(pagination.page, pageSize)
  }, [pagination.page, pageSize, projectFilter, supplierFilter, dateFrom, dateTo, sortField, sortDirection, debouncedSearch])

  // Handle sort
  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc")
    } else {
      setSortField(field)
      setSortDirection("asc")
    }
  }

  // Handle export
  const handleExport = async () => {
    try {
      setExporting(true)
      const params = new URLSearchParams()

      if (projectFilter !== "all") {
        params.append("projectId", projectFilter)
      }
      if (supplierFilter !== "all") {
        params.append("supplierId", supplierFilter)
      }
      if (dateFrom) {
        params.append("dateFrom", dateFrom.toISOString().split("T")[0])
      }
      if (dateTo) {
        params.append("dateTo", dateTo.toISOString().split("T")[0])
      }

      const response = await api.get(`/api/stock-out/export?${params}`, {
        responseType: "blob",
      })

      // Create download link
      const url = window.URL.createObjectURL(new Blob([response.data]))
      const link = document.createElement("a")
      link.href = url
      link.setAttribute(
        "download",
        `Stock_Out_Records_${new Date().toISOString().split("T")[0]}.xlsx`
      )
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)

      toast.success("Stock out data exported successfully")
    } catch (error) {
      console.error("Error exporting stock out:", error)
      toast.error("Failed to export stock out data")
    } finally {
      setExporting(false)
    }
  }

  // Handle delete
  const handleDelete = async (id: string) => {
    try {
      setDeleting(true)
      const response = await api.post(`/api/stock-out/${id}`, { action: "delete" })
      if (response.data?.success) {
        toast.success("Stock out deleted successfully")
        setDeleteId(null)
        fetchStockOuts()
      } else {
        toast.error(response.data?.error || "Failed to delete stock out")
      }
    } catch (error) {
      console.error("Error deleting stock out:", error)
      toast.error("Failed to delete stock out")
    } finally {
      setDeleting(false)
    }
  }

  // Group stock out items by stockOutId + inventoryId + procurementItemId
  interface GroupedStockOutItem {
    stockOutId: string
    stockOutItemId: string
    stockOutType: string
    date: string
    project: { id: string; name: string; clientName: string; clientPhone?: string; status: string } | null
    client: { id: string; name: string } | null
    amc: { id: string; contractNo: string } | null
    invoice: { id: string; invoiceNumber: string; clientName: string | null } | null
    assignedTo: { id: string; firstName: string; lastName: string; email: string } | null
    issuedBy: { id: string; firstName: string; lastName: string; email: string }
    itemCategory: string
    itemName: string
    totalQuantity: number
    alreadyReturned: number
    isFullyReturned: boolean
    serialNumbers: string[]
    supplier: { id: string; name: string } | null
    unit: string
    remarks: string[]
    procurementItemId: string | null
    inventoryId: string
    groupKey: string
  }

  const groupedStockOuts: GroupedStockOutItem[] = []
  const groupMap = new Map<string, GroupedStockOutItem>()

  stockOuts.forEach((stockOut) => {
    stockOut.items.forEach((item) => {
      const groupKey = `${stockOut.id}-${item.inventoryId}-${item.procurementItemId || 'null'}`
      const itemCategory = item.procurementItem?.itemCategory || item.inventory.inventoryItem.category
      const itemName = item.procurementItem?.itemName || item.inventory.inventoryItem.name
      const unit = item.procurementItem?.unit || item.inventory.inventoryItem.unit
      const supplier = (item.supplier || item.inventory.supplier) ?? null

      const returnedQty = (item as any).returnItems?.reduce((s: number, r: any) => s + r.quantity, 0) ?? 0

      if (groupMap.has(groupKey)) {
        const existing = groupMap.get(groupKey)!
        existing.totalQuantity   += item.quantity
        existing.alreadyReturned += returnedQty
        existing.isFullyReturned  = existing.alreadyReturned >= existing.totalQuantity
        existing.serialNumbers.push(item.serialNumber)
        if (item.remarks && !existing.remarks.includes(item.remarks)) {
          existing.remarks.push(item.remarks)
        }
      } else {
        const grouped: GroupedStockOutItem = {
          stockOutId:        stockOut.id,
          stockOutItemId:    item.id,
          stockOutType:      stockOut.stockOutType || "PROJECT",
          date:              stockOut.issuedAt,
          project:           stockOut.project ?? null,
          client:            stockOut.client ?? null,
          amc:               stockOut.amc ?? null,
          invoice:           stockOut.invoice ?? null,
          assignedTo:        stockOut.assignedTo ?? null,
          issuedBy:          stockOut.issuedBy,
          itemCategory,
          itemName,
          totalQuantity:     item.quantity,
          alreadyReturned:   returnedQty,
          isFullyReturned:   returnedQty >= item.quantity,
          serialNumbers:     [item.serialNumber],
          supplier,
          unit,
          remarks:           item.remarks ? [item.remarks] : [],
          procurementItemId: item.procurementItemId ?? null,
          inventoryId:       item.inventoryId,
          groupKey,
        }
        groupMap.set(groupKey, grouped)
        groupedStockOuts.push(grouped)
      }
    })
  })

  // Filter by search term and type
  const filteredStockOuts = groupedStockOuts.filter((item) => {
    if (typeFilter !== "all" && item.stockOutType !== typeFilter) return false
    if (!debouncedSearch) return true
    const search = debouncedSearch.toLowerCase()
    return (
      item.itemName.toLowerCase().includes(search) ||
      item.itemCategory.toLowerCase().includes(search) ||
      item.serialNumbers.some((sn) => sn.toLowerCase().includes(search)) ||
      (item.project?.name.toLowerCase().includes(search) || false) ||
      (item.project?.clientName.toLowerCase().includes(search) || false) ||
      (item.project?.clientPhone?.toLowerCase().includes(search) || false) ||
      (item.client?.name.toLowerCase().includes(search) || false) ||
      (item.amc?.contractNo.toLowerCase().includes(search) || false) ||
      (item.invoice?.invoiceNumber.toLowerCase().includes(search) || false) ||
      (item.invoice?.clientName?.toLowerCase().includes(search) || false) ||
      (item.supplier?.name.toLowerCase().includes(search) || false)
    )
  })

  const SortIcon = ({ field }: { field: string }) => {
    if (sortField !== field) return <ArrowUpDown className="ml-2 h-4 w-4" />
    return sortDirection === "asc" ? (
      <ArrowUp className="ml-2 h-4 w-4" />
    ) : (
      <ArrowDown className="ml-2 h-4 w-4" />
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between">
        <div className="mb-2 space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold">Stock Out</h1>
            <PageInfoTooltip pageKey="inventory" />
          </div>
          <p className="text-muted-foreground">Track items dispatched from inventory to projects</p>
        </div>
        <div className="flex gap-2 mb-2 flex-wrap">
          <Link href="/stock-out/returnable-items">
            <Button variant="outline" className="gap-2 text-primary border-primary/30 hover:bg-primary/10 hover:text-primary">
              <RotateCcw className="h-4 w-4" />
              Returnable Items
            </Button>
          </Link>
          <Button
            variant="outline"
            onClick={handleExport}
            disabled={exporting || loading || filteredStockOuts.length === 0}
          >
            {exporting ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Download className="mr-2 h-4 w-4" />
            )}
            Export Excel
          </Button>
          <Button onClick={() => {
            if (!isSubscriptionActive(subscription)) {
              setIsPlanWarningOpen(true)
              return
            }
            setIsTypeSelectorOpen(true)
          }}>
            <Plus className="mr-2 h-4 w-4" />
            Add Stock Out
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Stock Out Records</CardTitle>
          <CardDescription>All historical stock out records</CardDescription>
        </CardHeader>
        <CardContent>
          {/* Filters */}
          <div className="mb-4 flex flex-wrap gap-4">
            <div className="flex-1 min-w-[200px]">
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search items, projects, serial numbers..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8"
                />
              </div>
            </div>

            {/* Type filter */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="w-[150px] justify-start">
                  <Filter className="mr-2 h-4 w-4" />
                  {typeFilter === "all" ? "All Types" : typeFilter === "PROJECT" ? "Project" : typeFilter === "INDIVIDUAL" ? "Individual" : "Service"}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onSelect={() => setTypeFilter("all")}>All Types</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setTypeFilter("PROJECT")}>Project</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setTypeFilter("INDIVIDUAL")}>Individual</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setTypeFilter("SERVICE")}>Service</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Popover open={projectsOpen} onOpenChange={setProjectsOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" className="w-[200px] justify-start">
                  <Filter className="mr-2 h-4 w-4" />
                  {projectFilter === "all"
                    ? "All Projects"
                    : projects.find((p) => p.id === projectFilter)?.name || "Select Project"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[200px] p-0">
                <Command>
                  <CommandInput placeholder="Search projects..." />
                  <CommandList>
                    <CommandEmpty>No projects found.</CommandEmpty>
                    <CommandGroup>
                      <CommandItem
                        onSelect={() => {
                          setProjectFilter("all")
                          setProjectsOpen(false)
                        }}
                      >
                        All Projects
                      </CommandItem>
                      {projects.map((project) => (
                        <CommandItem
                          key={project.id}
                          onSelect={() => {
                            setProjectFilter(project.id)
                            setProjectsOpen(false)
                          }}
                        >
                          {project.name}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>

            {/* <Popover open={suppliersOpen} onOpenChange={setSuppliersOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" className="w-[200px] justify-start">
                  <Filter className="mr-2 h-4 w-4" />
                  {supplierFilter === "all"
                    ? "All Suppliers"
                    : suppliers.find((s) => s.id === supplierFilter)?.name || "Select Supplier"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[200px] p-0">
                <Command>
                  <CommandInput placeholder="Search suppliers..." />
                  <CommandList>
                    <CommandEmpty>No suppliers found.</CommandEmpty>
                    <CommandGroup>
                      <CommandItem
                        onSelect={() => {
                          setSupplierFilter("all")
                          setSuppliersOpen(false)
                        }}
                      >
                        All Suppliers
                      </CommandItem>
                      {suppliers.map((supplier) => (
                        <CommandItem
                          key={supplier.id}
                          onSelect={() => {
                            setSupplierFilter(supplier.id)
                            setSuppliersOpen(false)
                          }}
                        >
                          {supplier.name}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover> */}

            <DatePicker
              value={dateFrom}
              onChange={setDateFrom}
              className="w-[200px]"
            />

            <DatePicker
              value={dateTo}
              onChange={setDateTo}
              disabled={dateFrom ? (date) => date < dateFrom : undefined}
              className="w-[200px]"
            />

            {(dateFrom || dateTo || projectFilter !== "all" || supplierFilter !== "all") && (
              <Button
                variant="ghost"
                onClick={() => {
                  setDateFrom(undefined)
                  setDateTo(undefined)
                  setProjectFilter("all")
                  setSupplierFilter("all")
                }}
              >
                <X className="mr-2 h-4 w-4" />
                Clear Filters
              </Button>
            )}
          </div>

          {/* Table */}
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : filteredStockOuts.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No stock out records found
            </div>
          ) : (
            <>
              <ScrollableTable>
                <Table className="min-w-[900px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>
                        <Button
                          variant="ghost"
                          onClick={() => handleSort("date")}
                          className="h-8 p-0"
                        >
                          Date
                          <SortIcon field="date" />
                        </Button>
                      </TableHead>
                      <TableHead>Project / Reference</TableHead>
                      <TableHead>Item Category</TableHead>
                      <TableHead>Item Name</TableHead>
                      <TableHead>
                        <Button
                          variant="ghost"
                          onClick={() => handleSort("quantityIssued")}
                          className="h-8 p-0"
                        >
                          Quantity Issued
                          <SortIcon field="quantityIssued" />
                        </Button>
                      </TableHead>
                      {/* <TableHead>Serial Number</TableHead> */}
                      {/* <TableHead>Supplier</TableHead> */}
                      <TableHead>Issued By / Assigned</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredStockOuts.map((item, index) => {
                      const serialCount = item.serialNumbers.length
                      const hasMultipleSerials = serialCount > 1

                      return (
                        <React.Fragment key={item.groupKey}>
                          <TableRow>
                            <TableCell>{formatDate(new Date(item.date))}</TableCell>
                            <TableCell>
                              {item.stockOutType === "PROJECT" && item.project && (
                                <div>
                                  <div className="font-medium">{item.project.name}</div>
                                  <div className="text-sm text-muted-foreground">{item.project.clientName}</div>
                                </div>
                              )}
                              {item.stockOutType === "INDIVIDUAL" && (
                                <div>
                                  <div className="font-medium">{item.client?.name || item.invoice?.clientName || "—"}</div>
                                  {item.invoice && (
                                    <div className="text-sm text-muted-foreground">Inv: {item.invoice.invoiceNumber}</div>
                                  )}
                                </div>
                              )}
                              {item.stockOutType === "SERVICE" && (
                                <div>
                                  <div className="font-medium">{item.amc?.contractNo || "—"}</div>
                                  {item.invoice && (
                                    <div className="text-sm text-muted-foreground">Inv: {item.invoice.invoiceNumber}</div>
                                  )}
                                </div>
                              )}
                            </TableCell>
                            <TableCell>{item.itemCategory}</TableCell>
                            <TableCell>{item.itemName}</TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <span>{item.totalQuantity} {item.unit}</span>
                                {item.itemCategory === "Returnable" && item.isFullyReturned && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700 border border-green-200">
                                    ✓ Returned
                                  </span>
                                )}
                                {item.itemCategory === "Returnable" && !item.isFullyReturned && item.alreadyReturned > 0 && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-700 border border-amber-200">
                                    Partial ({item.alreadyReturned}/{item.totalQuantity})
                                  </span>
                                )}
                              </div>
                            </TableCell>
                            {/* <TableCell>
                              <div className="flex items-center gap-2">
                                {hasMultipleSerials ? (
                                  <>
                                   
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => {
                                        setSelectedItemForSerial({
                                          stockOutId: item.stockOutId,
                                          inventoryId: item.inventoryId,
                                          procurementItemId: item.procurementItemId,
                                          itemName: item.itemName,
                                          itemCategory: item.itemCategory,
                                          serialNumbers: item.serialNumbers,
                                          totalQuantity: item.totalQuantity,
                                          unit: item.unit,
                                        })
                                        setIsViewSerialModalOpen(true)
                                      }}
                                      className="h-7"
                                    >
                                      <Eye className="h-3 w-3 mr-1" />
                                      View
                                    </Button>
                                  </>
                                ) : (
                                  <Badge variant="outline">{item.serialNumbers[0]}</Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>{item.supplier?.name || "-"}</TableCell> */}
                            <TableCell>
                              <div>{item.issuedBy.firstName} {item.issuedBy.lastName}</div>
                              {item.assignedTo && (
                                <div className="text-xs text-muted-foreground">
                                  → {item.assignedTo.firstName} {item.assignedTo.lastName}
                                </div>
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="sm">
                                    <MoreHorizontal className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem
                                    onClick={() => {
                                      const stockOut = stockOuts.find((so) => so.id === item.stockOutId)
                                      if (stockOut) {
                                        setSelectedStockOut(stockOut)
                                        setSelectedItemFilter({
                                          inventoryId: item.inventoryId,
                                          procurementItemId: item.procurementItemId,
                                        })
                                        setIsViewDialogOpen(true)
                                      }
                                    }}
                                  >
                                    <Eye className="mr-2 h-4 w-4" />
                                    View Details
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => {
                                      const stockOut = stockOuts.find((so) => so.id === item.stockOutId)
                                      if (stockOut) {
                                        setSelectedStockOut(stockOut)
                                        setIsEditModalOpen(true)
                                      }
                                    }}
                                  >
                                    <Edit className="mr-2 h-4 w-4" />
                                    Edit Receipts
                                  </DropdownMenuItem>
                                  {item.itemCategory === "Returnable" && !item.isFullyReturned && (
                                    <DropdownMenuItem
                                      onClick={() => {
                                        const stockOut = stockOuts.find((so) => so.id === item.stockOutId)
                                        if (stockOut) {
                                          setSelectedStockOutForReturn(stockOut)
                                          setIsReturnModalOpen(true)
                                        }
                                      }}
                                    >
                                      <RotateCcw className="mr-2 h-4 w-4 text-blue-600" />
                                      <span className="text-blue-600">Return Items</span>
                                    </DropdownMenuItem>
                                  )}
                                  <DropdownMenuItem
                                    className="text-red-600"
                                    onClick={() => setDeleteId(item.stockOutId)}
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Delete
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        </React.Fragment>
                      )
                    })}
                  </TableBody>
                </Table>
              </ScrollableTable>

              {/* Pagination */}
              {pagination.totalCount > 0 && (
                <div className="mt-4 border-t pt-3">
                  <PaginationControls
                    currentPage={pagination.page}
                    totalPages={pagination.totalPages}
                    pageSize={pageSize}
                    totalItems={pagination.totalCount}
                    onPageChange={(p) => { setPagination(prev => ({ ...prev, page: p })); fetchStockOuts(p, pageSize) }}
                    onPageSizeChange={(s) => { setPageSize(s); setPagination(prev => ({ ...prev, page: 1 })); fetchStockOuts(1, s) }}
                    showPageSizeSelector={false}
                  />
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Type Selector */}
      <StockOutTypeSelector
        open={isTypeSelectorOpen}
        onClose={() => setIsTypeSelectorOpen(false)}
        onSelect={(type: StockOutType) => {
          setIsTypeSelectorOpen(false)
          if (type === "PROJECT") setIsAddModalOpen(true)
          else if (type === "INDIVIDUAL") setIsIndividualModalOpen(true)
          else if (type === "SERVICE") setIsServiceModalOpen(true)
        }}
      />

      {/* Add Stock Out Modal (Project) */}
      <AddStockOutModal
        open={isAddModalOpen}
        onOpenChange={setIsAddModalOpen}
        onSuccess={() => {
          fetchStockOuts()
          setIsAddModalOpen(false)
        }}
      />

      {/* Individual Stock Out Modal */}
      <AddIndividualStockOutModal
        open={isIndividualModalOpen}
        onOpenChange={setIsIndividualModalOpen}
        onSuccess={() => {
          fetchStockOuts()
          setIsIndividualModalOpen(false)
        }}
      />

      {/* Service Stock Out Modal */}
      <AddServiceStockOutModal
        open={isServiceModalOpen}
        onOpenChange={setIsServiceModalOpen}
        onSuccess={() => {
          fetchStockOuts()
          setIsServiceModalOpen(false)
        }}
      />

      {/* View Serial Numbers Modal */}
      <Dialog open={isViewSerialModalOpen} onOpenChange={setIsViewSerialModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Serial Numbers</DialogTitle>
            <DialogDescription>
              View all serial numbers for {selectedItemForSerial?.itemName}
            </DialogDescription>
          </DialogHeader>
          {selectedItemForSerial && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-sm font-medium text-muted-foreground">Item Name</div>
                  <div className="text-lg">{selectedItemForSerial.itemName}</div>
                </div>
                <div>
                  <div className="text-sm font-medium text-muted-foreground">Total Quantity</div>
                  <div className="text-lg">
                    {selectedItemForSerial.totalQuantity} {selectedItemForSerial.unit}
                  </div>
                </div>
              </div>
              <div>
                <div className="text-sm font-medium mb-3">Serial Numbers ({selectedItemForSerial.serialNumbers.length}):</div>
                <div className="rounded-md border p-4 bg-muted/50">
                  <div className="flex flex-wrap gap-2">
                    {selectedItemForSerial.serialNumbers.map((serial, idx) => (
                      <Badge key={idx} variant="secondary" className="text-sm py-1 px-3">
                        {serial}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* View Details Dialog */}
      <Dialog
        open={isViewDialogOpen}
        onOpenChange={(open) => {
          setIsViewDialogOpen(open)
          if (!open) {
            // Clear filter when dialog closes
            setSelectedItemFilter(null)
          }
        }}
      >
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Stock Out Details </DialogTitle>
            <DialogDescription>
              {selectedStockOut && formatDate(new Date(selectedStockOut.issuedAt))}
            </DialogDescription>
          </DialogHeader>
          {selectedStockOut && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  {selectedStockOut.stockOutType === "PROJECT" && selectedStockOut.project && (
                    <>
                      <div className="text-sm font-medium text-muted-foreground">Project</div>
                      <div className="text-sm">{selectedStockOut.project.name}</div>
                      <div className="text-sm text-muted-foreground">{selectedStockOut.project.clientName}</div>
                    </>
                  )}
                  {selectedStockOut.stockOutType === "INDIVIDUAL" && (
                    <>
                      <div className="text-sm font-medium text-muted-foreground">Client / Invoice</div>
                      <div className="text-sm">{selectedStockOut.client?.name || selectedStockOut.invoice?.clientName || "—"}</div>
                      {selectedStockOut.invoice && (
                        <div className="text-sm text-muted-foreground">Inv: {selectedStockOut.invoice.invoiceNumber}</div>
                      )}
                    </>
                  )}
                  {selectedStockOut.stockOutType === "SERVICE" && (
                    <>
                      <div className="text-sm font-medium text-muted-foreground">AMC / Invoice</div>
                      <div className="text-sm">{selectedStockOut.amc?.contractNo || "—"}</div>
                      {selectedStockOut.invoice && (
                        <div className="text-sm text-muted-foreground">Inv: {selectedStockOut.invoice.invoiceNumber}</div>
                      )}
                    </>
                  )}
                </div>
                <div>
                  <div className="text-sm font-medium text-muted-foreground">Issued By</div>
                  <div className="text-sm">
                    {selectedStockOut.issuedBy.firstName} {selectedStockOut.issuedBy.lastName}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {selectedStockOut.issuedBy.email}
                  </div>
                  {selectedStockOut.assignedTo && (
                    <div className="text-sm text-muted-foreground mt-1">
                      Assigned: {selectedStockOut.assignedTo.firstName} {selectedStockOut.assignedTo.lastName}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <div className="text-sm font-medium mb-2">Items</div>
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Item Category</TableHead>
                        <TableHead>Item Name</TableHead>
                        <TableHead>Quantity</TableHead>
                        <TableHead>Serial Number</TableHead>
                        <TableHead>Supplier</TableHead>
                        <TableHead>Remarks</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {groupStockOutItems(selectedStockOut.items)
                        .filter((groupedItem) => {
                          // Filter to show only the selected item
                          if (selectedItemFilter) {
                            return (
                              groupedItem.inventoryId === selectedItemFilter.inventoryId &&
                              groupedItem.procurementItemId === selectedItemFilter.procurementItemId
                            )
                          }
                          return true
                        })
                        .map((groupedItem, index) => {
                          const serialCount = groupedItem.serialNumbers.length
                          const hasMultipleSerials = serialCount > 1

                          return (
                            <TableRow key={`${groupedItem.inventoryId}-${groupedItem.procurementItemId}-${index}`}>
                              <TableCell>{groupedItem.itemCategory}</TableCell>
                              <TableCell>{groupedItem.itemName}</TableCell>
                              <TableCell>
                                {groupedItem.totalQuantity} {groupedItem.unit}
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  {hasMultipleSerials ? (
                                    <>
                                      <div>
                                        {serialCount} Serial{serialCount > 1 ? 's' : ''}
                                      </div>

                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => {
                                          setSelectedItemForSerial({
                                            stockOutId: selectedStockOut.id,
                                            inventoryId: groupedItem.inventoryId,
                                            procurementItemId: groupedItem.procurementItemId,
                                            itemName: groupedItem.itemName,
                                            itemCategory: groupedItem.itemCategory,
                                            serialNumbers: groupedItem.serialNumbers,
                                            totalQuantity: groupedItem.totalQuantity,
                                            unit: groupedItem.unit,
                                          })
                                          setIsViewSerialModalOpen(true)
                                        }}
                                        className="h-7"
                                      >
                                        <Eye className="h-3 w-3 mr-1" />
                                        View
                                      </Button>
                                    </>
                                  ) : (
                                    // <Badge variant="outline">{groupedItem.serialNumbers[0]}</Badge>
                                    <div>
                                      {groupedItem.serialNumbers[0]}
                                    </div>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell>{groupedItem.supplier?.name || "-"}</TableCell>
                              <TableCell>
                                {groupedItem.remarks.length > 0
                                  ? groupedItem.remarks.join(", ")
                                  : "-"}
                              </TableCell>
                            </TableRow>
                          )
                        })}
                    </TableBody>
                  </Table>
                </div>
              </div>

              {/* Receipts Section */}
              <div>
                <div className="text-sm font-medium mb-2 flex items-center gap-2">
                  <Paperclip className="h-4 w-4" />
                  Receipts / Proof
                </div>
                {selectedStockOut.receipts && selectedStockOut.receipts.length > 0 ? (
                  <div className="space-y-2">
                    {selectedStockOut.receipts.map((receipt) => {
                      const isImage = receipt.fileType.startsWith('image/')
                      const isPdf = receipt.fileType === 'application/pdf'
                      const formatFileSize = (bytes: number) => {
                        if (bytes === 0) return '0 Bytes'
                        const k = 1024
                        const sizes = ['Bytes', 'KB', 'MB', 'GB']
                        const i = Math.floor(Math.log(bytes) / Math.log(k))
                        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
                      }

                      return (
                        <div
                          key={receipt.id}
                          className="flex items-center justify-between p-3 border rounded-md hover:bg-muted/50"
                        >
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            {isImage ? (
                              <Image className="h-5 w-5 text-blue-500 flex-shrink-0" />
                            ) : isPdf ? (
                              <FileText className="h-5 w-5 text-red-500 flex-shrink-0" />
                            ) : (
                              <FileText className="h-5 w-5 text-gray-500 flex-shrink-0" />
                            )}
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate">{receipt.originalName}</p>
                              <p className="text-xs text-muted-foreground">
                                {formatFileSize(receipt.fileSize)} • {formatDate(receipt.createdAt)}
                                {receipt.uploadedBy && (
                                  <> • Uploaded by {receipt.uploadedBy.firstName} {receipt.uploadedBy.lastName}</>
                                )}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => window.open(receipt.filePath, '_blank')}
                            >
                              <Eye className="h-4 w-4 mr-1" />
                              View
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const link = document.createElement('a')
                                link.href = receipt.filePath
                                link.download = receipt.originalName
                                document.body.appendChild(link)
                                link.click()
                                document.body.removeChild(link)
                              }}
                            >
                              <Download className="h-4 w-4 mr-1" />
                              Download
                            </Button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <div className="text-sm text-muted-foreground p-3 border rounded-md bg-muted/30">
                    No receipts uploaded
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Receipts Modal */}
      <Dialog
        open={isEditModalOpen}
        onOpenChange={(open) => {
          setIsEditModalOpen(open)
          if (!open) {
            setSelectedStockOut(null)
            fetchStockOuts() // Refresh to get updated receipts
          }
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Receipts / Proof</DialogTitle>
            <DialogDescription>
              Add or remove receipt files for this Stock Out entry
            </DialogDescription>
          </DialogHeader>
          {selectedStockOut && (
            <div className="space-y-4">
              <ReceiptUpload
                stockOutId={selectedStockOut.id}
                existingFiles={selectedStockOut.receipts?.map((receipt) => ({
                  id: receipt.id,
                  originalName: receipt.originalName,
                  fileName: receipt.fileName,
                  fileType: receipt.fileType,
                  fileSize: receipt.fileSize,
                  filePath: receipt.filePath,
                  createdAt: receipt.createdAt,
                  uploadedBy: receipt.uploadedBy,
                })) || []}
                onFileUploaded={() => {
                  // Refresh stock outs to get updated receipts
                  fetchStockOuts()
                }}
                onFileDeleted={() => {
                  // Refresh stock outs to get updated receipts
                  fetchStockOuts()
                }}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteId}
        title="Delete Stock Out"
        message="Are you sure you want to delete this stock out? This will restore inventory quantities."
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={() => { if (deleteId) handleDelete(deleteId) }}
        onCancel={() => setDeleteId(null)}
      />

      {isReturnModalOpen && selectedStockOutForReturn && (
        <ReturnItemsModal
          open={isReturnModalOpen}
          onClose={() => { setIsReturnModalOpen(false); setSelectedStockOutForReturn(null) }}
          projectId={selectedStockOutForReturn.project?.id ?? ""}
          projectName={selectedStockOutForReturn.project?.name ?? (selectedStockOutForReturn.amc?.contractNo ?? selectedStockOutForReturn.invoice?.invoiceNumber ?? "")}
          returnableItems={selectedStockOutForReturn.items
            .filter(i => i.inventory.inventoryItem.category === "Returnable")
            .map(i => ({
              id:              i.id,
              quantity:        i.quantity,
              serialNumber:    i.serialNumber,
              alreadyReturned: (i as any).returnItems?.reduce((s: number, r: any) => s + r.quantity, 0) ?? 0,
              inventory:       i.inventory,
            }))
          }
          onSuccess={() => fetchStockOuts()}
        />
      )}

      <PlanWarningDialog
        open={isPlanWarningOpen}
        onOpenChange={setIsPlanWarningOpen}
        action="add a stock out"
      />
    </div>
  )
}


