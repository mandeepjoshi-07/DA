"use client"

import React, { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Filter, Search, Thermometer, Package, ArrowUpDown, ArrowUp, ArrowDown, TrendingUp, BarChart2 } from "lucide-react"
import { toast } from "sonner"
import { useFormatting } from "@/lib/hooks/use-formatting"
import api from "@/lib/axios"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import { PaginationControls } from "@/components/ui/pagination-controls"
import {
  computeAbcClasses,
  abcSummaryData,
  prepareChartData,
  computeMinStockRecommendation,
  applyFilters,
  applySort,
  getStockStatus,
  type InventoryItem,
  type AbcClass,
  type AbcFilters,
  type ClassificationMode,
} from "@/lib/inventory/abc-analysis"
import { AbcDistributionChart } from "@/components/inventory/abc-distribution-chart"
import { MinStockRecommendationCell } from "@/components/inventory/min-stock-recommendation-cell"
import { ExportButton } from "@/components/inventory/export-button"
import { ScrollableTable } from "@/components/ui/scrollable-table"

interface Supplier { id: string; name: string }

const ABC_COLORS = {
  A: { bg: "bg-red-50 dark:bg-red-500/10", border: "border-red-200 dark:border-red-500/30", badge: "bg-red-100 text-red-700 border-red-200 dark:bg-red-500/15 dark:text-red-400 dark:border-red-500/30", label: "High Value" },
  B: { bg: "bg-yellow-50 dark:bg-yellow-500/10", border: "border-yellow-200 dark:border-yellow-500/30", badge: "bg-yellow-100 text-yellow-700 border-yellow-200 dark:bg-yellow-500/15 dark:text-yellow-400 dark:border-yellow-500/30", label: "Moderate" },
  C: { bg: "bg-green-50 dark:bg-green-500/10", border: "border-green-200 dark:border-green-500/30", badge: "bg-green-100 text-green-700 border-green-200 dark:bg-green-500/15 dark:text-green-400 dark:border-green-500/30", label: "Low Value" },
}

function getStockBadge(quantity: number, minStock: number) {
  const status = getStockStatus(quantity, minStock)
  if (status === "Out of Stock") return <Badge className="bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-400 text-xs">Out of Stock</Badge>
  if (status === "Low Stock") return <Badge className="bg-yellow-100 text-yellow-800 dark:bg-yellow-500/15 dark:text-yellow-400 text-xs">Low Stock</Badge>
  return <Badge className="bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-400 text-xs">In Stock</Badge>
}

function getItemStatusColor(status: string) {
  switch (status?.toLowerCase()) {
    case "active": return "bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-400"
    case "inactive": return "bg-gray-100 text-gray-800 dark:bg-muted dark:text-muted-foreground"
    case "discontinued": return "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-400"
    default: return "bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-400"
  }
}

const DEFAULT_FILTERS: AbcFilters = {
  category: "all", supplier: "all", status: "all", priceMin: "", priceMax: "", abcClass: "all",
}

export default function AbcAnalysisPage() {
  const { formatCurrency } = useFormatting()
  const [activeTab, setActiveTab] = useState("ac-systems")
  const [classificationMode, setClassificationMode] = useState<ClassificationMode>("value")

  const [acSystems, setAcSystems] = useState<InventoryItem[]>([])
  const [otherItems, setOtherItems] = useState<InventoryItem[]>([])
  const [loading, setLoading] = useState(true)

  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [suppliersLoading, setSuppliersLoading] = useState(false)

  const [sortField, setSortField] = useState<keyof InventoryItem | null>(null)
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc")

  const [acSearchTerm, setAcSearchTerm] = useState("")
  const [acFilters, setAcFilters] = useState<AbcFilters>(DEFAULT_FILTERS)
  const [acPage, setAcPage] = useState(1)
  const [acPageSize, setAcPageSize] = useState(20)

  const [otherSearchTerm, setOtherSearchTerm] = useState("")
  const [otherFilters, setOtherFilters] = useState<AbcFilters>(DEFAULT_FILTERS)
  const [otherPage, setOtherPage] = useState(1)
  const [otherPageSize, setOtherPageSize] = useState(20)

  const fetchAll = async () => {
    setLoading(true)
    try {
      const [acRes, otherRes] = await Promise.all([
        api.get("/api/inventory/stock?tab=ac-systems&limit=500"),
        api.get("/api/inventory/stock?tab=other-items&limit=500"),
      ])
      setAcSystems(acRes.data?.data?.items || [])
      setOtherItems(otherRes.data?.data?.items || [])
    } catch {
      toast.error("Failed to load inventory data")
    } finally {
      setLoading(false)
    }
  }

  const fetchSuppliers = async () => {
    setSuppliersLoading(true)
    try {
      const res = await api.get("/api/suppliers/dropdown")
      setSuppliers(res.data?.data || [])
    } catch {
      // non-fatal
    } finally {
      setSuppliersLoading(false)
    }
  }

  useEffect(() => {
    fetchAll()
    fetchSuppliers()
  }, [])

  const acAbcMap = React.useMemo(() => computeAbcClasses(acSystems, classificationMode), [acSystems, classificationMode])
  const otherAbcMap = React.useMemo(() => computeAbcClasses(otherItems, classificationMode), [otherItems, classificationMode])

  function handleSort(field: keyof InventoryItem) {
    if (sortField === field) setSortDirection(d => d === "asc" ? "desc" : "asc")
    else { setSortField(field); setSortDirection("asc") }
  }

  function SortIcon({ field }: { field: keyof InventoryItem }) {
    if (sortField !== field) return <ArrowUpDown className="h-4 w-4 opacity-50" />
    return sortDirection === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />
  }

  const filteredAcSystems = React.useMemo(() => {
    setAcPage(1)
    return applySort(applyFilters(acSystems, acFilters, acSearchTerm, acAbcMap), sortField, sortDirection)
  }, [acSystems, acSearchTerm, acFilters, acAbcMap, sortField, sortDirection])

  const filteredOtherItems = React.useMemo(() => {
    setOtherPage(1)
    return applySort(applyFilters(otherItems, otherFilters, otherSearchTerm, otherAbcMap), sortField, sortDirection)
  }, [otherItems, otherSearchTerm, otherFilters, otherAbcMap, sortField, sortDirection])

  const acChartData = React.useMemo(() => prepareChartData(abcSummaryData(filteredAcSystems, acAbcMap)), [filteredAcSystems, acAbcMap])
  const otherChartData = React.useMemo(() => prepareChartData(abcSummaryData(filteredOtherItems, otherAbcMap)), [filteredOtherItems, otherAbcMap])

  function getActiveFiltersCount(filters: AbcFilters, search: string) {
    let count = search ? 1 : 0
    Object.values(filters).forEach(v => { if (v && v !== "all" && v !== "") count++ })
    return count
  }

  function AbcSummaryCards({ items, abcMap, activeClass, onFilter }: {
    items: InventoryItem[]; abcMap: Record<string, AbcClass>; activeClass: string; onFilter: (cls: string) => void
  }) {
    const { groups, totalValue } = abcSummaryData(items, abcMap)
    return (
      <div className="grid grid-cols-3 gap-3 mb-4">
        {(["A", "B", "C"] as const).map(cls => {
          const pct = totalValue > 0 ? (groups[cls].value / totalValue * 100).toFixed(1) : "0.0"
          const c = ABC_COLORS[cls]
          return (
            <div
              key={cls}
              onClick={() => onFilter(activeClass === cls ? "all" : cls)}
              className={`rounded-lg border ${c.border} ${c.bg} px-4 py-3 cursor-pointer transition-all ${activeClass === cls ? "ring-2 ring-offset-1 ring-blue-400" : "hover:shadow-sm"}`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className={`text-xs font-bold px-2 py-0.5 rounded ${c.badge}`}>Class {cls}</span>
                <span className="text-xs text-muted-foreground">{c.label}</span>
              </div>
              <div className="text-lg font-bold">{groups[cls].count} items</div>
              <div className="text-xs text-muted-foreground">{pct}% of total value</div>
            </div>
          )
        })}
      </div>
    )
  }

  function AbcBadgeCell({ cls }: { cls: AbcClass | undefined }) {
    if (!cls) return <span className="text-muted-foreground text-xs">-</span>
    const c = ABC_COLORS[cls]
    return <span className={`text-xs font-bold px-2 py-0.5 rounded border ${c.badge}`}>{cls}</span>
  }

  function FiltersPanel({ filters, setFilters, onClear }: {
    filters: AbcFilters
    setFilters: React.Dispatch<React.SetStateAction<AbcFilters>>
    onClear: () => void
  }) {
    return (
      <PopoverContent className="w-80" align="end">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-medium">Advanced Filters</h4>
            <Button variant="ghost" size="sm" onClick={onClear}>Clear All</Button>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Supplier</Label>
              <select
                value={filters.supplier}
                onChange={e => setFilters(p => ({ ...p, supplier: e.target.value }))}
                className="flex h-10 w-full rounded-md border border-gray-300 dark:border-border bg-white dark:bg-background px-3 py-2 text-sm text-gray-700 dark:text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All suppliers</option>
                {suppliersLoading ? <option disabled>Loading...</option> : suppliers.map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <select
                value={filters.status}
                onChange={e => setFilters(p => ({ ...p, status: e.target.value }))}
                className="flex h-10 w-full rounded-md border border-gray-300 dark:border-border bg-white dark:bg-background px-3 py-2 text-sm text-gray-700 dark:text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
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
              <Input placeholder="Min price" type="number" value={filters.priceMin} onChange={e => setFilters(p => ({ ...p, priceMin: e.target.value }))} />
              <Input placeholder="Max price" type="number" value={filters.priceMax} onChange={e => setFilters(p => ({ ...p, priceMax: e.target.value }))} />
            </div>
          </div>
          <Separator />
          <div className="space-y-2">
            <Label>ABC Class</Label>
            <select
              value={filters.abcClass}
              onChange={e => setFilters(p => ({ ...p, abcClass: e.target.value }))}
              className="flex h-10 w-full rounded-md border border-gray-300 dark:border-border bg-white dark:bg-background px-3 py-2 text-sm text-gray-700 dark:text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All classes</option>
              <option value="A">Class A — High Value</option>
              <option value="B">Class B — Moderate</option>
              <option value="C">Class C — Low Value</option>
            </select>
          </div>
        </div>
      </PopoverContent>
    )
  }

  function InventoryTable({ items, abcMap, loading, emptyIcon: EmptyIcon, emptyTitle, emptyDesc, page, onPageChange, pageSize, onPageSizeChange }: {
    items: InventoryItem[]
    abcMap: Record<string, AbcClass>
    loading: boolean
    emptyIcon: React.ElementType
    emptyTitle: string
    emptyDesc: string
    page: number
    onPageChange: (p: number) => void
    pageSize: number
    onPageSizeChange: (s: number) => void
  }) {
    const totalPages = Math.max(1, Math.ceil(items.length / pageSize))
    const pagedItems = items.slice((page - 1) * pageSize, page * pageSize)

    return (
      <>
        <ScrollableTable>
          <Table className="min-w-[900px]">
            <TableHeader>
              <TableRow>
                <TableHead className="cursor-pointer hover:bg-muted/50 min-w-[160px]" onClick={() => handleSort("name")}>
                  <div className="flex items-center gap-2">Item Name <SortIcon field="name" /></div>
                </TableHead>
                <TableHead className="cursor-pointer hover:bg-muted/50" onClick={() => handleSort("category")}>
                  <div className="flex items-center gap-2">Category <SortIcon field="category" /></div>
                </TableHead>
                <TableHead className="cursor-pointer hover:bg-muted/50 text-right" onClick={() => handleSort("quantity")}>
                  <div className="flex items-center justify-end gap-2">Qty <SortIcon field="quantity" /></div>
                </TableHead>
                <TableHead className="cursor-pointer hover:bg-muted/50 text-right" onClick={() => handleSort("unitPrice")}>
                  <div className="flex items-center justify-end gap-2">Unit Price <SortIcon field="unitPrice" /></div>
                </TableHead>
                <TableHead className="text-right">Total Value</TableHead>
                <TableHead>ABC</TableHead>
                <TableHead>Stock Status</TableHead>
                <TableHead>Min Stock</TableHead>
                <TableHead>Item Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8">
                    <div className="flex items-center justify-center gap-2">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-900 dark:border-gray-100" />
                      Loading...
                    </div>
                  </TableCell>
                </TableRow>
              ) : items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                    <EmptyIcon className="mx-auto h-12 w-12 mb-4 opacity-50" />
                    <h3 className="text-lg font-medium mb-2">{emptyTitle}</h3>
                    <p>{emptyDesc}</p>
                  </TableCell>
                </TableRow>
              ) : pagedItems.map(item => {
                const cls = abcMap[item.id]
                const stockStatus = getStockStatus(item.quantity, item.minStock)
                const isAlertRow = cls === "A" && (stockStatus === "Low Stock" || stockStatus === "Out of Stock")
                const recommended = cls ? computeMinStockRecommendation(item, cls) : item.minStock
                const inventoryValue = (item.quantity || 0) * (item.unitPrice ?? item.latestPrice ?? 0)

                return (
                  <TableRow key={item.id} className={isAlertRow ? "bg-red-50 hover:bg-red-100 dark:bg-red-500/10 dark:hover:bg-red-500/15" : ""}>
                    <TableCell>
                      <div>
                        <div className="font-medium">{item.name}</div>
                        {(item.brand || item.model) && (
                          <div className="text-xs text-muted-foreground">
                            {item.brand}{item.model ? ` • ${item.model}` : ""}
                          </div>
                        )}
                        {item.sku && <div className="text-xs text-muted-foreground">SKU: {item.sku}</div>}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div>
                        <div className="text-sm">{item.category}</div>
                        {item.capacity && <div className="text-xs text-muted-foreground">{item.capacity} TR</div>}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="text-sm font-medium">{item.quantity} {item.unit}</span>
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="text-sm">
                        {item.unitPrice != null ? formatCurrency(item.unitPrice) : item.latestPrice != null ? formatCurrency(item.latestPrice) : "-"}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="text-sm font-medium">
                        {inventoryValue > 0 ? formatCurrency(inventoryValue) : "-"}
                      </span>
                    </TableCell>
                    <TableCell><AbcBadgeCell cls={cls} /></TableCell>
                    <TableCell>{getStockBadge(item.quantity, item.minStock)}</TableCell>
                    <TableCell>
                      <MinStockRecommendationCell current={item.minStock} recommended={recommended} />
                    </TableCell>
                    <TableCell>
                      <Badge className={getItemStatusColor(item.status)}>
                        {item.status ? item.status.charAt(0).toUpperCase() + item.status.slice(1) : "Active"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </ScrollableTable>
        {!loading && items.length > 0 && (
          <div className="py-3 border-t">
            <PaginationControls
              currentPage={page}
              totalPages={totalPages}
              pageSize={pageSize}
              totalItems={items.length}
              onPageChange={onPageChange}
              onPageSizeChange={(s) => { onPageSizeChange(s); onPageChange(1) }}
            />
          </div>
        )}
      </>
    )
  }

  return (
    <div className="space-y-6 py-6 px-4">
      {/* Header */}
      <div className="flex justify-between items-start flex-wrap gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold tracking-tight">ABC Inventory Analysis</h1>
            <PageInfoTooltip pageKey="abc-analysis" />
          </div>
          <p className="text-muted-foreground">
            Classify inventory by consumption value — Class A (top 80%), B (next 15%), C (bottom 5%)
          </p>
          <p className="text-xs text-muted-foreground">
            Mode: <span className="font-medium text-foreground">
              {classificationMode === "value" ? "Value-Based (Qty × Price)" : "Consumption-Based (Qty only)"}
            </span>
          </p>
        </div>
        <ToggleGroup
          type="single"
          value={classificationMode}
          onValueChange={v => { if (v) setClassificationMode(v as ClassificationMode) }}
          className="border rounded-lg p-1"
        >
          <ToggleGroupItem value="value" className="text-xs px-3 gap-1.5">
            <TrendingUp className="h-3.5 w-3.5" />
            Value-Based
          </ToggleGroupItem>
          <ToggleGroupItem value="consumption" className="text-xs px-3 gap-1.5">
            <BarChart2 className="h-3.5 w-3.5" />
            Consumption-Based
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full h-auto grid-cols-2 gap-2">
          <TabsTrigger value="ac-systems" className="flex items-center gap-2 justify-center text-sm px-3">
            <Thermometer className="h-4 w-4 shrink-0" />
            <span className="truncate">AC/VRF/VRV Systems ({acSystems.length})</span>
          </TabsTrigger>
          <TabsTrigger value="other-items" className="flex items-center gap-2 justify-center text-sm px-3">
            <Package className="h-4 w-4 shrink-0" />
            <span className="truncate">Other Inventory ({otherItems.length})</span>
          </TabsTrigger>
        </TabsList>

        {/* ── AC/VRF/VRV Systems ── */}
        <TabsContent value="ac-systems" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-4">
              <div>
                <CardTitle>AC/VRF/VRV Systems</CardTitle>
                <CardDescription>ABC analysis of your air conditioning systems inventory</CardDescription>
              </div>
              <ExportButton
                items={filteredAcSystems}
                abcMap={acAbcMap}
                summary={abcSummaryData(filteredAcSystems, acAbcMap)}
                tabName="ac-systems"
                formatCurrency={formatCurrency}
              />
            </CardHeader>
            <CardContent>
              {/* Chart */}
              <AbcDistributionChart data={acChartData} formatCurrency={formatCurrency} />

              {/* Summary Cards */}
              <AbcSummaryCards
                items={acSystems}
                abcMap={acAbcMap}
                activeClass={acFilters.abcClass}
                onFilter={cls => setAcFilters(p => ({ ...p, abcClass: cls }))}
              />

              {/* Filters */}
              <div className="flex items-center gap-3 mb-4">
                <div className="relative flex-1">
                  <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search by name, brand, model, supplier..."
                    value={acSearchTerm}
                    onChange={e => setAcSearchTerm(e.target.value)}
                    className="pl-8"
                  />
                </div>
                <select
                  value={acFilters.category}
                  onChange={e => setAcFilters(p => ({ ...p, category: e.target.value }))}
                  className="h-10 w-[160px] rounded-md border border-gray-300 dark:border-border bg-white dark:bg-background px-3 py-2 text-sm text-gray-700 dark:text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 shrink-0"
                >
                  <option value="all">All categories</option>
                  <option value="AC Systems">AC Systems</option>
                  <option value="VRF">VRF</option>
                  <option value="VRV">VRV</option>
                  <option value="Chiller">Chiller</option>
                  <option value="Split System">Split System</option>
                  <option value="Package Unit">Package Unit</option>
                </select>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="flex items-center gap-2 bg-transparent shrink-0">
                      <Filter className="h-4 w-4" />
                      Filters
                      {getActiveFiltersCount(acFilters, acSearchTerm) > 0 && (
                        <Badge variant="secondary" className="ml-1">{getActiveFiltersCount(acFilters, acSearchTerm)}</Badge>
                      )}
                    </Button>
                  </PopoverTrigger>
                  <FiltersPanel
                    filters={acFilters}
                    setFilters={setAcFilters}
                    onClear={() => { setAcFilters(DEFAULT_FILTERS); setAcSearchTerm("") }}
                  />
                </Popover>
              </div>

              <InventoryTable
                items={filteredAcSystems}
                abcMap={acAbcMap}
                loading={loading}
                emptyIcon={Thermometer}
                emptyTitle={acSearchTerm || Object.values(acFilters).some(v => v !== "all" && v !== "") ? "No AC systems found" : "No AC systems in inventory"}
                emptyDesc={acSearchTerm || Object.values(acFilters).some(v => v !== "all" && v !== "") ? "Try adjusting your search or filters." : "AC systems will appear here once added to inventory."}
                page={acPage}
                onPageChange={setAcPage}
                pageSize={acPageSize}
                onPageSizeChange={(s) => { setAcPageSize(s); setAcPage(1) }}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Other Inventory ── */}
        <TabsContent value="other-items" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-4">
              <div>
                <CardTitle>Other Inventory Items</CardTitle>
                <CardDescription>ABC analysis of ductwork, fittings, equipment, and other HVAC components</CardDescription>
              </div>
              <ExportButton
                items={filteredOtherItems}
                abcMap={otherAbcMap}
                summary={abcSummaryData(filteredOtherItems, otherAbcMap)}
                tabName="other-inventory"
                formatCurrency={formatCurrency}
              />
            </CardHeader>
            <CardContent>
              {/* Chart */}
              <AbcDistributionChart data={otherChartData} formatCurrency={formatCurrency} />

              {/* Summary Cards */}
              <AbcSummaryCards
                items={otherItems}
                abcMap={otherAbcMap}
                activeClass={otherFilters.abcClass}
                onFilter={cls => setOtherFilters(p => ({ ...p, abcClass: cls }))}
              />

              {/* Filters */}
              <div className="flex items-center gap-3 mb-4">
                <div className="relative flex-1">
                  <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search by name, category, supplier..."
                    value={otherSearchTerm}
                    onChange={e => setOtherSearchTerm(e.target.value)}
                    className="pl-8"
                  />
                </div>
                <select
                  value={otherFilters.category}
                  onChange={e => setOtherFilters(p => ({ ...p, category: e.target.value }))}
                  className="h-10 w-[160px] rounded-md border border-gray-300 dark:border-border bg-white dark:bg-background px-3 py-2 text-sm text-gray-700 dark:text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 shrink-0"
                >
                  <option value="all">All categories</option>
                  <option value="Ductwork">Ductwork</option>
                  <option value="Fittings">Fittings</option>
                  <option value="Insulation">Insulation</option>
                  <option value="Controls">Controls</option>
                  <option value="Refrigerants">Refrigerants</option>
                  <option value="Equipment">Equipment</option>
                  <option value="Tools">Tools</option>
                  <option value="Hardware">Hardware</option>
                  <option value="Returnable">Returnable</option>
                </select>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="flex items-center gap-2 bg-transparent shrink-0">
                      <Filter className="h-4 w-4" />
                      Filters
                      {getActiveFiltersCount(otherFilters, otherSearchTerm) > 0 && (
                        <Badge variant="secondary" className="ml-1">{getActiveFiltersCount(otherFilters, otherSearchTerm)}</Badge>
                      )}
                    </Button>
                  </PopoverTrigger>
                  <FiltersPanel
                    filters={otherFilters}
                    setFilters={setOtherFilters}
                    onClear={() => { setOtherFilters(DEFAULT_FILTERS); setOtherSearchTerm("") }}
                  />
                </Popover>
              </div>

              <InventoryTable
                items={filteredOtherItems}
                abcMap={otherAbcMap}
                loading={loading}
                emptyIcon={Package}
                emptyTitle={otherSearchTerm || Object.values(otherFilters).some(v => v !== "all" && v !== "") ? "No items found" : "No other inventory items"}
                emptyDesc={otherSearchTerm || Object.values(otherFilters).some(v => v !== "all" && v !== "") ? "Try adjusting your search or filters." : "Items will appear here once added to inventory."}
                page={otherPage}
                onPageChange={setOtherPage}
                pageSize={otherPageSize}
                onPageSizeChange={(s) => { setOtherPageSize(s); setOtherPage(1) }}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
