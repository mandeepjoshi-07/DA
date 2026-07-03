// ─── Types ────────────────────────────────────────────────────────────────────

export type AbcClass = "A" | "B" | "C"
export type ClassificationMode = "value" | "consumption"

export interface InventoryItem {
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
  latestPrice?: number
  capacity?: number
  location?: string
  status: string
  supplier?: { id: string; name: string }
  suppliers?: Array<{ id: string; name: string; quantity: number; blockQty: number; inventoryId: string }>
  serialNumbersCount?: number
  createdAt: string
  updatedAt: string
}

export interface AbcFilters {
  category: string  // "all" or category name
  supplier: string  // "all" or supplier id
  status: string    // "all" | "active" | "inactive" | "discontinued"
  priceMin: string  // "" or numeric string
  priceMax: string  // "" or numeric string
  abcClass: string  // "all" | "A" | "B" | "C"
}

export interface AbcSummaryResult {
  groups: Record<AbcClass, { count: number; value: number }>
  totalValue: number
}

export interface AbcChartDataPoint {
  class: AbcClass
  label: string
  itemCount: number
  totalValue: number
  valuePercent: number
}

export interface ExportRow {
  name: string
  sku: string
  category: string
  brand: string
  model: string
  quantity: number
  unit: string
  unitPrice: number
  inventoryValue: number
  abcClass: AbcClass | "-"
  stockStatus: "In Stock" | "Low Stock" | "Out of Stock"
  location: string
  supplier: string
  status: string
  recommendedMinStock: number
}

// ─── Classification ────────────────────────────────────────────────────────────

/**
 * Compute ABC class for each item.
 * Value mode:       itemValue = quantity × (unitPrice ?? latestPrice ?? 0)
 * Consumption mode: itemValue = quantity
 * Returns {} when total value is 0.
 */
export function computeAbcClasses(
  items: InventoryItem[],
  mode: ClassificationMode = "value"
): Record<string, AbcClass> {
  const values = items.map(item => ({
    id: item.id,
    value:
      mode === "consumption"
        ? item.quantity || 0
        : (item.quantity || 0) * (item.unitPrice ?? item.latestPrice ?? 0),
  }))

  const totalValue = values.reduce((s, v) => s + v.value, 0)
  if (totalValue === 0) return {}

  const sorted = [...values].sort((a, b) => b.value - a.value)
  const result: Record<string, AbcClass> = {}
  let cumulative = 0

  for (const v of sorted) {
    cumulative += v.value
    const pct = cumulative / totalValue
    if (pct <= 0.8) result[v.id] = "A"
    else if (pct <= 0.95) result[v.id] = "B"
    else result[v.id] = "C"
  }

  return result
}

// ─── Summary ──────────────────────────────────────────────────────────────────

/**
 * Aggregate item count and total value per ABC class.
 */
export function abcSummaryData(
  items: InventoryItem[],
  abcMap: Record<string, AbcClass>
): AbcSummaryResult {
  const groups: AbcSummaryResult["groups"] = {
    A: { count: 0, value: 0 },
    B: { count: 0, value: 0 },
    C: { count: 0, value: 0 },
  }

  for (const item of items) {
    const cls = abcMap[item.id] || "C"
    const val = (item.quantity || 0) * (item.unitPrice ?? item.latestPrice ?? 0)
    groups[cls].count++
    groups[cls].value += val
  }

  const totalValue = groups.A.value + groups.B.value + groups.C.value
  return { groups, totalValue }
}

// ─── Chart Data ───────────────────────────────────────────────────────────────

/**
 * Prepare three data points (A, B, C) for the Recharts BarChart.
 */
export function prepareChartData(summary: AbcSummaryResult): AbcChartDataPoint[] {
  const classes: AbcClass[] = ["A", "B", "C"]
  const labels: Record<AbcClass, string> = { A: "Class A", B: "Class B", C: "Class C" }

  return classes.map(cls => ({
    class: cls,
    label: labels[cls],
    itemCount: summary.groups[cls].count,
    totalValue: summary.groups[cls].value,
    valuePercent:
      summary.totalValue > 0
        ? (summary.groups[cls].value / summary.totalValue) * 100
        : 0,
  }))
}

// ─── MinStock Recommendation ──────────────────────────────────────────────────

/**
 * Recommend a minimum stock level based on ABC class.
 * A: max(minStock, ceil(quantity × 0.20))
 * B: max(minStock, ceil(quantity × 0.10))
 * C: max(minStock, ceil(quantity × 0.05))
 * When quantity === 0, returns current minStock unchanged.
 */
export function computeMinStockRecommendation(
  item: InventoryItem,
  abcClass: AbcClass
): number {
  if (!item.quantity || item.quantity === 0) return item.minStock

  const rates: Record<AbcClass, number> = { A: 0.2, B: 0.1, C: 0.05 }
  const rate = rates[abcClass]
  return Math.max(item.minStock, Math.ceil(item.quantity * rate))
}

// ─── Stock Status ─────────────────────────────────────────────────────────────

export function getStockStatus(
  quantity: number,
  minStock: number
): "Out of Stock" | "Low Stock" | "In Stock" {
  if (quantity === 0) return "Out of Stock"
  if (quantity <= minStock) return "Low Stock"
  return "In Stock"
}

// ─── Filters ──────────────────────────────────────────────────────────────────

/**
 * Apply all active filters simultaneously (AND logic).
 */
export function applyFilters(
  items: InventoryItem[],
  filters: AbcFilters,
  searchTerm: string,
  abcMap: Record<string, AbcClass>
): InventoryItem[] {
  let list = items

  if (searchTerm) {
    const q = searchTerm.toLowerCase()
    list = list.filter(
      i =>
        i.name.toLowerCase().includes(q) ||
        i.brand?.toLowerCase().includes(q) ||
        i.model?.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q) ||
        i.supplier?.name.toLowerCase().includes(q)
    )
  }

  if (filters.category !== "all") {
    list = list.filter(i => i.category === filters.category)
  }

  if (filters.supplier !== "all") {
    list = list.filter(i => i.supplier?.id === filters.supplier)
  }

  if (filters.status !== "all") {
    list = list.filter(i => i.status === filters.status)
  }

  if (filters.priceMin !== "") {
    const min = Number(filters.priceMin)
    list = list.filter(i => (i.unitPrice ?? i.latestPrice ?? 0) >= min)
  }

  if (filters.priceMax !== "") {
    const max = Number(filters.priceMax)
    list = list.filter(i => (i.unitPrice ?? i.latestPrice ?? 0) <= max)
  }

  if (filters.abcClass !== "all") {
    list = list.filter(i => abcMap[i.id] === filters.abcClass)
  }

  return list
}

// ─── Sort ─────────────────────────────────────────────────────────────────────

/**
 * Sort items by a given field and direction.
 */
export function applySort(
  items: InventoryItem[],
  sortField: keyof InventoryItem | null,
  sortDirection: "asc" | "desc"
): InventoryItem[] {
  if (!sortField) return items

  return [...items].sort((a, b) => {
    let aValue: any = a[sortField]
    let bValue: any = b[sortField]

    if (["quantity", "minStock", "unitPrice", "capacity", "latestPrice"].includes(sortField as string)) {
      aValue = aValue ?? 0
      bValue = bValue ?? 0
    } else if (sortField === "supplier") {
      aValue = a.supplier?.name ?? ""
      bValue = b.supplier?.name ?? ""
    } else {
      aValue = (aValue ?? "").toString().toLowerCase()
      bValue = (bValue ?? "").toString().toLowerCase()
    }

    if (aValue < bValue) return sortDirection === "asc" ? -1 : 1
    if (aValue > bValue) return sortDirection === "asc" ? 1 : -1
    return 0
  })
}
