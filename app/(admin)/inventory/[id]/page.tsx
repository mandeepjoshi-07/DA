"use client"

import React, { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ArrowLeft, Loader2, Hash, CheckCircle2, XCircle, Search, X } from "lucide-react"
import { useFormatting } from "@/lib/hooks/use-formatting"
import api from "@/lib/axios"
import { toast } from "sonner"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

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
    supplier?: {
      id: string
      name: string
    } | null
    price?: number | null
    inventoryId?: string
    createdAt?: string
    updatedAt?: string
  }>
  serialNumbersTotal?: Array<{
    id: string
    serialNumber: string
    isBlocked?: boolean
    supplier?: {
      id: string
      name: string
    } | null
    price?: number | null
    inventoryId?: string
  }>
  serialNumbersCount?: number
  latestPrice?: number
  latestPriceDate?: string | null
  createdAt: string
  updatedAt: string
}

const COUNTABLE_UNITS = new Set(["piece", "pieces", "pcs", "pc", "nos", "no.", "unit", "units", "each", "set", "sets", "box", "boxes", "roll", "rolls", "bag", "bags", "bundle", "bundles"])
function formatQty(qty: number, unit: string): string {
  const u = (unit || "").toLowerCase().trim()
  return COUNTABLE_UNITS.has(u) || u === "" ? String(Math.round(qty)) : String(qty)
}

export default function InventoryDetailsPage() {
  const params = useParams()
  const router = useRouter()
  const { formatCurrency, formatIndianCurrency, preferences, formatDate } = useFormatting()
  const [item, setItem] = useState<InventoryItem | null>(null)
  const [loading, setLoading] = useState(true)
  const [serialFilter, setSerialFilter] = useState<'active' | 'sold' | 'all'>('active') // Default to available
  const [searchTerm, setSearchTerm] = useState("")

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

  useEffect(() => {
    const fetchItem = async () => {
      try {
        setLoading(true)
        const response = await api.get(`/api/inventory/stock/${params.id}`)
        if (response.data?.success) {
          setItem(response.data.data)
        } else {
          toast.error(response.data?.error || "Failed to fetch inventory item")
          router.push("/inventory")
        }
      } catch (error) {
        console.error("Error fetching inventory item:", error)
        toast.error("Failed to fetch inventory item")
        router.push("/inventory")
      } finally {
        setLoading(false)
      }
    }

    if (params.id) {
      fetchItem()
    }
  }, [params.id, router])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  if (!item) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <p className="text-lg font-medium">Inventory item not found</p>
          <Button onClick={() => router.push("/inventory")} className="mt-4">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Inventory
          </Button>
        </div>
      </div>
    )
  }

  // Filter serial numbers based on search and status
  // Always use serialNumbersTotal for filtering (contains all serial numbers)
  const allSerialNumbers = item.serialNumbersTotal || item.serialNumbers || []
  
  const filteredSerialNumbers = allSerialNumbers.filter((sn: any) => {
    // Status filter - handle various isBlocked value types
    if (serialFilter === 'active') {
      // Available = not blocked (isBlocked is false, undefined, null, 0, or falsy)
      // Only exclude if explicitly true, 1, or "true"
      const isBlocked = sn.isBlocked === true || sn.isBlocked === 1 || sn.isBlocked === "true"
      if (isBlocked) return false
    } else if (serialFilter === 'sold') {
      // Sold = blocked (isBlocked is true, 1, or "true")
      const isBlocked = sn.isBlocked === true || sn.isBlocked === 1 || sn.isBlocked === "true"
      if (!isBlocked) return false
    }
    // 'all' shows everything (no filter applied)

    // Search filter - search by serial number or supplier name
    if (searchTerm && searchTerm.trim()) {
      const searchLower = searchTerm.toLowerCase().trim()
      const serialNumberMatch = (sn.serialNumber?.toLowerCase() || '').includes(searchLower)
      const supplierMatch = (sn.supplier?.name?.toLowerCase() || '').includes(searchLower)
      
      if (!serialNumberMatch && !supplierMatch) return false
    }

    return true
  })

  const clearFilters = () => {
    setSearchTerm("")
    setSerialFilter("active")
  }

  const hasActiveFilters = searchTerm || serialFilter !== "active"


  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.push("/inventory")}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold">{item.name}</h1>
          <p className="text-muted-foreground">Inventory Item Details</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Item Information</CardTitle>
          <CardDescription>Detailed information about this inventory item</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Item Name</Label>
                  <div className="text-sm">{item.name}</div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Category</Label><br></br>
                  {/* <Badge variant="outline" className="mt-1">{item.category}</Badge> */}
                   <div className="text-sm">{item.category}</div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Supplier</Label>
                  {item.suppliers && item.suppliers.length > 1 ? (
                    <div className="text-sm">
                      {item.suppliers.length} supplier(s)
                    </div>
                  ) : (
                    <div className="text-sm">{item.supplier?.name || "-"}</div>
                  )}
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Unit</Label>
                  <div className="text-sm">{item.unit}</div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Status</Label>
                  <div className="mt-1">
                    {/* <Badge
                      variant={
                        item.status === "active"
                          ? "default"
                          : item.status === "inactive"
                            ? "secondary"
                            : "destructive"
                      }
                    >
                      {item.status
                        ? item.status.charAt(0).toUpperCase() + item.status.slice(1)
                        : "Unknown"}
                    </Badge> */}
                    <div className="text-sm">
  {item.status
    ? item.status.charAt(0).toUpperCase() + item.status.slice(1)
    : "Unknown"}
</div>
                  </div>
                </div>
              </div>
              <div className="space-y-4">
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Stock Status</Label>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-sm">
                      {item.capacity && item.unit !== "TR"
                        ? `${formatQty(item.quantity * item.capacity, item.unit)} ${item.unit}`
                        : `${formatQty(item.quantity, item.unit)} ${item.unit}`}
                      {item.capacity && item.unit !== "TR" && (
                        <span className="text-muted-foreground text-xs ml-1">({Math.round(item.quantity)} pcs)</span>
                      )}
                    </span>
                    {getStockBadge(item.quantity, item.minStock)}
                  </div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Minimum Stock</Label>
                  <div className="text-sm">
                    {formatQty(item.minStock, item.unit)} {item.unit}
                  </div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Blocked Quantity</Label>
                  <div className="text-sm">
                    {formatQty(item.blockQty || 0, item.unit)} {item.unit}
                  </div>
                </div>
                {(item.category === "AC Systems" || item.category === "Equipment") &&
                  item.capacity && (
                    <div>
                      <Label className="text-sm font-medium text-muted-foreground">Capacity</Label>
                      <div className="text-sm">{item.capacity} TR</div>
                    </div>
                  )}
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Location</Label>
                  <div className="text-sm">{item.location || "-"}</div>
                </div>

              </div>
              <div className="space-y-4">
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Last Updated</Label>
                  <div className="text-sm">{formatDate(item.updatedAt)}</div>
                </div>
              </div>
            <div>
              <Label className="text-sm font-medium text-muted-foreground">Description</Label>
              <div className="text-sm mt-1">{item.description || "-"}</div>
            </div>
            </div>
            {item.suppliers && item.suppliers.length > 1 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Suppliers</CardTitle>
                  <CardDescription>
                    This item is purchased from multiple suppliers
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Supplier Name</TableHead>
                        {/* <TableHead>Quantity</TableHead>
                        <TableHead>Blocked Quantity</TableHead> */}
                        <TableHead>Available Quantity</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {item.suppliers.map((supplier) => {
                        const availableQty = supplier.quantity - supplier.blockQty
                        return (
                          <TableRow key={supplier.id}>
                            <TableCell className="font-medium">{supplier.name}</TableCell>
                            {/* <TableCell>
                              {supplier.quantity} {item.unit}
                            </TableCell>
                            <TableCell>
                              {supplier.blockQty} {item.unit}
                            </TableCell> */}
                            <TableCell>
                              <span className={availableQty > 0 ? "text-green-600 font-medium" : "text-muted-foreground"}>
                                {formatQty(availableQty, item.unit)} {item.unit}
                              </span>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                      <TableRow className="bg-muted/50 font-semibold">
                        <TableCell>Total</TableCell>
                        {/* <TableCell>
                          {item.quantity} {item.unit}
                        </TableCell>
                        <TableCell>
                          {item.blockQty || 0} {item.unit}
                        </TableCell> */}
                        <TableCell>
                          <span className="font-semibold">
                            {formatQty(item.quantity - (item.blockQty || 0), item.unit)} {item.unit}
                          </span>
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}
            {((item.serialNumbersCount && item.serialNumbersCount > 0) || (item.serialNumbersTotal && item.serialNumbersTotal.length > 0)) && (
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Hash className="h-5 w-5 text-muted-foreground" />
                      <CardTitle className="text-lg">Serial Numbers</CardTitle>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <CheckCircle2 className="h-4 w-4 text-green-600" />
                        <span>
                          {allSerialNumbers.filter((sn: any) => !sn.isBlocked).length} Available
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <XCircle className="h-4 w-4 text-red-600" />
                        <span>
                          {allSerialNumbers.filter((sn: any) => sn.isBlocked === true).length} Sold
                        </span>
                      </div>
                      <Badge variant="outline" className="font-semibold">
                        Total: {allSerialNumbers.length}
                      </Badge>
                    </div>
                  </div>
                  <CardDescription>
                    Manage and track serial numbers for this inventory item
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {/* Filter Bar */}
                  <div className="mb-6 p-4 border rounded-lg bg-muted/30">
                    <div className="flex flex-col sm:flex-row gap-4 items-end">
                      {/* Search Input */}
                      <div className="flex-1 w-full">
                        <Label className="text-sm font-medium mb-2 block">Search Serial Numbers</Label>
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            placeholder="Search by serial number or supplier name..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="pl-9"
                          />
                        </div>
                      </div>

                      {/* Status Dropdown */}
                      <div className="w-full sm:w-[180px]">
                        <Label className="text-sm font-medium mb-2 block">Filter by Status</Label>
                        <Select value={serialFilter} onValueChange={(value: 'active' | 'sold' | 'all') => setSerialFilter(value)}>
                          <SelectTrigger>
                            <SelectValue placeholder="All" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">All</SelectItem>
                            <SelectItem value="active">Available</SelectItem>
                            <SelectItem value="sold">Sold</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Clear Filters Button */}
                      {hasActiveFilters && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={clearFilters}
                          className="flex items-center gap-2 h-10"
                        >
                          <X className="h-4 w-4" />
                          Clear
                        </Button>
                      )}
                    </div>

                    {/* Results Count */}
                    {hasActiveFilters && (
                      <div className="text-sm text-muted-foreground mt-3">
                        Showing {filteredSerialNumbers.length} of {allSerialNumbers.length} serial numbers
                      </div>
                    )}
                  </div>

                  {/* Serial Numbers Grid */}
                  {filteredSerialNumbers.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <p>No serial numbers found matching your filters.</p>
                      {hasActiveFilters && (
                        <Button
                          variant="link"
                          onClick={clearFilters}
                          className="mt-2"
                        >
                          Clear filters
                        </Button>
                      )}
                    </div>
                  ) : (
                    <div className="max-h-[600px] overflow-y-auto pr-2">
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                        {filteredSerialNumbers.map((sn: any, index: number) => (
                        <div
                          key={sn.id}
                          className="rounded-lg border bg-card p-4 hover:bg-muted/30 transition-colors"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-2">
                                <Hash className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                                <span className="font-mono text-sm font-medium truncate">
                                  {sn.serialNumber}
                                </span>
                              </div>
                              <div className="space-y-1">
                                {sn.supplier && (
                                  <div className="text-xs text-muted-foreground">
                                    Supplier: <span className="font-medium">{sn.supplier.name}</span>
                                  </div>
                                )}
                                {sn.price !== null && sn.price !== undefined && (
                                  <div className="text-xs text-muted-foreground">
                                    {(item as any).latestTaxRate > 0 ? (
                                      <>
                                        <span>Base: </span>
                                        <span className="font-medium">
                                          {preferences.currency === "INR" ? formatIndianCurrency(sn.price) : formatCurrency(sn.price)}
                                        </span>
                                        <span className="mx-1">·</span>
                                        <span>Total (GST {(item as any).latestTaxRate}%): </span>
                                        <span className="font-medium">
                                          {preferences.currency === "INR"
                                            ? formatIndianCurrency(Math.round(sn.price * (1 + (item as any).latestTaxRate / 100) * 100) / 100)
                                            : formatCurrency(Math.round(sn.price * (1 + (item as any).latestTaxRate / 100) * 100) / 100)}
                                        </span>
                                      </>
                                    ) : (
                                      <>
                                        <span>Price: </span>
                                        <span className="font-medium">
                                          {preferences.currency === "INR" ? formatIndianCurrency(sn.price) : formatCurrency(sn.price)}
                                        </span>
                                      </>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="flex-shrink-0">
                              {sn.isBlocked ? (
                                <Badge
                                  variant="destructive"
                                  className="text-xs font-medium px-2 py-1"
                                >
                                  <XCircle className="h-3 w-3 mr-1" />
                                  Sold
                                </Badge>
                              ) : (
                                <Badge
                                  variant="outline"
                                  className="text-xs font-medium px-2 py-1 border-green-200 text-green-700 bg-green-50"
                                >
                                  <CheckCircle2 className="h-3 w-3 mr-1" />
                                  Available
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

          </div>
        </CardContent>
      </Card>
    </div>
  )
}

