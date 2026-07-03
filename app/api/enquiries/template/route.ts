import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import ExcelJS from "exceljs"
import {
  BULK_COLUMNS,
  VALID_PROJECT_TYPES,
  VALID_PRIORITIES,
  VALID_STATUSES,
  VALID_SOURCES,
} from "@/lib/enquiry-bulk"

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

const REQUIRED_COLUMNS = new Set(["clientName", "clientPhone", "projectType", "source"])

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet("Enquiries", { views: [{ state: "frozen", ySplit: 2 }] })

    // Header row (column names)
    sheet.addRow(BULK_COLUMNS as unknown as string[])

    // Hint row: Required / Optional
    const hints = BULK_COLUMNS.map((col) =>
      REQUIRED_COLUMNS.has(col) ? "Required" : "Optional"
    )
    sheet.addRow(hints)

    // Column widths
    sheet.columns = BULK_COLUMNS.map((col) => ({
      width: ["clientName", "clientEmail", "clientAddress", "projectDescription", "notes"].includes(col) ? 22 : 16,
    }))

    const range = (col: number) =>
      `${getColumnLetter(col)}${DATA_FIRST_ROW}:${getColumnLetter(col)}${DATA_LAST_ROW}`

    const colProjectType = BULK_COLUMNS.indexOf("projectType")
    const colPriority = BULK_COLUMNS.indexOf("priority")
    const colStatus = BULK_COLUMNS.indexOf("status")
    const colSource = BULK_COLUMNS.indexOf("source")

    // Dropdown: projectType
    ;(sheet as any).dataValidations.add(range(colProjectType), {
      type: "list",
      allowBlank: false,
      formulae: [`"${VALID_PROJECT_TYPES.join(",")}"`],
      showErrorMessage: true,
      errorTitle: "Invalid Project Type",
      error: `Choose one of: ${VALID_PROJECT_TYPES.join(", ")}`,
    })

    // Dropdown: priority
    ;(sheet as any).dataValidations.add(range(colPriority), {
      type: "list",
      allowBlank: true,
      formulae: [`"${VALID_PRIORITIES.join(",")}"`],
      showErrorMessage: true,
      errorTitle: "Invalid Priority",
      error: `Choose one of: ${VALID_PRIORITIES.join(", ")} (default: medium)`,
    })

    // Dropdown: status
    ;(sheet as any).dataValidations.add(range(colStatus), {
      type: "list",
      allowBlank: true,
      formulae: [`"${VALID_STATUSES.join(",")}"`],
      showErrorMessage: true,
      errorTitle: "Invalid Status",
      error: `Choose one of: ${VALID_STATUSES.join(", ")} (default: new)`,
    })

    // Dropdown: source
    ;(sheet as any).dataValidations.add(range(colSource), {
      type: "list",
      allowBlank: false,
      formulae: [`"${VALID_SOURCES.join(",")}"`],
      showErrorMessage: true,
      errorTitle: "Invalid Source",
      error: `Choose one of: ${VALID_SOURCES.join(", ")}`,
    })

    const buffer = await workbook.xlsx.writeBuffer()

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="enquiries_template.xlsx"`,
        "Content-Length": String(buffer.byteLength),
      },
    })
  } catch (error) {
    console.error("Enquiries template error:", error)
    return NextResponse.json(
      { success: false, error: "Failed to generate template" },
      { status: 500 }
    )
  }
}
