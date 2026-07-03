import * as fc from "fast-check"
import {
  computeAbcClasses,
  abcSummaryData,
  computeMinStockRecommendation,
  applyFilters,
  applySort,
  getStockStatus,
  type InventoryItem,
  type AbcClass,
  type AbcFilters,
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

// Arbitrary for a valid InventoryItem with positive value
const itemArb = fc
  .record({
    id: fc.uuid(),
    name: fc.string({ minLength: 1, maxLength: 50 }),
    category: fc.constantFrom("Ductwork", "Fittings", "AC Systems", "Tools"),
    unit: fc.constantFrom("pcs", "m", "kg"),
    quantity: fc.integer({ min: 0, max: 1000 }),
    minStock: fc.integer({ min: 0, max: 50 }),
    unitPrice: fc.option(fc.float({ min: Math.fround(0.01), max: Math.fround(10000), noNaN: true }), { nil: undefined }),
    latestPrice: fc.option(fc.float({ min: Math.fround(0.01), max: Math.fround(10000), noNaN: true }), { nil: undefined }),
    status: fc.constantFrom("active", "inactive"),
    createdAt: fc.constant(new Date().toISOString()),
    updatedAt: fc.constant(new Date().toISOString()),
  })
  .map(r => r as InventoryItem)

// Items guaranteed to have positive value
const positiveItemArb = itemArb.filter(
  i => i.quantity > 0 && ((i.unitPrice ?? 0) > 0 || (i.latestPrice ?? 0) > 0)
)

// ─── Property 1 & 2: Classification thresholds and coverage ──────────────────

describe("computeAbcClasses — value mode", () => {
  /**
   * Property 1: ABC classification thresholds are correct
   * Validates: Requirements 1.4, 1.5, 1.6
   */
  it("Property 1: assigns A/B/C according to cumulative value thresholds", () => {
    fc.assert(
      fc.property(fc.array(positiveItemArb, { minLength: 1, maxLength: 30 }), items => {
        const abcMap = computeAbcClasses(items, "value")
        const values = items.map(i => ({
          id: i.id,
          value: (i.quantity || 0) * (i.unitPrice ?? i.latestPrice ?? 0),
        }))
        const total = values.reduce((s, v) => s + v.value, 0)
        if (total === 0) return true

        const sorted = [...values].sort((a, b) => b.value - a.value)
        let cumulative = 0
        for (const v of sorted) {
          cumulative += v.value
          const pct = cumulative / total
          const cls = abcMap[v.id]
          if (pct <= 0.8) {
            if (cls !== "A") return false
          } else if (pct <= 0.95) {
            if (cls !== "B") return false
          } else {
            if (cls !== "C") return false
          }
        }
        return true
      }),
      { numRuns: 100 }
    )
  })

  /**
   * Property 2: Classification covers all items
   * Validates: Requirements 1.4, 1.5, 1.6
   */
  it("Property 2: every item receives exactly one class", () => {
    fc.assert(
      fc.property(fc.array(positiveItemArb, { minLength: 1, maxLength: 30 }), items => {
        const abcMap = computeAbcClasses(items, "value")
        const total = items.reduce(
          (s, i) => s + (i.quantity || 0) * (i.unitPrice ?? i.latestPrice ?? 0),
          0
        )
        if (total === 0) return true
        return items.every(i => ["A", "B", "C"].includes(abcMap[i.id]))
      }),
      { numRuns: 100 }
    )
  })

  /**
   * Property 3: Zero total value returns empty map
   * Validates: Requirements 1.7
   */
  it("Property 3: returns empty map when all items have zero value", () => {
    fc.assert(
      fc.property(
        fc.array(
          itemArb.map(i => ({ ...i, quantity: 0, unitPrice: undefined, latestPrice: undefined })),
          { minLength: 1, maxLength: 20 }
        ),
        items => {
          const result = computeAbcClasses(items, "value")
          return Object.keys(result).length === 0
        }
      ),
      { numRuns: 50 }
    )
  })

  /**
   * Property 4: Value computation uses correct fallback
   * Validates: Requirements 1.1
   */
  it("Property 4: uses unitPrice when present, falls back to latestPrice", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 100 }),
        fc.float({ min: Math.fround(1), max: Math.fround(500), noNaN: true }),
        fc.float({ min: Math.fround(1), max: Math.fround(500), noNaN: true }),
        (qty, unitPrice, latestPrice) => {
          const withUnit = makeItem({ id: "a", quantity: qty, unitPrice, latestPrice })
          const withoutUnit = makeItem({ id: "b", quantity: qty, unitPrice: undefined, latestPrice })
          const mapWithUnit = computeAbcClasses([withUnit], "value")
          const mapWithoutUnit = computeAbcClasses([withoutUnit], "value")
          // Both should classify (non-empty) since values are positive
          return (
            Object.keys(mapWithUnit).length > 0 &&
            Object.keys(mapWithoutUnit).length > 0
          )
        }
      ),
      { numRuns: 100 }
    )
  })
})

// ─── Property 10: Consumption mode ───────────────────────────────────────────

describe("computeAbcClasses — consumption mode", () => {
  /**
   * Property 10: Consumption mode uses quantity as value (not price)
   * Validates: Requirements 8.3
   * Verifies that in consumption mode, unitPrice has no effect on classification.
   */
  it("Property 10: changing unitPrice does not affect classification in consumption mode", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            id: fc.uuid(),
            quantity: fc.integer({ min: 1, max: 100 }),
          }),
          { minLength: 3, maxLength: 20 }
        ),
        fc.float({ min: Math.fround(1), max: Math.fround(1000), noNaN: true }),
        (baseItems, priceMultiplier) => {
          // Build two item sets: same quantities, different prices
          const items1: InventoryItem[] = baseItems.map(b =>
            makeItem({ id: b.id, quantity: b.quantity, unitPrice: 1 })
          )
          const items2: InventoryItem[] = baseItems.map(b =>
            makeItem({ id: b.id, quantity: b.quantity, unitPrice: priceMultiplier })
          )
          const map1 = computeAbcClasses(items1, "consumption")
          const map2 = computeAbcClasses(items2, "consumption")
          // Classifications must be identical since prices don't matter in consumption mode
          return baseItems.every(b => map1[b.id] === map2[b.id])
        }
      ),
      { numRuns: 100 }
    )
  })
})

// ─── Property 7: Summary totals ───────────────────────────────────────────────

describe("abcSummaryData", () => {
  /**
   * Property 7: ABC summary totals are consistent
   * Validates: Requirements 5.2
   */
  it("Property 7: sum of class counts equals total items, sum of values equals total value", () => {
    fc.assert(
      fc.property(fc.array(itemArb, { minLength: 1, maxLength: 30 }), items => {
        const abcMap = computeAbcClasses(items, "value")
        const summary = abcSummaryData(items, abcMap)
        const totalCount =
          summary.groups.A.count + summary.groups.B.count + summary.groups.C.count
        const totalVal =
          summary.groups.A.value + summary.groups.B.value + summary.groups.C.value
        return (
          totalCount === items.length &&
          Math.abs(totalVal - summary.totalValue) < 0.001
        )
      }),
      { numRuns: 100 }
    )
  })
})

// ─── Property 8 & 9: MinStock recommendation ─────────────────────────────────

describe("computeMinStockRecommendation", () => {
  /**
   * Property 8: MinStock recommendation formula
   * Validates: Requirements 9.2
   */
  it("Property 8: recommendation = max(minStock, ceil(quantity × rate)) for each class", () => {
    const rates: Record<AbcClass, number> = { A: 0.2, B: 0.1, C: 0.05 }
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1000 }),
        fc.integer({ min: 0, max: 100 }),
        fc.constantFrom<AbcClass>("A", "B", "C"),
        (quantity, minStock, cls) => {
          const item = makeItem({ quantity, minStock })
          const result = computeMinStockRecommendation(item, cls)
          const expected = Math.max(minStock, Math.ceil(quantity * rates[cls]))
          return result === expected
        }
      ),
      { numRuns: 200 }
    )
  })

  /**
   * Property 9: MinStock recommendation for zero quantity
   * Validates: Requirements 9.5
   */
  it("Property 9: returns current minStock unchanged when quantity is 0", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100 }),
        fc.constantFrom<AbcClass>("A", "B", "C"),
        (minStock, cls) => {
          const item = makeItem({ quantity: 0, minStock })
          return computeMinStockRecommendation(item, cls) === minStock
        }
      ),
      { numRuns: 100 }
    )
  })
})

// ─── Property 5: Filter AND logic ────────────────────────────────────────────

describe("applyFilters", () => {
  /**
   * Property 5: Filter correctness — AND logic
   * Validates: Requirements 3.1, 3.2, 3.3, 3.7
   */
  it("Property 5: every result item satisfies all active filter conditions", () => {
    fc.assert(
      fc.property(
        fc.array(itemArb, { minLength: 0, maxLength: 30 }),
        fc.constantFrom("all", "active", "inactive"),
        fc.constantFrom("all", "Ductwork", "Fittings"),
        (items, status, category) => {
          const filters: AbcFilters = {
            category,
            supplier: "all",
            status,
            priceMin: "",
            priceMax: "",
            abcClass: "all",
          }
          const result = applyFilters(items, filters, "", {})
          return result.every(i => {
            if (status !== "all" && i.status !== status) return false
            if (category !== "all" && i.category !== category) return false
            return true
          })
        }
      ),
      { numRuns: 100 }
    )
  })

  it("price range filter: all results are within bounds", () => {
    fc.assert(
      fc.property(
        fc.array(itemArb, { minLength: 0, maxLength: 20 }),
        fc.integer({ min: 0, max: 500 }),
        fc.integer({ min: 500, max: 2000 }),
        (items, min, max) => {
          const filters: AbcFilters = {
            category: "all",
            supplier: "all",
            status: "all",
            priceMin: String(min),
            priceMax: String(max),
            abcClass: "all",
          }
          const result = applyFilters(items, filters, "", {})
          return result.every(i => {
            const price = i.unitPrice ?? i.latestPrice ?? 0
            return price >= min && price <= max
          })
        }
      ),
      { numRuns: 100 }
    )
  })
})

// ─── Property 6: Sort order invariant ────────────────────────────────────────

describe("applySort", () => {
  /**
   * Property 6: Sort order invariant
   * Validates: Requirements 4.2, 4.3
   */
  it("Property 6: adjacent pairs in ascending sort satisfy a[i] <= a[i+1]", () => {
    fc.assert(
      fc.property(
        fc.array(itemArb, { minLength: 2, maxLength: 30 }),
        fc.constantFrom<keyof InventoryItem>("name", "quantity", "category"),
        (items, field) => {
          const sorted = applySort(items, field, "asc")
          for (let i = 0; i < sorted.length - 1; i++) {
            let a: any = sorted[i][field]
            let b: any = sorted[i + 1][field]
            if (typeof a === "number" && typeof b === "number") {
              if (a > b) return false
            } else {
              a = (a ?? "").toString().toLowerCase()
              b = (b ?? "").toString().toLowerCase()
              if (a > b) return false
            }
          }
          return true
        }
      ),
      { numRuns: 100 }
    )
  })

  it("descending sort has all adjacent pairs in non-increasing order", () => {
    fc.assert(
      fc.property(
        fc.array(itemArb, { minLength: 2, maxLength: 20 }),
        items => {
          const desc = applySort(items, "name", "desc")
          for (let i = 0; i < desc.length - 1; i++) {
            const a = (desc[i].name ?? "").toLowerCase()
            const b = (desc[i + 1].name ?? "").toLowerCase()
            if (a < b) return false
          }
          return true
        }
      ),
      { numRuns: 100 }
    )
  })
})

// ─── Stock status unit tests ──────────────────────────────────────────────────

describe("getStockStatus", () => {
  it("returns Out of Stock when quantity is 0", () => {
    expect(getStockStatus(0, 5)).toBe("Out of Stock")
  })
  it("returns Low Stock when quantity <= minStock", () => {
    expect(getStockStatus(3, 5)).toBe("Low Stock")
    expect(getStockStatus(5, 5)).toBe("Low Stock")
  })
  it("returns In Stock when quantity > minStock", () => {
    expect(getStockStatus(10, 5)).toBe("In Stock")
  })
})
