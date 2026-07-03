/**
 * Property tests for ABC export logic.
 * Tests the row-building logic directly (without triggering file download).
 */
import * as fc from "fast-check"
import * as XLSX from "xlsx-js-style"
import {
  computeAbcClasses,
  getStockStatus,
  computeMinStockRecommendation,
  type InventoryItem,
  type AbcClass,
} from "./abc-analysis"

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeItem(overrides: Partial<InventoryItem> = {}): InventoryItem {
  return {
    id: "item-1",
    name: "Test Item",
    category: "Ductwork",
    unit: "pcs",
    quantity: 10,
    minStock: 2,
    status: "active",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  }
}

// Inline the row-building logic to test it without triggering file download
function buildRows(items: InventoryItem[], abcMap: Record<string, AbcClass>) {
  return items.map(item => {
    const cls = abcMap[item.id]
    const unitPrice = item.unitPrice ?? item.latestPrice ?? 0
    const inventoryValue = (item.quantity || 0) * unitPrice
    const stockStatus = getStockStatus(item.quantity, item.minStock)
    const recommended = cls ? computeMinStockRecommendation(item, cls) : item.minStock

    return {
      Name: item.name,
      Category: item.category,
      Quantity: item.quantity,
      Unit: item.unit,
      "Unit Price": unitPrice,
      "Total Value": inventoryValue,
      "ABC Class": cls ?? "-",
      "Stock Status": stockStatus,
      Supplier: item.supplier?.name ?? "-",
      "Current Min Stock": item.minStock,
      "Recommended Min Stock": recommended,
    }
  })
}

const itemArb = fc
  .record({
    id: fc.uuid(),
    name: fc.string({ minLength: 1, maxLength: 40 }),
    category: fc.constantFrom("Ductwork", "Fittings", "AC Systems"),
    unit: fc.constantFrom("pcs", "m", "kg"),
    quantity: fc.integer({ min: 0, max: 500 }),
    minStock: fc.integer({ min: 0, max: 50 }),
    unitPrice: fc.option(fc.float({ min: Math.fround(0.01), max: Math.fround(5000), noNaN: true }), { nil: undefined }),
    status: fc.constantFrom("active", "inactive"),
    createdAt: fc.constant(new Date().toISOString()),
    updatedAt: fc.constant(new Date().toISOString()),
  })
  .map(r => r as InventoryItem)

// ─── Property 11: CSV export contains all filtered items ──────────────────────

describe("CSV export row building", () => {
  /**
   * Property 11: CSV export contains all filtered items
   * Validates: Requirements 7.2, 7.3
   */
  it("Property 11: row count equals item count and required fields are present", () => {
    fc.assert(
      fc.property(fc.array(itemArb, { minLength: 0, maxLength: 30 }), items => {
        const abcMap = computeAbcClasses(items, "value")
        const rows = buildRows(items, abcMap)

        // Row count must match item count
        if (rows.length !== items.length) return false

        // Every row must have required fields
        return rows.every(row =>
          typeof row.Name === "string" &&
          typeof row.Category === "string" &&
          typeof row.Quantity === "number" &&
          typeof row["Unit Price"] === "number" &&
          typeof row["Total Value"] === "number" &&
          ["A", "B", "C", "-"].includes(row["ABC Class"]) &&
          ["In Stock", "Low Stock", "Out of Stock"].includes(row["Stock Status"])
        )
      }),
      { numRuns: 100 }
    )
  })

  it("Total Value = Quantity × Unit Price for each row", () => {
    fc.assert(
      fc.property(fc.array(itemArb, { minLength: 1, maxLength: 20 }), items => {
        const abcMap = computeAbcClasses(items, "value")
        const rows = buildRows(items, abcMap)
        return rows.every(row =>
          Math.abs(row["Total Value"] - row.Quantity * row["Unit Price"]) < 0.001
        )
      }),
      { numRuns: 100 }
    )
  })

  it("XLSX sheet from rows has correct row count", () => {
    fc.assert(
      fc.property(fc.array(itemArb, { minLength: 1, maxLength: 20 }), items => {
        const abcMap = computeAbcClasses(items, "value")
        const rows = buildRows(items, abcMap)
        const ws = XLSX.utils.json_to_sheet(rows)
        const parsed = XLSX.utils.sheet_to_json(ws)
        return parsed.length === items.length
      }),
      { numRuns: 50 }
    )
  })
})
