import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import ExcelJS from "exceljs"
import {
  BULK_COLUMNS,
  parseAndValidateBulkRow,
  type BulkRowError,
  type ParsedBulkRow,
} from "@/lib/inventory-item-bulk"
import { createInventoryItemSchema } from "@/lib/validations/inventory-item.validation"

const MAX_ROWS = 150
const MAX_FILE_SIZE_KB = 500

/**
 * Normalize any ExcelJS cell value to a plain string/number/null.
 *
 * ExcelJS (and WPS Office) can produce several object shapes for a cell value:
 *   • Plain string / number / boolean / Date
 *   • Formula result  : { formula: "...", result: <value> }
 *   • Shared formula  : { sharedFormula: "...", result: <value> }
 *   • Rich text       : { richText: [{ text: "..." }, ...] }
 *   • Formula error   : { error: "#REF!" }
 *
 * We recurse on `result` so nested objects are also unwrapped.
 */
function normalizeCellValue(v: unknown): string | number | null {
  if (v === null || v === undefined) return null

  if (typeof v === "string") return v.trim() || null
  if (typeof v === "number") return Number.isNaN(v) ? null : v
  if (typeof v === "boolean") return String(v)
  if (v instanceof Date) return v.toISOString()

  if (typeof v === "object") {
    const obj = v as Record<string, unknown>

    // Formula / shared-formula result — recurse in case result is also an object
    if ("result" in obj && obj.result !== null && obj.result !== undefined) {
      return normalizeCellValue(obj.result)
    }

    // Rich text
    if ("richText" in obj && Array.isArray(obj.richText)) {
      const text = (obj.richText as Array<{ text?: string }>)
        .map((r) => r?.text ?? "")
        .join("")
        .trim()
      return text || null
    }

    // Formula error
    if ("error" in obj) return null

    // Last-resort: stringify and discard [object Object]
    const s = String(v).trim()
    return s === "[object Object]" || s === "" ? null : s
  }

  const s = String(v).trim()
  return s || null
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const formData = await request.formData()
    const file = formData.get("file") as File | null
    if (!file) {
      return NextResponse.json(
        { success: false, error: "No file uploaded. Please select an Excel file." },
        { status: 400 }
      )
    }

    if (file.size > MAX_FILE_SIZE_KB * 1024) {
      return NextResponse.json(
        { success: false, error: `File must be under ${MAX_FILE_SIZE_KB} KB to avoid timeout. Use fewer rows or split the file.` },
        { status: 400 }
      )
    }

    const arrayBuffer = await file.arrayBuffer()
    const workbook = new ExcelJS.Workbook()
    const buffer = Buffer.from(new Uint8Array(arrayBuffer))
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await workbook.xlsx.load(buffer as any)

    // Find the "Inventory Items" sheet by name, fall back to first sheet
    const sheet =
      workbook.getWorksheet("Inventory Items") ?? workbook.worksheets[0]
    if (!sheet) {
      return NextResponse.json(
        { success: false, error: "Excel file has no sheets" },
        { status: 400 }
      )
    }

    // Row 1 = headers, row 2 = hints, row 3+ = data (matches template DATA_FIRST_ROW = 3).
    const rows: ParsedBulkRow[] = []
    const allErrors: BulkRowError[] = []
    const skuToRowIndex: Record<string, number> = {}

    const dataStartRow = 3
    const maxRow = dataStartRow + MAX_ROWS  // 3 + 150 = 153 (rows 3–152)
    let emptyRowCount = 0
    const STOP_AFTER_EMPTY = 3

    for (let r = dataStartRow; r < maxRow; r++) {
      if (rows.length >= MAX_ROWS) break

      const row = sheet.getRow(r)
      const raw: Record<string, unknown> = {}

      BULK_COLUMNS.forEach((key, i) => {
        raw[key] = normalizeCellValue(row.getCell(i + 1).value)
      })

      // ── Empty-row detection ───────────────────────────────────────────────
      // A row has data ONLY if the user typed a name.
      //
      // Why only name?
      //   • WPS Office automatically writes the FIRST value of every range-reference
      //     dropdown into ALL cells in the validation range — even completely empty rows.
      //     So category / unit / status cells may have values like "AC Systems" on rows
      //     the user never touched.
      //   • Numeric cells (minStock, capacity) read as 0 for empty rows.
      //   • The "name" column has NO dropdown, so WPS never auto-populates it.
      //     It is the only reliable signal that a user actually filled this row.
      const nameStr = raw.name !== null && raw.name !== undefined
        ? String(raw.name).trim()
        : ""

      if (!nameStr) {
        emptyRowCount++
        if (emptyRowCount >= STOP_AFTER_EMPTY) break
        continue
      }
      emptyRowCount = 0

      // Safety net: skip leftover hint text from row 2 if dataStartRow offset is wrong
      const categoryVal = String(raw.category ?? "").trim()
      if (
        categoryVal.startsWith("Required") ||
        categoryVal === "Optional" ||
        categoryVal.startsWith("Optional —")
      ) continue

      const { data, errors } = parseAndValidateBulkRow(raw, r)
      if (errors.length > 0) {
        allErrors.push(...errors)
        continue
      }

      if (data.sku) {
        if (skuToRowIndex[data.sku] != null) {
          allErrors.push({
            row: r,
            field: "sku",
            message: `Duplicate SKU "${data.sku}" already in row ${skuToRowIndex[data.sku]}. Keep SKU unique in the file.`,
          })
          continue
        }
        skuToRowIndex[data.sku] = r
      }

      rows.push(data)
    }

    if (allErrors.length > 0) {
      return NextResponse.json(
        {
          success: false,
          error: "Validation failed. Fix the errors and re-upload.",
          errors: allErrors,
        },
        { status: 400 }
      )
    }

    if (rows.length === 0) {
      return NextResponse.json(
        { success: false, error: "No valid data rows found. Ensure row 1 is headers, row 2 is hints, and data starts from row 3." },
        { status: 400 }
      )
    }

    if (rows.length > MAX_ROWS) {
      return NextResponse.json(
        { success: false, error: `Maximum ${MAX_ROWS} rows per upload. Split your file and upload in parts.` },
        { status: 400 }
      )
    }

    const companyId = user.companyId as string

    // ── Resolve maintenance template names → IDs ─────────────
    const uniqueTemplateNames = [
      ...new Set(rows.map((r) => r.maintenanceTemplate).filter(Boolean) as string[]),
    ]
    const templateNameToId = new Map<string, string>()

    if (uniqueTemplateNames.length > 0) {
      const foundTemplates = await prisma.maintenanceTemplate.findMany({
        where: {
          name: { in: uniqueTemplateNames },
          OR: [{ companyId }, { companyId: null }],
        },
        select: { id: true, name: true },
      })
      foundTemplates.forEach((t: { id: string; name: string }) => {
        templateNameToId.set(t.name, t.id)
      })
    }

    // ── Resolve existing items by SKU ─────────────────────────
    const existingBySku = await prisma.inventoryItem.findMany({
      where: { companyId, sku: { in: rows.map((r) => r.sku).filter(Boolean) as string[], not: null } },
      select: { id: true, sku: true },
    })
    const mapSkuToId = new Map<string, string>()
    existingBySku.forEach((item: any) => {
      if (item.sku) mapSkuToId.set(item.sku.trim(), item.id)
    })

    let created = 0
    let updated = 0
    const BATCH = 15

    for (let i = 0; i < rows.length; i += BATCH) {
      const batch = rows.slice(i, i + BATCH)
      const results = await Promise.all(
        batch.map(async (row): Promise<"created" | "updated"> => {
          const maintenanceTemplateId = row.maintenanceTemplate
            ? (templateNameToId.get(row.maintenanceTemplate) ?? undefined)
            : undefined

          const payload = {
            name: row.name,
            description: row.description || undefined,
            sku: row.sku?.trim() || undefined,
            category: row.category,
            unit: row.unit,
            brand: row.brand || undefined,
            model: row.model || undefined,
            specifications: row.specifications || undefined,
            minStock: row.minStock,
            capacity: row.capacity,
            location: row.location || undefined,
            status: row.status,
            maintenanceTemplateId,
          }

          const parsed = createInventoryItemSchema.safeParse(payload)
          if (!parsed.success) {
            const zodError = parsed.error as { issues?: Array<{ message: string; path: (string | number)[] }> }
            const issues = zodError.issues ?? []
            throw new Error(issues.map((issue: { message: string; path: (string | number)[] }) => issue.message).join("; "))
          }

          const skuTrimmed = row.sku?.trim()
          const existingId = skuTrimmed ? mapSkuToId.get(skuTrimmed) : null

          if (existingId) {
            const { quantity, unitPrice, supplierId, ...updateData } = parsed.data as any
            await prisma.inventoryItem.update({
              where: { id: existingId },
              data: {
                ...updateData,
                sku: parsed.data.sku?.trim() || null,
                maintenanceTemplateId: maintenanceTemplateId || null,
              },
            })
            return "updated"
          } else {
            const { quantity, unitPrice, supplierId, ...createData } = parsed.data as any
            await prisma.inventoryItem.create({
              data: {
                ...createData,
                companyId,
                sku: createData.sku?.trim() || null,
                maintenanceTemplateId: maintenanceTemplateId || null,
              },
            })
            return "created"
          }
        })
      )
      results.forEach((r) => (r === "created" ? created++ : updated++))
    }

    return NextResponse.json({
      success: true,
      data: { created, updated },
      message: `Bulk upload complete: ${created} created, ${updated} updated.`,
    })
  } catch (error: any) {
    console.error("Bulk upload error:", error)
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Bulk upload failed",
      },
      { status: 500 }
    )
  }
}
