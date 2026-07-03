import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import ExcelJS from "exceljs"
import {
  BULK_COLUMNS,
  AVAILABLE_CATEGORIES,
  CATEGORY_UNIT_MAP,
  VALID_STATUSES,
  CAPACITY_OPTIONS,
} from "@/lib/inventory-item-bulk"

// Data rows: row 3 to 152 (max 150 rows). Row 1 = headers, row 2 = hints.
const DATA_FIRST_ROW = 3
const DATA_LAST_ROW = 152

function getColumnLetter(index: number): string {
  let letter = ""
  let n = index
  while (n >= 0) {
    letter = String.fromCharCode((n % 26) + 65) + letter
    n = Math.floor(n / 26) - 1
  }
  return letter
}

// Column indices (0-based) matching BULK_COLUMNS order:
// name=0, category=1, unit=2, description=3, sku=4, brand=5, model=6,
// specifications=7, minStock=8, capacity=9, location=10, status=11, maintenanceTemplate=12
const COL = {
  name:                0,
  category:            1,
  unit:                2,
  description:         3,
  sku:                 4,
  brand:               5,
  model:               6,
  specifications:      7,
  minStock:            8,
  capacity:            9,
  location:            10,
  status:              11,
  maintenanceTemplate: 12,
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Fetch maintenance templates for this company + master templates
    const templates = await prisma.maintenanceTemplate.findMany({
      where: { OR: [{ companyId: user.companyId }, { companyId: null }] },
      select: { name: true },
      orderBy: { name: "asc" },
    })
    const templateNames = templates.map((t: { name: string }) => t.name)

    const workbook = new ExcelJS.Workbook()

    // ─────────────────────────────────────────────────────────────────────────
    // Hidden lookup sheet: "CatUnits"
    //
    // Layout:
    //   Row 1        : category headers (A1=AC Systems, B1=Ductwork, ...)
    //   Rows 2+      : units per category (each in its own column)
    //   Row HELPER   : range-reference TEXT for each category, e.g.
    //                  A100="CatUnits!$A$2:$A$4"  B100="CatUnits!$B$2:$B$5" ...
    //
    // Unit validation formula — no embedded string literals or & operators
    // (fully XML-safe in ExcelJS):
    //   INDIRECT(INDEX(CatUnits!$A$100:$I$100, 1, MATCH(B3, CatUnits!$A$1:$I$1, 0)))
    //
    //   • MATCH finds the column index of the selected category in row 1
    //   • INDEX retrieves the range-reference text from the helper row
    //   • INDIRECT converts that text to the actual cell range for the dropdown
    //   • Excel adjusts the relative B3 ref per data row automatically
    // ─────────────────────────────────────────────────────────────────────────
    const catSheet = workbook.addWorksheet("CatUnits")
    catSheet.state = "hidden"

    // Row 1: category headers
    AVAILABLE_CATEGORIES.forEach((cat, colIndex) => {
      catSheet.getCell(1, colIndex + 1).value = cat
    })

    // Rows 2+: units per category (each category in its own column)
    AVAILABLE_CATEGORIES.forEach((cat, colIndex) => {
      const units = CATEGORY_UNIT_MAP[cat] || []
      units.forEach((unit, rowIndex) => {
        catSheet.getCell(rowIndex + 2, colIndex + 1).value = unit
      })
    })

    // Helper row: each cell stores the exact range-reference text for INDIRECT to consume.
    // Storing text in cells avoids embedding string literals inside the formula itself.
    const HELPER_ROW = 100
    const lastCatLetter = getColumnLetter(AVAILABLE_CATEGORIES.length - 1) // "I" for 9 categories
    AVAILABLE_CATEGORIES.forEach((cat, colIndex) => {
      const units = CATEGORY_UNIT_MAP[cat] || []
      const colLetter = getColumnLetter(colIndex)
      catSheet.getCell(HELPER_ROW, colIndex + 1).value =
        `CatUnits!$${colLetter}$2:$${colLetter}$${1 + units.length}`
    })

    // Unit formula: zero embedded string literals or & → fully XML-safe for ExcelJS.
    const catColLetter = getColumnLetter(COL.category) // "B"
    const unitFormula =
      `INDIRECT(INDEX(CatUnits!$A$${HELPER_ROW}:$${lastCatLetter}$${HELPER_ROW},1,MATCH(${catColLetter}${DATA_FIRST_ROW},CatUnits!$A$1:$${lastCatLetter}$1,0)))`

    // ── Lookup columns for flat-list dropdowns ────────────────────────────────
    // WPS Office (and some Excel versions) interpret formula-string validations
    // like `"AC Systems,Ductwork,..."` as actual cell formulas and overwrite the
    // user-selected value with the formula-evaluation result (the full list string).
    // Using a RANGE REFERENCE instead of a formula string avoids this entirely —
    // WPS stores only the selected value in the cell, never a formula.
    //
    // We place these lists in columns beyond the unit data (A–I, rows 2–7):
    //   Column K (idx 10): AVAILABLE_CATEGORIES  → category dropdown
    //   Column L (idx 11): VALID_STATUSES         → status dropdown
    //   Column M (idx 12): CAPACITY_OPTIONS       → capacity dropdown
    const CAT_COL    = 10   // 0-based → "K"
    const STATUS_COL = 11   // 0-based → "L"
    const CAP_COL    = 12   // 0-based → "M"

    AVAILABLE_CATEGORIES.forEach((cat, i) => {
      catSheet.getCell(i + 1, CAT_COL + 1).value = cat
    })
    VALID_STATUSES.forEach((s, i) => {
      catSheet.getCell(i + 1, STATUS_COL + 1).value = s
    })
    CAPACITY_OPTIONS.forEach((c, i) => {
      catSheet.getCell(i + 1, CAP_COL + 1).value = c
    })

    const catListRef  = `CatUnits!$${getColumnLetter(CAT_COL)}$1:$${getColumnLetter(CAT_COL)}$${AVAILABLE_CATEGORIES.length}`
    const statusListRef = `CatUnits!$${getColumnLetter(STATUS_COL)}$1:$${getColumnLetter(STATUS_COL)}$${VALID_STATUSES.length}`
    const capListRef  = `CatUnits!$${getColumnLetter(CAP_COL)}$1:$${getColumnLetter(CAP_COL)}$${CAPACITY_OPTIONS.length}`

    // ── Main sheet ────────────────────────────────────────────────────────────
    const sheet = workbook.addWorksheet("Inventory Items", {
      views: [{ state: "frozen", ySplit: 2 }],
    })

    // Header row
    sheet.addRow(BULK_COLUMNS as unknown as string[])

    // Hint row
    const hints = BULK_COLUMNS.map((col) => {
      if (col === "name")                return "Required"
      if (col === "category")            return "Required — select first"
      if (col === "unit")                return "Required — filtered by category"
      if (col === "capacity")            return "Optional (AC Systems / Equipment only)"
      if (col === "maintenanceTemplate") return "Optional — select from dropdown"
      return "Optional"
    })
    sheet.addRow(hints)

    // Column widths
    sheet.columns = BULK_COLUMNS.map((col) => ({
      width:
        col === "maintenanceTemplate"                  ? 30
        : col === "specifications" || col === "description" ? 22
        : col === "name"                               ? 20
        : 14,
    }))

    // Style rows
    const headerRow = sheet.getRow(1)
    headerRow.font = { bold: true }
    headerRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2E8F0" } }
    const hintRow = sheet.getRow(2)
    hintRow.font = { italic: true, color: { argb: "FF6B7280" } }

    const range = (col: number) =>
      `${getColumnLetter(col)}${DATA_FIRST_ROW}:${getColumnLetter(col)}${DATA_LAST_ROW}`

    // ── Dropdown: Category ────────────────────────────────────────────────────
    ;(sheet as any).dataValidations.add(range(COL.category), {
      type: "list",
      allowBlank: false,
      formulae: [catListRef],
      showInputMessage: true,
      promptTitle: "Category",
      prompt: "Select a category first — the Unit dropdown will update accordingly",
      showErrorMessage: true,
      errorTitle: "Invalid Category",
      error: `Choose: ${AVAILABLE_CATEGORIES.join(", ")}`,
    })

    // ── Dropdown: Unit — dependent on Category ────────────────────────────────
    ;(sheet as any).dataValidations.add(range(COL.unit), {
      type: "list",
      allowBlank: false,
      formulae: [unitFormula],
      showInputMessage: true,
      promptTitle: "Unit",
      prompt: "Select a category first — only valid units will appear here",
      showErrorMessage: true,
      errorTitle: "Invalid Unit",
      error: "Please select a valid category first, then pick a unit from the list",
    })

    // ── Dropdown: Status ──────────────────────────────────────────────────────
    ;(sheet as any).dataValidations.add(range(COL.status), {
      type: "list",
      allowBlank: true,
      formulae: [statusListRef],
      showErrorMessage: true,
      errorTitle: "Invalid Status",
      error: `Choose: ${VALID_STATUSES.join(", ")} or leave empty for Active`,
    })

    // ── Dropdown: Capacity (TR) ───────────────────────────────────────────────
    ;(sheet as any).dataValidations.add(range(COL.capacity), {
      type: "list",
      allowBlank: true,
      formulae: [capListRef],
      showInputMessage: true,
      promptTitle: "Capacity (TR)",
      prompt: "Only for AC Systems and Equipment categories",
      showErrorMessage: true,
      errorTitle: "Invalid Capacity",
      error: `Choose: ${CAPACITY_OPTIONS.join(", ")} TR`,
    })

    // ── Dropdown: Maintenance Template ────────────────────────────────────────
    if (templateNames.length > 0) {
      const listSheet = workbook.addWorksheet("Lists")
      listSheet.state = "hidden"
      templateNames.forEach((name, i) => {
        listSheet.getCell(i + 1, 1).value = name
      })
      ;(sheet as any).dataValidations.add(range(COL.maintenanceTemplate), {
        type: "list",
        allowBlank: true,
        formulae: [`Lists!$A$1:$A$${templateNames.length}`],
        showInputMessage: true,
        promptTitle: "Maintenance Template",
        prompt: "Select a maintenance template",
        showErrorMessage: false,
      })
    }

    const buffer = await workbook.xlsx.writeBuffer()

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="inventory_items_template.xlsx"`,
        "Content-Length": String(buffer.byteLength),
      },
    })
  } catch (error) {
    console.error("Inventory items template error:", error)
    return NextResponse.json(
      { success: false, error: "Failed to generate template" },
      { status: 500 }
    )
  }
}
