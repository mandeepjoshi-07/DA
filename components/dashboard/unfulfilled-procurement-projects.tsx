"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Search, AlertTriangle, Package } from "lucide-react"
import Link from "next/link"
import React, { useState, useEffect, useMemo, useCallback, useRef } from "react"
import api from "@/lib/axios"
import { useDebounce } from "@/hooks/use-debounce"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { ChevronDown, ChevronRight } from "lucide-react"
import { PaginationControls } from "@/components/ui/pagination-controls"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

interface UnfulfilledItem {
  id: string
  inventoryItemId?: string | null
  itemName: string
  itemCategory: string
  requiredQuantity: number
  availableQuantity: number
  remainingQuantity: number
  blockedQuantity: number
  quantityIssued: number
  unit: string
  status: string
  statusLabel?: string
  inventory: any
}

interface Procurement {
  procurementId: string
  procurementStatus: string
  procurementStatusLabel?: string
  stage: {
    id: string
    name: string
    title: string
  }
  unfulfilledItems: UnfulfilledItem[]
  unfulfilledItemsCount: number
}

interface ProjectWithUnfulfilledItems {
  projectId: string
  projectName: string
  projectStatus: string
  projectStatusLabel?: string
  clientName: string | null
  location: string
  createdAt: string
  procurements: Procurement[]
  totalUnfulfilledItems: number
  totalRequired: number
  totalAvailable: number
  totalRemaining: number
  totalShortage: number
}

interface ItemWithProjects {
  inventoryItemId: string | null
  itemName: string
  itemCategory: string
  unit: string
  totalAvailable: number
  totalBlocked: number
  totalIssued: number
  totalShortage: number
  projects: Array<{
    projectId: string
    projectName: string
    procurementId: string
    stageName: string
    requiredQuantity: number
    blockedQuantity: number
    quantityIssued: number
  }>
}

interface UnfulfilledProcurementProjectsProps {
  loading?: boolean
}

export function UnfulfilledProcurementProjects({
  loading = false,
}: UnfulfilledProcurementProjectsProps) {
  const [items, setItems] = useState<ItemWithProjects[]>([])
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
    hasNext: false,
    hasPrev: false,
  })
  const [isLoading, setIsLoading] = useState(true)
  const [tableLoading, setTableLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set())
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(10)
  const [categoryFilter, setCategoryFilter] = useState("all")
  const isInitialLoadRef = useRef(true)
  const filterChangeRef = useRef(false)
  const debouncedSearchTerm = useDebounce(searchTerm, 500)

  const fetchItems = useCallback(async (page: number, isFilterChange = false) => {
    try {
      // Use table loading for filtering, full loading only for initial load
      if (isInitialLoadRef.current) {
        setIsLoading(true)
        setTableLoading(false)
      } else {
        setTableLoading(true)
        setIsLoading(false)
      }

      const params = new URLSearchParams()
      params.append("page", page.toString())
      params.append("limit", itemsPerPage.toString())
      if (statusFilter !== "all") {
        params.append("status", statusFilter)
      }
      if (categoryFilter !== "all") {
        params.append("category", categoryFilter)
      }
      if (debouncedSearchTerm) {
        params.append("search", debouncedSearchTerm)
      }

      const response = await api.get(
        `/api/procurement/projects/unfulfilled?${params.toString()}`
      )

      if (response.data.success) {
        setItems(response.data.data || [])
        if (response.data.pagination) {
          setPagination(response.data.pagination)
        }
        // Reset to page 1 when filters change
        if (isFilterChange) {
          setCurrentPage(1)
        }
      }
    } catch (error) {
      console.error("Error fetching unfulfilled procurement items:", error)
    } finally {
      setIsLoading(false)
      setTableLoading(false)
      isInitialLoadRef.current = false
    }
  }, [statusFilter, categoryFilter, debouncedSearchTerm, itemsPerPage])

  // Initial load
  useEffect(() => {
    fetchItems(1)
  }, [fetchItems])

  // Handle filter/pageSize changes - reset to page 1
  useEffect(() => {
    if (!isInitialLoadRef.current) {
      filterChangeRef.current = true
      setCurrentPage(1)
      fetchItems(1, true)
    }
  }, [statusFilter, categoryFilter, debouncedSearchTerm, itemsPerPage, fetchItems])

  // Handle pagination changes
  useEffect(() => {
    if (!isInitialLoadRef.current && !filterChangeRef.current && currentPage > 0) {
      fetchItems(currentPage, false)
    }
  }, [currentPage, fetchItems])

  const toggleItem = (itemKey: string) => {
    const newExpanded = new Set(expandedItems)
    if (newExpanded.has(itemKey)) {
      newExpanded.delete(itemKey)
    } else {
      newExpanded.add(itemKey)
    }
    setExpandedItems(newExpanded)
  }

  const getStatusVariant = (status: string) => {
    switch (status.toLowerCase()) {
      case "completed":
        return "default"
      case "in progress":
      case "active":
        return "secondary"
      case "pending":
        return "outline"
      case "blocked":
        return "destructive"
      default:
        return "outline"
    }
  }

  const displayLoading = loading || isLoading

  if (displayLoading && items.length === 0) {
    return (
      <Card className="h-full flex flex-col">
        <CardHeader className="flex-shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <Skeleton className="h-6 w-48 mb-2" />
              <Skeleton className="h-4 w-64" />
            </div>
            <div className="flex items-center gap-2">
              <Skeleton className="h-8 w-20" />
              <Skeleton className="h-8 w-20" />
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex-1 overflow-hidden">
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-3 border rounded-lg gap-3 flex-shrink-0"
              >
                <div className="space-y-1 flex-1 min-w-0">
                  <Skeleton className="h-5 w-32" />
                  <Skeleton className="h-4 w-48" />
                </div>
                <Skeleton className="h-8 w-8 rounded" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="h-full flex flex-col">
      <CardHeader className="flex-shrink-0">
        <div className="flex flex-col gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-orange-500" />
              Procurement Items with Shortages
            </CardTitle>
            <CardDescription>
              Items grouped by inventory with aggregated quantities and project details
            </CardDescription>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search items..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-full sm:w-[180px]">
                <SelectValue placeholder="All Categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                <SelectItem value="AC Systems">AC Systems</SelectItem>
                <SelectItem value="Ductwork">Ductwork</SelectItem>
                <SelectItem value="Fittings">Fittings</SelectItem>
                <SelectItem value="Insulation">Insulation</SelectItem>
                <SelectItem value="Controls">Controls</SelectItem>
                <SelectItem value="Refrigerants">Refrigerants</SelectItem>
                <SelectItem value="Equipment">Equipment</SelectItem>
                <SelectItem value="Tools">Tools</SelectItem>
                <SelectItem value="Hardware">Hardware</SelectItem>
                <SelectItem value="Returnable">Returnable</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden">
        {items.length === 0 && !tableLoading ? (
          <div className="text-center py-8 text-muted-foreground h-full flex items-center justify-center">
            <div>
              <Package className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
              <p className="font-medium">No items with shortages</p>
              <p className="text-sm">All procurement items are fulfilled</p>
            </div>
          </div>
        ) : (
          <div className="relative">
            {tableLoading && (
              <div className="absolute inset-0 bg-background/50 backdrop-blur-sm z-10 flex items-center justify-center">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                  Loading...
                </div>
              </div>
            )}
            <div className="overflow-y-auto max-h-[600px] pr-2">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[50px]"></TableHead>
                    <TableHead>Item Name</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Available Qty</TableHead>
                    <TableHead className="text-right">Blocked Qty</TableHead>
                    <TableHead className="text-right">Issued Qty</TableHead>
                    <TableHead className="text-right">Shortage</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tableLoading && items.length === 0 ? (
                    Array.from({ length: itemsPerPage }).map((_, i) => (
                      <TableRow key={i}>
                        <TableCell colSpan={7}>
                          <div className="flex items-center space-x-4">
                            <Skeleton className="h-4 w-4" />
                            <Skeleton className="h-4 w-32" />
                            <Skeleton className="h-4 w-24" />
                            <Skeleton className="h-4 w-20 ml-auto" />
                            <Skeleton className="h-4 w-20" />
                            <Skeleton className="h-4 w-20" />
                            <Skeleton className="h-4 w-20" />
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    items.map((item) => {
                      const itemKey = item.inventoryItemId || `${item.itemName}_${item.itemCategory}`
                      const isExpanded = expandedItems.has(itemKey)
                      return (
                        <React.Fragment key={itemKey}>
                      <TableRow className="hover:bg-muted/50">
                        <TableCell>
                          <Collapsible
                            open={isExpanded}
                            onOpenChange={() => toggleItem(itemKey)}
                          >
                            <CollapsibleTrigger asChild>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 w-6 p-0"
                              >
                                {isExpanded ? (
                                  <ChevronDown className="h-4 w-4" />
                                ) : (
                                  <ChevronRight className="h-4 w-4" />
                                )}
                              </Button>
                            </CollapsibleTrigger>
                          </Collapsible>
                        </TableCell>
                        <TableCell className="font-medium">{item.itemName}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">
                            {item.itemCategory}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">{item.totalAvailable} {item.unit}</TableCell>
                        <TableCell className="text-right">{item.totalBlocked} {item.unit}</TableCell>
                        <TableCell className="text-right">{item.totalIssued} {item.unit}</TableCell>
                        <TableCell className="text-right">
                          {item.totalShortage > 0 ? (
                            <span className="text-orange-600 font-medium">
                              {item.totalShortage} {item.unit}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">0 {item.unit}</span>
                          )}
                        </TableCell>
                      </TableRow>
                      {isExpanded && (
                        <TableRow>
                          <TableCell colSpan={7} className="p-0">
                            <div className="bg-muted/30 p-4">
                              <div className="space-y-2">
                                <div className="text-sm font-medium mb-3">Projects using this item:</div>
                                <div className="space-y-2">
                                  {item.projects.map((project, idx) => (
                                    <div
                                      key={`${project.projectId}-${project.procurementId}-${idx}`}
                                      className="bg-background rounded-md p-3 border"
                                    >
                                      <div className="flex items-start justify-between">
                                        <div className="flex-1">
                                          <Link href={`/projects/${project.projectId}`}>
                                            <span className="font-medium text-sm hover:text-blue-600 cursor-pointer">
                                              {project.projectName}
                                            </span>
                                          </Link>
                                          <p className="text-xs text-muted-foreground mt-1">
                                            Stage: {project.stageName}
                                          </p>
                                        </div>
                                        <div className="flex items-center gap-4 text-xs text-muted-foreground">
                                          <span>
                                            Required: <span className="font-medium text-foreground">{project.requiredQuantity} {item.unit}</span>
                                          </span>
                                          <span>
                                            Blocked: <span className="font-medium text-foreground">{project.blockedQuantity} {item.unit}</span>
                                          </span>
                                          <span>
                                            Issued: <span className="font-medium text-foreground">{project.quantityIssued} {item.unit}</span>
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          </TableCell>
                        </TableRow>
                        )}
                      </React.Fragment>
                      )
                    })
                  )}
                </TableBody>
              </Table>
            </div>
            {pagination.total > 0 && (
              <div className="border-t pt-3 mt-4">
                <PaginationControls
                  currentPage={pagination.page}
                  totalPages={pagination.totalPages}
                  pageSize={itemsPerPage}
                  totalItems={pagination.total}
                  onPageChange={(p) => {
                    filterChangeRef.current = false
                    setCurrentPage(p)
                  }}
                  onPageSizeChange={(s) => {
                    setItemsPerPage(s)
                    filterChangeRef.current = true
                    setCurrentPage(1)
                  }}
                />
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

