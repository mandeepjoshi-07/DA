import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import ExcelJS from "exceljs"

const DATA_FIRST_ROW = 3
const DATA_LAST_ROW = 102  // max 100 clients per upload

function colLetter(index: number): string {
  let letter = ""
  let n = index
  while (n >= 0) {
    letter = String.fromCharCode((n % 26) + 65) + letter
    n = Math.floor(n / 26) - 1
  }
  return letter
}

const COL = { name: 0, email: 1, phone: 2, companyName: 3, address: 4, status: 5, notes: 6 }

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const workbook = new ExcelJS.Workbook()
    const statusListRef = `"active,inactive"`

    // ── Main sheet ────────────────────────────────────────────────────────────
    const sheet = workbook.addWorksheet("Clients", {
      views: [{ state: "frozen", ySplit: 2 }],
    })

    // Header row
    sheet.addRow(["name", "email", "phone", "companyName", "address", "status", "notes"])

    // Hint row
    sheet.addRow([
      "Required — min 2 characters",
      "Optional — valid email address if provided",
      "Required — include country code e.g. +919876543210",
      "Required — company name",
      "Required — full address",
      "Required — select active or inactive",
      "Optional — any additional notes",
    ])

    // Column widths
    sheet.columns = [
      { width: 22 },  // name
      { width: 28 },  // email
      { width: 22 },  // phone
      { width: 24 },  // companyName
      { width: 32 },  // address
      { width: 14 },  // status
      { width: 30 },  // notes
    ]

    // Style header row — bold only, no background
    sheet.getRow(1).font = { bold: true }

    // Style hint row — italic grey, no background
    sheet.getRow(2).font = { italic: true, color: { argb: "FF6B7280" }, size: 9 }

    const range = (col: number) =>
      `${colLetter(col)}${DATA_FIRST_ROW}:${colLetter(col)}${DATA_LAST_ROW}`

    // ── Dropdown: Status ──────────────────────────────────────────────────────
    ;(sheet as any).dataValidations.add(range(COL.status), {
      type: "list",
      allowBlank: false,
      formulae: [statusListRef],
      showInputMessage: true,
      promptTitle: "Status",
      prompt: "Select a status: active, inactive",
      showErrorMessage: true,
      errorTitle: "Invalid Status",
      error: "Choose one of: active, inactive",
    })

    const buffer = await workbook.xlsx.writeBuffer()

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="clients_bulk_upload_template.xlsx"`,
        "Content-Length": String(buffer.byteLength),
      },
    })
  } catch (error) {
    console.error("Clients template error:", error)
    return NextResponse.json({ success: false, error: "Failed to generate template" }, { status: 500 })
  }
}
