"use client"

import React, { useState, useEffect, useCallback, useMemo } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  RotateCcw, Search, Package, CheckCircle2, Clock, AlertTriangle,
  ChevronDown, ChevronRight, Layers, List, Plus, FolderOpen,
  ChevronLeft, ChevronsLeft, ChevronsRight,
} from "lucide-react"
import api from "@/lib/axios"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { ReturnItemsModal } from "@/components/stock-out/return-items-modal"
import { RecordReturnModal, type PendingReturnItem } from "@/components/stock-out/record-return-modal"
import { ScrollableTable } from "@/components/ui/scrollable-table"

interface Project { id: string; name: string; clientName: string }

interface ReturnableRow {
  stockOutId:     string
  stockOutItemId: string
  date:           string
  stockOutType:   string
  project:        { id: string; name: string; clientName: string } | null
  reference:      string
  clientName:     string
  issuedBy:       { firstName: string; lastName: string } | null
  itemName:       string
  category:       string
  unit:           string
  capacity:       number | null
  inventoryId:    string
  serialNumber:   string
  issued:         number
  returned:       number
  remaining:      number
  status:         "out" | "partial" | "returned"
  returnItems:    { quantity: number; condition: string; returnedAt: string }[]
}

interface ProductGroup {
  itemName:       string
  category:       string
  unit:           string
  capacity:       number | null
  totalIssued:    number
  totalReturned:  number
  totalRemaining: number
  goodQty:        number
  damagedQty:     number
  status:         "out" | "partial" | "returned"
  rows:           ReturnableRow[]
}

function displayQty(qty: number, capacity: number | null, unit: string): string {
  if (capacity && unit !== "TR") return `${qty * capacity} ${unit}`
  return `${qty}${unit ? ` ${unit}` : ""}`
}

function statusBadge(status: ReturnableRow["status"]) {
  if (status === "returned")
    return <Badge className="bg-green-100 text-green-700 border-green-200 dark:bg-green-500/15 dark:text-green-400 dark:border-green-500/30 border gap-1"><CheckCircle2 className="h-3 w-3" />Returned</Badge>
  if (status === "partial")
    return <Badge className="bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/30 border gap-1"><AlertTriangle className="h-3 w-3" />Partial</Badge>
  return <Badge className="bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-400 dark:border-blue-500/30 border gap-1"><Clock className="h-3 w-3" />Out</Badge>
}

function buildProductGroups(rows: ReturnableRow[]): ProductGroup[] {
  const map = new Map<string, ProductGroup>()
  for (const row of rows) {
    if (!map.has(row.itemName)) {
      map.set(row.itemName, {
        itemName: row.itemName, category: row.category, unit: row.unit,
        capacity: row.capacity,
        totalIssued: 0, totalReturned: 0, totalRemaining: 0,
        goodQty: 0, damagedQty: 0, status: "out", rows: [],
      })
    }
    const g = map.get(row.itemName)!
    g.totalIssued    += row.issued
    g.totalReturned  += row.returned
    g.totalRemaining += row.remaining
    for (const r of row.returnItems) {
      if (r.condition === "damaged") g.damagedQty += r.quantity
      else                          g.goodQty    += r.quantity
    }
    g.rows.push(row)
  }
  for (const g of map.values()) {
    g.status = g.totalRemaining <= 0 ? "returned" : g.totalReturned > 0 ? "partial" : "out"
  }
  return Array.from(map.values()).sort((a, b) => a.itemName.localeCompare(b.itemName))
}

export default function ReturnableItemsPage() {
  const { formatDate } = useFormatting()
  const [projects,         setProjects]         = useState<Project[]>([])
  const [selectedProject,  setSelectedProject]  = useState<string>("all")
  const [rows,             setRows]             = useState<ReturnableRow[]>([])
  const [loading,          setLoading]          = useState(false)
  const [search,           setSearch]           = useState("")
  const [statusFilter,     setStatusFilter]     = useState<"all" | "out" | "partial" | "returned">("all")
  const [view,             setView]             = useState<"list" | "product">("list")
  const [expanded,         setExpanded]         = useState<Set<string>>(new Set())
  const [returnTarget,     setReturnTarget]     = useState<{ stockOut: any } | null>(null)
  const [recordReturnOpen, setRecordReturnOpen] = useState(false)
  const [stockOuts,        setStockOuts]        = useState<any[]>([])
  const [currentPage,      setCurrentPage]      = useState(1)
  const [pageSize,         setPageSize]         = useState(20)

  useEffect(() => {
    api.get("/api/projects/dropdown?limit=10000", { suppressErrorToast: true })
      .then(r => setProjects(Array.isArray(r.data?.data) ? r.data.data : r.data?.data?.projects ?? r.data?.projects ?? []))
      .catch(() => {})
  }, [])

  const load = useCallback(async (projectId?: string) => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ limit: "500", sortBy: "issuedAt", sortOrder: "desc" })
      if (projectId && projectId !== "all") params.set("projectId", projectId)

      const res = await api.get(`/api/stock-out?${params}`)
      const data = res.data
      const allStockOuts: any[] = data.data?.items || data.data?.stockOuts || data.stockOuts || []
      setStockOuts(allStockOuts)

      const built: ReturnableRow[] = []
      allStockOuts.forEach((so: any) => {
        if (!so.project) return
        ;(so.items ?? []).forEach((i: any) => {
          const issued    = i.quantity ?? 0
          const returned  = (i.returnItems ?? []).reduce((s: number, r: any) => s + r.quantity, 0)
          const remaining = issued - returned
          const status: ReturnableRow["status"] =
            remaining <= 0 ? "returned" : returned > 0 ? "partial" : "out"

          const reference  = so.project.name
          const clientName = so.project.clientName || ""

          built.push({
            stockOutId:     so.id,
            stockOutItemId: i.id,
            date:           so.issuedAt,
            stockOutType:   so.stockOutType || "",
            project:        so.project ?? null,
            reference,
            clientName,
            issuedBy:       so.issuedBy ?? null,
            itemName:       i.inventory?.inventoryItem?.name ?? "Unknown",
            category:       i.inventory?.inventoryItem?.category ?? "",
            unit:           i.inventory?.inventoryItem?.unit ?? "",
            capacity:       i.inventory?.inventoryItem?.capacity ?? null,
            inventoryId:    i.inventoryId,
            serialNumber:   i.serialNumber ?? "",
            issued,
            returned,
            remaining,
            status,
            returnItems: (i.returnItems ?? []).map((r: any) => ({
              quantity:   r.quantity,
              condition:  r.condition ?? "good",
              returnedAt: r.returnedAt ?? "",
            })),
          })
        })
      })

      setRows(built)
    } catch (e) {
      console.error("Failed to load returnable items", e)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load(selectedProject) }, [load, selectedProject])

  const filtered = useMemo(() => {
    const s = search.toLowerCase()
    return rows.filter(r => {
      const matchSearch =
        !s ||
        r.itemName.toLowerCase().includes(s) ||
        r.reference.toLowerCase().includes(s) ||
        r.clientName.toLowerCase().includes(s) ||
        r.category.toLowerCase().includes(s)
      const matchStatus   = statusFilter === "all" || r.status === statusFilter
      const matchCategory = r.category.toLowerCase() === "returnable"
      return matchSearch && matchStatus && matchCategory
    })
  }, [rows, search, statusFilter])

  const listRows = useMemo(() => filtered.filter(r => r.returned > 0), [filtered])

  const categoryRows = useMemo(
    () => rows.filter(r => r.category.toLowerCase() === "returnable"),
    [rows]
  )

  useEffect(() => { setCurrentPage(1) }, [search, statusFilter, view, selectedProject])

  const totalPages        = Math.ceil(listRows.length / pageSize)
  const pagedRows         = listRows.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const allProductGroups  = buildProductGroups(filtered)
  const pagedProducts     = allProductGroups.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const totalProductPages = Math.ceil(allProductGroups.length / pageSize)

  const pendingItems: PendingReturnItem[] = rows
    .filter(r => r.status !== "returned" && r.stockOutType === "PROJECT" && r.project !== null && r.category.toLowerCase() === "returnable")
    .map(r => ({
      stockOutItemId: r.stockOutItemId,
      inventoryId:    r.inventoryId,
      itemName:       r.itemName,
      category:       r.category,
      unit:           r.unit,
      capacity:       r.capacity,
      maxQty:         r.remaining,
      projectId:      r.project!.id,
      projectName:    r.project!.name,
      clientName:     r.clientName,
      date:           r.date,
    }))

  const summary = {
    total:    categoryRows.length,
    out:      categoryRows.filter(r => r.status === "out").length,
    partial:  categoryRows.filter(r => r.status === "partial").length,
    returned: categoryRows.filter(r => r.status === "returned").length,
  }

  const toggleExpand = (key: string) =>
    setExpanded(prev => {
      const next = new Set(prev)
      next.has(key) ? next.delete(key) : next.add(key)
      return next
    })

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <RotateCcw className="h-6 w-6 text-blue-600" />
            Returnable Items Tracker
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Track all issued items — out at sites and returned to inventory
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            size="sm"
            className="gap-1.5"
            onClick={() => setRecordReturnOpen(true)}
            disabled={pendingItems.length === 0}
          >
            <Plus className="h-4 w-4" />
            Record Return
          </Button>
          <div className="flex items-center gap-1 rounded-lg border p-1 bg-muted/40">
            <Button
              variant={view === "list" ? "secondary" : "ghost"}
              size="sm"
              className="gap-1.5 h-8"
              onClick={() => setView("list")}
            >
              <List className="h-3.5 w-3.5" />
              By Transaction
            </Button>
            <Button
              variant={view === "product" ? "secondary" : "ghost"}
              size="sm"
              className="gap-1.5 h-8"
              onClick={() => setView("product")}
            >
              <Layers className="h-3.5 w-3.5" />
              By Product
            </Button>
          </div>
        </div>
      </div>

      {/* Project filter */}
      <Card className="border border-border shadow-sm">
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <FolderOpen className="h-4 w-4 text-muted-foreground shrink-0" />
            <div className="flex-1 max-w-sm">
              <Select value={selectedProject} onValueChange={v => { setSelectedProject(v); setSearch(""); setStatusFilter("all") }}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a project..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Projects</SelectItem>
                  {projects.map(p => (
                    <SelectItem key={p.id} value={p.id}>
                      <span className="font-medium">{p.name}</span>
                      {p.clientName && <span className="ml-2 text-muted-foreground text-xs">{p.clientName}</span>}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {selectedProject !== "all" && (
              <Button variant="ghost" size="sm" className="text-xs text-muted-foreground h-8" onClick={() => setSelectedProject("all")}>
                Clear
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "Total Items",    value: summary.total,    icon: Package,       iconColor: "text-slate-500 dark:text-slate-400",  numColor: "text-foreground" },
          { label: "Out at Site",    value: summary.out,      icon: Clock,         iconColor: "text-blue-500 dark:text-blue-400",    numColor: "text-blue-600 dark:text-blue-400" },
          { label: "Partial",        value: summary.partial,  icon: AlertTriangle, iconColor: "text-amber-500 dark:text-amber-400",  numColor: "text-amber-600 dark:text-amber-400" },
          { label: "Fully Returned", value: summary.returned, icon: CheckCircle2,  iconColor: "text-green-500 dark:text-green-400",  numColor: "text-green-600 dark:text-green-400" },
        ].map(c => (
          <Card key={c.label} className="border border-border shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-medium text-muted-foreground">{c.label}</p>
                <c.icon className={`h-4 w-4 ${c.iconColor}`} />
              </div>
              <p className={`text-3xl font-bold ${c.numColor}`}>{c.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Items table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            {view === "product"
              ? <><Layers className="h-4 w-4 text-muted-foreground" />All Items — By Product</>
              : <><RotateCcw className="h-4 w-4 text-muted-foreground" />Return History — By Transaction</>}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-3 mb-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search item, category, project, client..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={(v: any) => setStatusFilter(v)}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="out">Out at Site</SelectItem>
                <SelectItem value="partial">Partial Return</SelectItem>
                <SelectItem value="returned">Fully Returned</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <div className="text-center py-12 text-muted-foreground text-sm">Loading...</div>
          ) : !loading && rows.length === 0 && selectedProject === "all" ? (
            <div className="text-center py-14 text-muted-foreground text-sm flex flex-col items-center gap-2">
              <FolderOpen className="h-10 w-10 text-muted-foreground/30" />
              <p className="font-medium">Select a project above to view its items</p>
              <p className="text-xs">Or leave it as "All Projects" to browse everything</p>
            </div>
          ) : null}

          {!loading && (selectedProject !== "all" || rows.length > 0) && (
            view === "list" ? (
              listRows.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground text-sm">
                  No return history found. Items appear here once a return has been recorded.
                </div>
              ) : (
                <ScrollableTable>
                  <Table className="min-w-[900px]">
                    <TableHeader className="bg-slate-50 dark:bg-muted/50">
                      <TableRow>
                        <TableHead>Item</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Project / Reference</TableHead>
                        <TableHead>Date Issued</TableHead>
                        <TableHead className="text-center">Issued</TableHead>
                        <TableHead className="text-center">Returned</TableHead>
                        <TableHead className="text-center">Remaining</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Condition</TableHead>
                        <TableHead>Issued By</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pagedRows.map(row => (
                        <TableRow key={row.stockOutItemId} className={row.status === "returned" ? "opacity-60" : ""}>
                          <TableCell>
                            <div className="font-medium text-sm">{row.itemName}</div>
                            <div className="text-xs text-muted-foreground">{row.unit}</div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-xs">{row.category || "—"}</Badge>
                          </TableCell>
                          <TableCell>
                            <div className="font-medium text-sm">{row.reference || "—"}</div>
                            <div className="text-xs text-muted-foreground">{row.clientName}</div>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {formatDate(row.date)}
                          </TableCell>
                          <TableCell className="text-center font-mono font-semibold">{displayQty(row.issued, row.capacity, row.unit)}</TableCell>
                          <TableCell className="text-center">
                            <span className={`font-mono font-semibold ${row.returned > 0 ? "text-green-600 dark:text-green-400" : "text-slate-400 dark:text-muted-foreground"}`}>
                              {displayQty(row.returned, row.capacity, row.unit)}
                            </span>
                          </TableCell>
                          <TableCell className="text-center">
                            <span className={`font-mono font-bold ${row.remaining > 0 ? "text-blue-600 dark:text-blue-400" : "text-slate-400 dark:text-muted-foreground"}`}>
                              {displayQty(row.remaining, row.capacity, row.unit)}
                            </span>
                          </TableCell>
                          <TableCell>{statusBadge(row.status)}</TableCell>
                          <TableCell>
                            {row.returned > 0 ? (
                              <div className="flex flex-col gap-1">
                                {(() => {
                                  const goodQty    = row.returnItems.filter(r => r.condition !== "damaged").reduce((s, r) => s + r.quantity, 0)
                                  const damagedQty = row.returnItems.filter(r => r.condition === "damaged").reduce((s, r) => s + r.quantity, 0)
                                  return (
                                    <>
                                      {goodQty > 0 && (
                                        <Badge className="bg-green-100 text-green-700 border-green-200 dark:bg-green-500/15 dark:text-green-400 dark:border-green-500/30 border text-xs gap-1 w-fit">
                                          <CheckCircle2 className="h-3 w-3" />Good
                                        </Badge>
                                      )}
                                      {damagedQty > 0 && (
                                        <Badge className="bg-red-100 text-red-700 border-red-200 dark:bg-red-500/15 dark:text-red-400 dark:border-red-500/30 border text-xs gap-1 w-fit">
                                          <AlertTriangle className="h-3 w-3" />Damaged
                                        </Badge>
                                      )}
                                    </>
                                  )
                                })()}
                              </div>
                            ) : (
                              <span className="text-slate-400 text-sm">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {row.issuedBy ? `${row.issuedBy.firstName} ${row.issuedBy.lastName}` : "—"}
                          </TableCell>
                          <TableCell className="text-right">
                            {row.status !== "returned" && (
                              <Button
                                variant="outline"
                                size="sm"
                                className="gap-1 text-blue-600 border-blue-200 hover:bg-blue-50 dark:text-blue-400 dark:border-blue-500/30 dark:hover:bg-blue-500/10"
                                onClick={() => {
                                  const so = stockOuts.find(s => s.id === row.stockOutId)
                                  if (so) setReturnTarget({ stockOut: so })
                                }}
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                Return
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </ScrollableTable>
              )
            ) : (
              allProductGroups.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground text-sm">No items found.</div>
              ) : (
                <ScrollableTable>
                  <Table className="min-w-[900px]">
                    <TableHeader className="bg-slate-50 dark:bg-muted/50">
                      <TableRow>
                        <TableHead className="w-8"></TableHead>
                        <TableHead>Product</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead className="text-center">Total Issued</TableHead>
                        <TableHead className="text-center">Total Returned</TableHead>
                        <TableHead className="text-center">Still Out</TableHead>
                        <TableHead className="text-center">Good Qty</TableHead>
                        <TableHead className="text-center">Damaged Qty</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pagedProducts.map(g => (
                        <React.Fragment key={g.itemName}>
                          <TableRow
                            className="cursor-pointer hover:bg-muted/30 font-medium"
                            onClick={() => toggleExpand(g.itemName)}
                          >
                            <TableCell className="pr-0">
                              {expanded.has(g.itemName)
                                ? <ChevronDown className="h-4 w-4 text-muted-foreground" />
                                : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                            </TableCell>
                            <TableCell>
                              <div className="font-semibold text-sm">{g.itemName}</div>
                              <div className="text-xs text-muted-foreground">{g.unit} · {g.rows.length} transaction{g.rows.length !== 1 ? "s" : ""}</div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-xs">{g.category || "—"}</Badge>
                            </TableCell>
                            <TableCell className="text-center font-mono font-semibold">{displayQty(g.totalIssued, g.capacity, g.unit)}</TableCell>
                            <TableCell className="text-center">
                              <span className={`font-mono font-semibold ${g.totalReturned > 0 ? "text-green-600 dark:text-green-400" : "text-slate-400"}`}>
                                {displayQty(g.totalReturned, g.capacity, g.unit)}
                              </span>
                            </TableCell>
                            <TableCell className="text-center">
                              <span className={`font-mono font-bold ${g.totalRemaining > 0 ? "text-blue-600 dark:text-blue-400" : "text-slate-400"}`}>
                                {displayQty(g.totalRemaining, g.capacity, g.unit)}
                              </span>
                            </TableCell>
                            <TableCell className="text-center">
                              {g.goodQty > 0
                                ? <span className="font-mono font-semibold text-green-600 dark:text-green-400">{displayQty(g.goodQty, g.capacity, g.unit)}</span>
                                : <span className="text-slate-400 font-mono">0</span>}
                            </TableCell>
                            <TableCell className="text-center">
                              {g.damagedQty > 0
                                ? <span className="font-mono font-semibold text-red-600 dark:text-red-400">{displayQty(g.damagedQty, g.capacity, g.unit)}</span>
                                : <span className="text-slate-400 font-mono">0</span>}
                            </TableCell>
                            <TableCell>{statusBadge(g.status)}</TableCell>
                          </TableRow>

                          {expanded.has(g.itemName) && g.rows.map(row => (
                            <TableRow key={row.stockOutItemId} className="bg-muted/20 text-sm">
                              <TableCell></TableCell>
                              <TableCell className="pl-6" colSpan={2}>
                                <div className="text-xs text-muted-foreground">
                                  {formatDate(row.date)}
                                </div>
                                <div className="text-sm font-medium">{row.reference || "—"}</div>
                                <div className="text-xs text-muted-foreground">{row.clientName}</div>
                              </TableCell>
                              <TableCell className="text-center font-mono">{displayQty(row.issued, row.capacity, row.unit)}</TableCell>
                              <TableCell className="text-center font-mono">{displayQty(row.returned, row.capacity, row.unit)}</TableCell>
                              <TableCell className="text-center font-mono">{displayQty(row.remaining, row.capacity, row.unit)}</TableCell>
                              <TableCell className="text-center">
                                <div className="flex flex-wrap gap-1 justify-center">
                                  {row.returnItems.filter(r => r.condition !== "damaged").map((r, i) => (
                                    <span key={i} className="text-xs text-green-600 dark:text-green-400 font-mono">{displayQty(r.quantity, row.capacity, row.unit)}</span>
                                  ))}
                                  {row.returnItems.filter(r => r.condition !== "damaged").length === 0 && <span className="text-slate-400 font-mono text-xs">—</span>}
                                </div>
                              </TableCell>
                              <TableCell className="text-center">
                                <div className="flex flex-wrap gap-1 justify-center">
                                  {row.returnItems.filter(r => r.condition === "damaged").map((r, i) => (
                                    <span key={i} className="text-xs text-red-600 dark:text-red-400 font-mono">{displayQty(r.quantity, row.capacity, row.unit)}</span>
                                  ))}
                                  {row.returnItems.filter(r => r.condition === "damaged").length === 0 && <span className="text-slate-400 font-mono text-xs">—</span>}
                                </div>
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  {statusBadge(row.status)}
                                  {row.status !== "returned" && (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      className="gap-1 h-7 text-xs text-blue-600 border-blue-200 hover:bg-blue-50 dark:text-blue-400 dark:border-blue-500/30 dark:hover:bg-blue-500/10"
                                      onClick={e => {
                                        e.stopPropagation()
                                        const so = stockOuts.find(s => s.id === row.stockOutId)
                                        if (so) setReturnTarget({ stockOut: so })
                                      }}
                                    >
                                      <RotateCcw className="h-3 w-3" />
                                      Return
                                    </Button>
                                  )}
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </React.Fragment>
                      ))}
                    </TableBody>
                  </Table>
                </ScrollableTable>
              )
            )
          )}

          {/* Pagination */}
          {!loading && (view === "list" ? listRows.length : allProductGroups.length) > 0 && (() => {
            const activeTotalPages = view === "list" ? totalPages : totalProductPages
            const activeTotal      = view === "list" ? listRows.length : allProductGroups.length
            const start = (currentPage - 1) * pageSize + 1
            const end   = Math.min(currentPage * pageSize, activeTotal)
            return (
              <div className="flex items-center justify-between pt-4 border-t mt-4 flex-wrap gap-3">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <span>Rows per page:</span>
                  <Select value={String(pageSize)} onValueChange={v => { setPageSize(Number(v)); setCurrentPage(1) }}>
                    <SelectTrigger className="h-8 w-20 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[10, 20, 50, 100].map(n => (
                        <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <span className="ml-2">
                    {start}–{end} of {activeTotal} {view === "list" ? "items" : "products"}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setCurrentPage(1)} disabled={currentPage === 1}>
                    <ChevronsLeft className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}>
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="px-3 text-sm text-muted-foreground">
                    Page <span className="font-semibold text-foreground">{currentPage}</span> of {activeTotalPages}
                  </span>
                  <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setCurrentPage(p => Math.min(activeTotalPages, p + 1))} disabled={currentPage === activeTotalPages}>
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setCurrentPage(activeTotalPages)} disabled={currentPage === activeTotalPages}>
                    <ChevronsRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )
          })()}
        </CardContent>
      </Card>

      <RecordReturnModal
        open={recordReturnOpen}
        onClose={() => setRecordReturnOpen(false)}
        pendingItems={pendingItems}
        onSuccess={() => { setRecordReturnOpen(false); load(selectedProject) }}
      />

      {returnTarget && (
        <ReturnItemsModal
          open
          onClose={() => setReturnTarget(null)}
          projectId={returnTarget.stockOut.project?.id ?? ""}
          projectName={
            returnTarget.stockOut.project?.name ??
            returnTarget.stockOut.amc?.contractNo ??
            returnTarget.stockOut.invoice?.invoiceNumber ?? ""
          }
          returnableItems={returnTarget.stockOut.items.map((i: any) => ({
            id:              i.id,
            quantity:        i.quantity,
            serialNumber:    i.serialNumber,
            alreadyReturned: (i.returnItems ?? []).reduce((s: number, r: any) => s + r.quantity, 0),
            inventory:       i.inventory,
          }))}
          onSuccess={() => { setReturnTarget(null); load(selectedProject) }}
        />
      )}
    </div>
  )
}
