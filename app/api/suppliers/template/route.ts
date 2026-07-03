import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import ExcelJS from "exceljs"
import {
  BULK_COLUMNS,
  VALID_CATEGORIES,
  VALID_PAYMENT_TERMS,
  VALID_STATUSES
} from "@/lib/supplier-bulk"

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

const REQUIRED_COLUMNS = new Set(["name", "contactPerson", "email", "phone", "category"])

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet("Suppliers", { views: [{ state: "frozen", ySplit: 2 }] })

    // Header row (column names)
    sheet.addRow(BULK_COLUMNS as unknown as string[])

    // Hint row: Required / Optional
    const hints = BULK_COLUMNS.map((col) =>
      REQUIRED_COLUMNS.has(col) ? "Required" : "Optional"
    )
    sheet.addRow(hints)

    // Column widths
    sheet.columns = BULK_COLUMNS.map((col) => ({
      width: ["name", "email", "address", "notes"].includes(col) ? 22 : 16,
    }))

    const range = (col: number) =>
      `${getColumnLetter(col)}${DATA_FIRST_ROW}:${getColumnLetter(col)}${DATA_LAST_ROW}`

    const colCategory = BULK_COLUMNS.indexOf("category")
    const colPaymentTerms = BULK_COLUMNS.indexOf("paymentTerms")
    const colStatus = BULK_COLUMNS.indexOf("status")

    // Dropdown: category
    ;(sheet as any).dataValidations.add(range(colCategory), {
      type: "list",
      allowBlank: false,
      formulae: [`"${VALID_CATEGORIES.join(",")}"`],
      showErrorMessage: true,
      errorTitle: "Invalid Category",
      error: `Choose one of: ${VALID_CATEGORIES.join(", ")}`,
    })

    // Dropdown: paymentTerms
    ;(sheet as any).dataValidations.add(range(colPaymentTerms), {
      type: "list",
      allowBlank: true,
      formulae: [`"${VALID_PAYMENT_TERMS.join(",")}"`],
      showErrorMessage: true,
      errorTitle: "Invalid Payment Terms",
      error: `Choose one of: ${VALID_PAYMENT_TERMS.join(", ")}`,
    })

    // Dropdown: status
    ;(sheet as any).dataValidations.add(range(colStatus), {
      type: "list",
      allowBlank: true,
      formulae: [`"${VALID_STATUSES.join(",")}"`],
      showErrorMessage: true,
      errorTitle: "Invalid Status",
      error: `Choose one of: ${VALID_STATUSES.join(", ")} (default: active)`,
    })

    const buffer = await workbook.xlsx.writeBuffer()

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="suppliers_template.xlsx"`,
        "Content-Length": String(buffer.byteLength),
      },
    })
  } catch (error) {
    console.error("Suppliers template error:", error)
    return NextResponse.json(
      { success: false, error: "Failed to generate template" },
      { status: 500 }
    )
  }
}
