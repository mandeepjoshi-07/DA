/**
 * Shared constants and validation for inventory items Excel bulk upload.
 * Must match Add Item form and API (createInventoryItemSchema).
 */

export const BULK_COLUMNS = [
  "name",
  "category",
  "unit",
  "description",
  "sku",
  "brand",
  "model",
  "specifications",
  "minStock",
  "capacity",
  "location",
  "status",
  "maintenanceTemplate",
] as const

export const AVAILABLE_CATEGORIES = [
  "AC Systems",
  "Ductwork",
  "Fittings",
  "Insulation",
  "Controls",
  "Refrigerants",
  "Equipment",
  "Tools",
  "Hardware",
]

export const CATEGORY_UNIT_MAP: Record<string, string[]> = {
  "AC Systems": ["pieces", "units", "TR"],
  Ductwork: ["ft", "m", "sq ft", "pieces"],
  Fittings: ["pieces", "units", "ft", "m"],
  Insulation: ["sq ft", "m²", "rolls", "pieces", "ft", "m"],
  Controls: ["pieces", "units", "box"],
  Refrigerants: ["kg", "lb", "pieces", "units"],
  Equipment: ["pieces", "units", "TR"],
  Tools: ["pieces", "units", "box"],
  Hardware: ["pieces", "units", "box", "kg", "lb"],
}

export const VALID_STATUSES = ["active", "inactive", "discontinued"] as const

// Capacity options (TR) — must match Add Item modal dropdown
export const CAPACITY_OPTIONS = [1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 8, 10, 12, 16, 20]

export interface BulkRowError {
  row: number
  field?: string
  message: string
}

export interface ParsedBulkRow {
  name: string
  category: string
  unit: string
  description?: string
  sku?: string
  brand?: string
  model?: string
  specifications?: string
  minStock: number
  capacity?: number
  location?: string
  status: string
  /** Maintenance template name from the dropdown — resolved to ID in the bulk-upload API */
  maintenanceTemplate?: string
}

function toStr(v: unknown): string {
  if (v == null) return ""
  if (typeof v === "string") return v.trim()
  return String(v).trim()
}

function toNum(v: unknown): number {
  if (v == null || v === "") return 0
  if (typeof v === "number" && !Number.isNaN(v)) return Math.max(0, Math.floor(v))
  const n = Number(String(v).replace(/[^0-9.-]/g, ""))
  return Number.isNaN(n) ? 0 : Math.max(0, n)
}

function toFloat(v: unknown): number | undefined {
  if (v == null || v === "") return undefined
  if (typeof v === "number" && !Number.isNaN(v)) return v >= 0 ? v : undefined
  const n = Number(String(v).replace(/[^0-9.-]/g, ""))
  if (Number.isNaN(n) || n < 0) return undefined
  return n
}

/**
 * Parse a raw row object (keyed by column name) into typed ParsedBulkRow and validate.
 * Returns { data, errors }. If errors.length > 0, data may be partial.
 */
export function parseAndValidateBulkRow(
  raw: Record<string, unknown>,
  rowIndex: number
): { data: ParsedBulkRow; errors: BulkRowError[] } {
  const errors: BulkRowError[] = []
  const name = toStr(raw.name)
  const category = toStr(raw.category)
  const unit = toStr(raw.unit)

  if (!name) errors.push({ row: rowIndex, field: "name", message: "Name is required" })
  if (!category) errors.push({ row: rowIndex, field: "category", message: "Category is required" })
  if (!unit) errors.push({ row: rowIndex, field: "unit", message: "Unit is required" })

  if (category && !AVAILABLE_CATEGORIES.includes(category)) {
    errors.push({ row: rowIndex, field: "category", message: `Invalid category. Use one of: ${AVAILABLE_CATEGORIES.join(", ")}` })
  }
  if (category && unit) {
    const allowed = CATEGORY_UNIT_MAP[category]
    if (allowed && !allowed.includes(unit)) {
      errors.push({ row: rowIndex, field: "unit", message: `Invalid unit for category "${category}". Allowed: ${allowed.join(", ")}` })
    }
  }

  const sku = toStr(raw.sku)
  if (sku && sku.includes(" ")) {
    errors.push({ row: rowIndex, field: "sku", message: "SKU cannot contain spaces" })
  }

  const minStock = toNum(raw.minStock)
  if (minStock < 0) errors.push({ row: rowIndex, field: "minStock", message: "Minimum stock cannot be negative" })

  const capacity = toFloat(raw.capacity)
  if (capacity !== undefined && capacity < 0) {
    errors.push({ row: rowIndex, field: "capacity", message: "Capacity cannot be negative" })
  }

  const status = toStr(raw.status) || "active"
  if (status && !VALID_STATUSES.includes(status as any)) {
    errors.push({ row: rowIndex, field: "status", message: `Status must be one of: ${VALID_STATUSES.join(", ")}` })
  }

  const data: ParsedBulkRow = {
    name: name || "",
    category: category || "",
    unit: unit || "",
    description: toStr(raw.description) || undefined,
    sku: sku || undefined,
    brand: toStr(raw.brand) || undefined,
    model: toStr(raw.model) || undefined,
    specifications: toStr(raw.specifications) || undefined,
    minStock,
    capacity: capacity !== undefined && capacity >= 0 ? capacity : undefined,
    location: toStr(raw.location) || undefined,
    status: VALID_STATUSES.includes(status as any) ? status : "active",
    maintenanceTemplate: toStr(raw.maintenanceTemplate) || undefined,
  }

  return { data, errors }
}
