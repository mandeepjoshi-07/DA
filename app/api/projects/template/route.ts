import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import ExcelJS from "exceljs"
import {
  BULK_COLUMNS,
  VALID_PROJECT_TYPES,
  PROJECT_TYPE_LABELS,
  VALID_PRIORITIES,
  VALID_UNIT_SYSTEMS,
} from "@/lib/project-bulk"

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

const REQUIRED_COLUMNS = new Set([
  "name",
  "clientName",
  "locationAddress",
  "locationCity",
  "startDate",
])
// these fields are required only when adding a new client (name not in DB)
const CONDITIONAL_COLUMNS = new Set(["clientPhone", "clientCompany", "clientAddress"])

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Fetch company default unit system
    const company = await prisma.company.findUnique({
      where: { id: user.companyId! },
      select: { unitSystem: true },
    })
    const defaultUnitSystem = (company?.unitSystem as string) || "Imperial"

    // Fetch managers + active clients in parallel (same queries as /projects/new)
    const [managers, clients] = await Promise.all([
      prisma.user.findMany({
        where: {
          companyId: user.companyId!,
          isActive: true,
          role: { in: ["owner", "admin", "manager"] },
        },
        select: { id: true, firstName: true, lastName: true, role: true },
        orderBy: [{ role: "asc" }, { firstName: "asc" }, { lastName: "asc" }],
      }),
      prisma.client.findMany({
        where: { companyId: user.companyId!, deletedAt: null, isActive: true },
        select: { id: true, name: true, email: true, phone: true, companyName: true, address: true },
        orderBy: { name: "asc" },
      }),
    ])

    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet("Projects", { views: [{ state: "frozen", ySplit: 2 }] })

    // ── Row 1: Headers ──────────────────────────────────────────────────────────
    sheet.addRow(BULK_COLUMNS as unknown as string[])

    // ── Row 2: Required / Optional hints ───────────────────────────────────────
    const hints = BULK_COLUMNS.map((col) =>
      REQUIRED_COLUMNS.has(col) ? "Required" : CONDITIONAL_COLUMNS.has(col) ? "Required if new client" : "Optional"
    )
    sheet.addRow(hints)

    // ── Column widths ───────────────────────────────────────────────────────────
    const wideColumns = new Set([
      "name", "clientName", "clientEmail", "clientAddress", "locationAddress", "description", "notes",
    ])
    sheet.columns = BULK_COLUMNS.map((col) => ({
      width: wideColumns.has(col) ? 26 : 16,
    }))

    const range = (col: number) =>
      `${getColumnLetter(col)}${DATA_FIRST_ROW}:${getColumnLetter(col)}${DATA_LAST_ROW}`

    const colProjectType = BULK_COLUMNS.indexOf("projectType")
    const colPriority = BULK_COLUMNS.indexOf("priority")
    const colUnitSystem = BULK_COLUMNS.indexOf("unitSystem")
    const colClientName = BULK_COLUMNS.indexOf("clientName")
    const colClientEmail = BULK_COLUMNS.indexOf("clientEmail")
    const colClientPhone = BULK_COLUMNS.indexOf("clientPhone")
    const colClientCompany = BULK_COLUMNS.indexOf("clientCompany")
    const colClientAddress = BULK_COLUMNS.indexOf("clientAddress")
    const colProjectManager = BULK_COLUMNS.indexOf("projectManager")
    const colRequiresPermit = BULK_COLUMNS.indexOf("requiresPermit")
    const colHasExistingSystem = BULK_COLUMNS.indexOf("hasExistingSystem")

    // ── Dropdown: projectType — same display labels as the form ─────────────────
    const projectTypeList = VALID_PROJECT_TYPES.map((v) => PROJECT_TYPE_LABELS[v])
    ;(sheet as any).dataValidations.add(range(colProjectType), {
      type: "list",
      allowBlank: true,
      formulae: [`"${projectTypeList.join(",")}"`],
      showErrorMessage: true,
      errorTitle: "Invalid Project Type",
      error: `Choose one of: ${projectTypeList.join(", ")}`,
    })

    // ── Dropdown: priority ──────────────────────────────────────────────────────
    ;(sheet as any).dataValidations.add(range(colPriority), {
      type: "list",
      allowBlank: true,
      formulae: [`"${VALID_PRIORITIES.join(",")}"`],
      showErrorMessage: true,
      errorTitle: "Invalid Priority",
      error: `Choose one of: ${VALID_PRIORITIES.join(", ")} (default: medium)`,
    })

    // ── Dropdown: unitSystem — pre-selected with company default ────────────────
    ;(sheet as any).dataValidations.add(range(colUnitSystem), {
      type: "list",
      allowBlank: true,
      formulae: [`"${VALID_UNIT_SYSTEMS.join(",")}"`],
      showErrorMessage: true,
      errorTitle: "Invalid Unit System",
      error: `Choose Imperial or SI (company default: ${defaultUnitSystem})`,
    })

    // ── Hidden _clients sheet: A=name, B=email, C=phone, D=companyName, E=address ─
    if (clients.length > 0) {
      const hiddenClients = workbook.addWorksheet("_clients", { state: "veryHidden" })
      clients.forEach((c, i) => {
        hiddenClients.getCell(i + 1, 1).value = c.name
        hiddenClients.getCell(i + 1, 2).value = c.email || ""
        hiddenClients.getCell(i + 1, 3).value = c.phone || ""
        hiddenClients.getCell(i + 1, 4).value = (c as any).companyName || ""
        hiddenClients.getCell(i + 1, 5).value = (c as any).address || ""
      })

      // clientName dropdown from hidden sheet (allow typing new names too)
      ;(sheet as any).dataValidations.add(range(colClientName), {
        type: "list",
        allowBlank: true,
        formulae: [`_clients!$A$1:$A$${clients.length}`],
        showErrorMessage: false,
      })

      // VLOOKUP formulas: selecting an existing client auto-fills all client details
      const clientNameLetter = getColumnLetter(colClientName)
      for (let r = DATA_FIRST_ROW; r <= DATA_LAST_ROW; r++) {
        sheet.getCell(r, colClientEmail + 1).value = {
          formula: `IFERROR(VLOOKUP(${clientNameLetter}${r},_clients!$A:$E,2,0),"")`,
          result: "",
        } as any
        sheet.getCell(r, colClientPhone + 1).value = {
          formula: `IFERROR(VLOOKUP(${clientNameLetter}${r},_clients!$A:$E,3,0),"")`,
          result: "",
        } as any
        sheet.getCell(r, colClientCompany + 1).value = {
          formula: `IFERROR(VLOOKUP(${clientNameLetter}${r},_clients!$A:$E,4,0),"")`,
          result: "",
        } as any
        sheet.getCell(r, colClientAddress + 1).value = {
          formula: `IFERROR(VLOOKUP(${clientNameLetter}${r},_clients!$A:$E,5,0),"")`,
          result: "",
        } as any
      }

      sheet.getCell(1, colClientName + 1).note = {
        texts: [{ text: "Select an existing client — all details auto-fill. Type a new name to add a new client (fill details manually)." }],
      } as any
      sheet.getCell(1, colClientEmail + 1).note = {
        texts: [{ text: "Optional. Auto-filled when an existing client is selected." }],
      } as any
      sheet.getCell(1, colClientPhone + 1).note = {
        texts: [{ text: "Auto-filled when an existing client is selected. Required if adding a new client." }],
      } as any
      sheet.getCell(1, colClientCompany + 1).note = {
        texts: [{ text: "Auto-filled when an existing client is selected. Required if adding a new client." }],
      } as any
      sheet.getCell(1, colClientAddress + 1).note = {
        texts: [{ text: "Auto-filled when an existing client is selected. Required if adding a new client." }],
      } as any
    }

    // ── Dropdown: projectManager — dynamic from DB ──────────────────────────────
    if (managers.length > 0) {
      // Format matching the form: "First Last - role"
      const managerList = managers.map(
        (m) => `${m.firstName} ${m.lastName} - ${m.role}`
      )
      // ExcelJS inline formula has a ~255 char limit; use a hidden sheet if list is long
      const formulaStr = managerList.join(",")
      if (formulaStr.length <= 255) {
        ;(sheet as any).dataValidations.add(range(colProjectManager), {
          type: "list",
          allowBlank: true,
          formulae: [`"${formulaStr}"`],
          showErrorMessage: true,
          errorTitle: "Invalid Project Manager",
          error: `Choose a manager from the list`,
        })
      } else {
        // Too many managers for inline formula — use a hidden reference sheet
        const hiddenSheet = workbook.addWorksheet("_managers", {
          state: "veryHidden",
        })
        managerList.forEach((name, i) => {
          hiddenSheet.getCell(i + 1, 1).value = name
        })
        const lastRow = managerList.length
        const sheetRef = `_managers!$A$1:$A$${lastRow}`
        ;(sheet as any).dataValidations.add(range(colProjectManager), {
          type: "list",
          allowBlank: true,
          formulae: [sheetRef],
          showErrorMessage: true,
          errorTitle: "Invalid Project Manager",
          error: `Choose a manager from the list`,
        })
      }
    }

    // ── Dropdown: requiresPermit ────────────────────────────────────────────────
    ;(sheet as any).dataValidations.add(range(colRequiresPermit), {
      type: "list",
      allowBlank: true,
      formulae: [`"Yes,No"`],
      showErrorMessage: true,
      errorTitle: "Invalid Value",
      error: `Choose Yes or No (default: No)`,
    })

    // ── Dropdown: hasExistingSystem ─────────────────────────────────────────────
    ;(sheet as any).dataValidations.add(range(colHasExistingSystem), {
      type: "list",
      allowBlank: true,
      formulae: [`"Yes,No"`],
      showErrorMessage: true,
      errorTitle: "Invalid Value",
      error: `Choose Yes or No (default: No)`,
    })

    // ── Date columns: format as date so Excel shows the date picker ────────────
    const colStartDate = BULK_COLUMNS.indexOf("startDate")
    const colEndDate = BULK_COLUMNS.indexOf("endDate")

    const dateColLetterStart = getColumnLetter(colStartDate)
    const dateColLetterEnd = getColumnLetter(colEndDate)

    // Format date columns as dates — Excel 365 automatically shows a calendar
    // date picker for cells with a date number format. No data validation needed;
    // the numFmt alone triggers the picker and lets Excel handle locale-aware parsing.
    for (let r = DATA_FIRST_ROW; r <= DATA_LAST_ROW; r++) {
      const startCell = sheet.getCell(`${dateColLetterStart}${r}`)
      const endCell = sheet.getCell(`${dateColLetterEnd}${r}`)
      startCell.numFmt = "dd-mm-yyyy"
      endCell.numFmt = "dd-mm-yyyy"
    }

    // Column header notes
    sheet.getCell(1, colStartDate + 1).note = {
      texts: [{ text: "Click the cell and use the calendar picker, or type a date like 15-03-2026." }],
    } as any
    sheet.getCell(1, colEndDate + 1).note = {
      texts: [{ text: "Optional. Click the cell and use the calendar picker, or type a date like 30-04-2026." }],
    } as any

    // ── Pre-fill unitSystem hint in header ──────────────────────────────────────
    sheet.getCell(1, colUnitSystem + 1).note = {
      texts: [{ text: `Company default: ${defaultUnitSystem}. Leave blank to use company default.` }],
    } as any

    const buffer = await workbook.xlsx.writeBuffer()

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="projects_template.xlsx"`,
        "Content-Length": String(buffer.byteLength),
      },
    })
  } catch (error) {
    console.error("Projects template error:", error)
    return NextResponse.json(
      { success: false, error: "Failed to generate template" },
      { status: 500 }
    )
  }
}
