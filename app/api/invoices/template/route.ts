import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import ExcelJS from "exceljs"
import { getBulkColumns, VALID_STATUSES, type InvoiceType } from "@/lib/invoice-bulk"
import { CURRENCIES } from "@/lib/constants/preferences"

// Data rows: row 3 to 302 (max 300 item rows = ~100 invoices with 3 items each).
// Row 1 = headers, row 2 = hints.
const DATA_FIRST_ROW = 3
const DATA_LAST_ROW = 302

function getColumnLetter(index: number): string {
  let letter = ""
  let n = index
  while (n >= 0) {
    letter = String.fromCharCode((n % 26) + 65) + letter
    n = Math.floor(n / 26) - 1
  }
  return letter
}

const REQUIRED_BY_TYPE: Record<InvoiceType, Set<string>> = {
  PROJECT: new Set(["invoiceNumber", "projectName", "invoiceDate", "dueDate", "itemDescription", "itemQuantity", "itemUnitPrice"]),
  INDIVIDUAL: new Set(["invoiceNumber", "invoiceDate", "dueDate", "clientName", "clientAddress", "itemDescription", "itemQuantity", "itemUnitPrice"]),
  SERVICE: new Set(["invoiceNumber", "amcContractNo", "invoiceDate", "dueDate", "itemDescription", "itemQuantity", "itemUnitPrice"]),
}

const CONDITIONAL_BY_TYPE: Record<InvoiceType, Set<string>> = {
  PROJECT: new Set(["clientName", "clientEmail", "clientAddress"]),
  INDIVIDUAL: new Set(["clientEmail"]),
  SERVICE: new Set(["clientName", "clientEmail", "clientAddress"]),
}

const COL_WIDTHS: Record<string, number> = {
  invoiceNumber: 18, projectName: 26, amcContractNo: 22,
  invoiceDate: 14, dueDate: 14, status: 12, milestone: 16,
  paymentTerms: 14, currency: 10, taxRate: 10, notes: 26,
  clientName: 22, clientEmail: 24, clientAddress: 30,
  itemDescription: 32, itemQuantity: 12, itemUnitPrice: 14, itemAmount: 14,
}

const TYPE_LABELS: Record<InvoiceType, string> = {
  PROJECT: "Project Invoices",
  INDIVIDUAL: "Individual Invoices",
  SERVICE: "Service (AMC) Invoices",
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const rawType = (searchParams.get("type") || "PROJECT").toUpperCase()
    const invoiceType: InvoiceType = ["PROJECT", "INDIVIDUAL", "SERVICE"].includes(rawType)
      ? (rawType as InvoiceType)
      : "PROJECT"

    const COLUMNS = getBulkColumns(invoiceType)
    const REQUIRED = REQUIRED_BY_TYPE[invoiceType]
    const CONDITIONAL = CONDITIONAL_BY_TYPE[invoiceType]

    // Fetch dropdown data based on type
    const [projects, amcs, clients] = await Promise.all([
      invoiceType === "PROJECT"
        ? prisma.project.findMany({
            where: { companyId: user.companyId! },
            select: { id: true, name: true },
            orderBy: { name: "asc" },
          })
        : Promise.resolve([]),
      invoiceType === "SERVICE"
        ? prisma.amc.findMany({
            where: { companyId: user.companyId! },
            select: { id: true, contractNo: true },
            orderBy: { contractNo: "asc" },
          })
        : Promise.resolve([]),
      invoiceType === "INDIVIDUAL"
        ? prisma.client.findMany({
            where: { companyId: user.companyId! },
            select: { id: true, name: true },
            orderBy: { name: "asc" },
          })
        : Promise.resolve([]),
    ])

    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet(TYPE_LABELS[invoiceType], { views: [{ state: "frozen", ySplit: 2 }] })

    // ── Row 1: Headers ─────────────────────────────────────────────────────────
    sheet.addRow([...COLUMNS, "itemAmount"] as string[])

    // ── Row 2: Hints ───────────────────────────────────────────────────────────
    const hints = [
      ...COLUMNS.map((col) =>
        REQUIRED.has(col) ? "Required" : CONDITIONAL.has(col) ? "Optional (auto-filled)" : "Optional"
      ),
      "Auto-calculated",
    ]
    sheet.addRow(hints)

    // ── Style header row ───────────────────────────────────────────────────────
    const headerRow = sheet.getRow(1)
    headerRow.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } }
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A5F" } } as any
      cell.alignment = { vertical: "middle", horizontal: "center" }
    })
    headerRow.height = 22

    // ── Style hints row ────────────────────────────────────────────────────────
    const hintRow = sheet.getRow(2)
    hintRow.eachCell((cell, colNumber) => {
      const col = COLUMNS[colNumber - 1] as string
      let color = "FFF1F5F9" // optional = light grey-blue
      if (REQUIRED.has(col)) color = "FFFDE68A"        // required = yellow
      else if (CONDITIONAL.has(col)) color = "FFFEF3C7" // conditional = light yellow
      cell.font = { italic: true, size: 9 }
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: color } } as any
    })

    // ── Column widths ──────────────────────────────────────────────────────────
    sheet.columns = [...COLUMNS, "itemAmount"].map((col) => ({ width: COL_WIDTHS[col] ?? 16 }))

    const range = (col: number) =>
      `${getColumnLetter(col)}${DATA_FIRST_ROW}:${getColumnLetter(col)}${DATA_LAST_ROW}`

    // ── Column indexes ─────────────────────────────────────────────────────────
    const colInvoiceDate = COLUMNS.indexOf("invoiceDate" as any)
    const colDueDate     = COLUMNS.indexOf("dueDate" as any)
    const colStatus      = COLUMNS.indexOf("status" as any)
    const colCurrency    = COLUMNS.indexOf("currency" as any)
    const colQty         = COLUMNS.indexOf("itemQuantity" as any)
    const colPrice       = COLUMNS.indexOf("itemUnitPrice" as any)
    const colAmount      = COLUMNS.length
    const colProject     = COLUMNS.indexOf("projectName" as any)
    const colAmc         = COLUMNS.indexOf("amcContractNo" as any)
    const colClientName  = COLUMNS.indexOf("clientName" as any)

    const qtyLetter     = getColumnLetter(colQty)
    const priceLetter   = getColumnLetter(colPrice)
    const amountLetter  = getColumnLetter(colAmount)
    const dateLetterInv = getColumnLetter(colInvoiceDate)
    const dateLetterDue = getColumnLetter(colDueDate)

    // ── Date columns ───────────────────────────────────────────────────────────
    for (let r = DATA_FIRST_ROW; r <= DATA_LAST_ROW; r++) {
      sheet.getCell(`${dateLetterInv}${r}`).numFmt = "dd-mm-yyyy"
      sheet.getCell(`${dateLetterDue}${r}`).numFmt = "dd-mm-yyyy"
    }
    sheet.getCell(1, colInvoiceDate + 1).note = {
      texts: [{ text: "Click the cell and use the calendar picker, or type a date like 15-03-2026." }],
    } as any
    sheet.getCell(1, colDueDate + 1).note = {
      texts: [{ text: "Click the cell and use the calendar picker, or type a date like 30-04-2026." }],
    } as any

    // ── itemAmount formula ─────────────────────────────────────────────────────
    for (let r = DATA_FIRST_ROW; r <= DATA_LAST_ROW; r++) {
      const cell = sheet.getCell(`${amountLetter}${r}`)
      cell.value = { formula: `IF(AND(${qtyLetter}${r}<>"",${priceLetter}${r}<>""),${qtyLetter}${r}*${priceLetter}${r},"")` } as any
      cell.numFmt = "#,##0.00"
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0F9FF" } } as any
      cell.font = { color: { argb: "FF1E3A5F" } }
    }
    sheet.getCell(1, colAmount + 1).note = {
      texts: [{ text: "Auto-calculated: Quantity × Rate. Do NOT edit this column." }],
    } as any

    // ── Number formats ─────────────────────────────────────────────────────────
    for (let r = DATA_FIRST_ROW; r <= DATA_LAST_ROW; r++) {
      sheet.getCell(`${qtyLetter}${r}`).numFmt = "#,##0"
      sheet.getCell(`${priceLetter}${r}`).numFmt = "#,##0.00"
    }

    // ── PROJECT: projectName dropdown ──────────────────────────────────────────
    if (invoiceType === "PROJECT" && colProject >= 0 && projects.length > 0) {
      const projectNames = projects.map((p) => p.name)
      const formula = projectNames.join(",")
      if (formula.length <= 255) {
        ;(sheet as any).dataValidations.add(range(colProject), {
          type: "list", allowBlank: true, formulae: [`"${formula}"`], showErrorMessage: false,
        })
      } else {
        const hidden = workbook.addWorksheet("_projects", { state: "veryHidden" })
        projectNames.forEach((name, i) => { hidden.getCell(i + 1, 1).value = name })
        ;(sheet as any).dataValidations.add(range(colProject), {
          type: "list", allowBlank: true, formulae: [`_projects!$A$1:$A$${projectNames.length}`], showErrorMessage: false,
        })
      }
      sheet.getCell(1, colProject + 1).note = {
        texts: [{ text: "Select a project. Client name, email & address will auto-fill on upload if left blank." }],
      } as any
    }

    // ── SERVICE: amcContractNo dropdown ───────────────────────────────────────
    if (invoiceType === "SERVICE" && colAmc >= 0 && amcs.length > 0) {
      const contractNos = amcs.map((a) => a.contractNo)
      const formula = contractNos.join(",")
      if (formula.length <= 255) {
        ;(sheet as any).dataValidations.add(range(colAmc), {
          type: "list", allowBlank: false, formulae: [`"${formula}"`], showErrorMessage: true,
          errorTitle: "Invalid AMC", error: "Select a valid AMC contract number from the dropdown.",
        })
      } else {
        const hidden = workbook.addWorksheet("_amcs", { state: "veryHidden" })
        contractNos.forEach((no, i) => { hidden.getCell(i + 1, 1).value = no })
        ;(sheet as any).dataValidations.add(range(colAmc), {
          type: "list", allowBlank: false, formulae: [`_amcs!$A$1:$A$${contractNos.length}`], showErrorMessage: false,
        })
      }
      sheet.getCell(1, colAmc + 1).note = {
        texts: [{ text: "Select an AMC contract number. Client info will auto-fill on upload if left blank." }],
      } as any
    }

    // ── Status dropdown ────────────────────────────────────────────────────────
    ;(sheet as any).dataValidations.add(range(colStatus), {
      type: "list", allowBlank: true, formulae: [`"${VALID_STATUSES.join(",")}"`],
      showErrorMessage: true, errorTitle: "Invalid Status",
      error: `Choose one of: ${VALID_STATUSES.join(", ")} (default: draft)`,
    })

    // ── Currency dropdown ──────────────────────────────────────────────────────
    if (colCurrency >= 0) {
      const currencyCodes = CURRENCIES.map((c) => c.value).join(",")
      ;(sheet as any).dataValidations.add(range(colCurrency), {
        type: "list", allowBlank: true, formulae: [`"${currencyCodes}"`],
        showErrorMessage: true, errorTitle: "Invalid Currency",
        error: "Select a valid currency code (e.g. INR, USD, EUR)",
      })
      sheet.getCell(1, colCurrency + 1).note = {
        texts: [{ text: "Optional. Leave blank to use company default currency. Tax (GST) is only applied for INR." }],
      } as any
    }

    // ── INDIVIDUAL: clientName dropdown from DB clients ────────────────────────
    if (invoiceType === "INDIVIDUAL" && colClientName >= 0 && clients.length > 0) {
      const clientNames = clients.map((c) => c.name)
      const formula = clientNames.join(",")
      if (formula.length <= 255) {
        ;(sheet as any).dataValidations.add(range(colClientName), {
          type: "list", allowBlank: true, formulae: [`"${formula}"`], showErrorMessage: false,
        })
      } else {
        const hidden = workbook.addWorksheet("_clients", { state: "veryHidden" })
        clientNames.forEach((name, i) => { hidden.getCell(i + 1, 1).value = name })
        ;(sheet as any).dataValidations.add(range(colClientName), {
          type: "list", allowBlank: true, formulae: [`_clients!$A$1:$A$${clientNames.length}`], showErrorMessage: false,
        })
      }
      sheet.getCell(1, colClientName + 1).note = {
        texts: [{ text: "Select an existing client or type a new client name." }],
      } as any
    }

    // ── Tip note ───────────────────────────────────────────────────────────────
    const tipByType: Record<InvoiceType, string> = {
      PROJECT: "TIP: Each row = one line item. Use the same invoiceNumber for all items in one invoice. Select a project to auto-fill client info.",
      INDIVIDUAL: "TIP: Each row = one line item. Use the same invoiceNumber for all items in one invoice. clientName and clientAddress are required.",
      SERVICE: "TIP: Each row = one line item. Use the same invoiceNumber for all items in one invoice. Select an AMC Contract No — client info will auto-fill.",
    }
    sheet.getCell("A1").note = { texts: [{ text: tipByType[invoiceType] }] } as any

    // ── Hidden meta sheet: stores invoiceType so upload can auto-detect ────────
    const metaSheet = workbook.addWorksheet("_meta", { state: "veryHidden" })
    metaSheet.getCell("A1").value = invoiceType

    const buffer = await workbook.xlsx.writeBuffer()
    const filename = `invoices_template_${invoiceType.toLowerCase()}.xlsx`

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": String(buffer.byteLength),
      },
    })
  } catch (error) {
    console.error("Invoices template error:", error)
    return NextResponse.json(
      { success: false, error: "Failed to generate template" },
      { status: 500 }
    )
  }
}
