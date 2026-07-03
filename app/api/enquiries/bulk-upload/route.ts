import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import ExcelJS from "exceljs"
import {
  BULK_COLUMNS,
  parseAndValidateBulkRow,
  type BulkRowError,
  type ParsedBulkRow,
} from "@/lib/enquiry-bulk"

const MAX_ROWS = 150
const MAX_FILE_SIZE_KB = 500

function generateEnquiryNumber(): string {
  const prefix = "ENQ"
  const timestamp = Date.now().toString().slice(-6)
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, "0")
  return `${prefix}${timestamp}${random}`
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
        { success: false, error: `File must be under ${MAX_FILE_SIZE_KB} KB. Use fewer rows or split the file.` },
        { status: 400 }
      )
    }

    const arrayBuffer = await file.arrayBuffer()
    const workbook = new ExcelJS.Workbook()
    const buffer = Buffer.from(new Uint8Array(arrayBuffer))
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await workbook.xlsx.load(buffer as any)
    const sheet = workbook.worksheets[0]
    if (!sheet) {
      return NextResponse.json(
        { success: false, error: "Excel file has no sheets" },
        { status: 400 }
      )
    }

    // Row 1 = headers, row 2 = hints, row 3+ = data
    const rows: ParsedBulkRow[] = []
    const allErrors: BulkRowError[] = []

    const dataStartRow = 3
    const maxRow = dataStartRow + MAX_ROWS
    let emptyRowCount = 0
    const STOP_AFTER_EMPTY = 3

    for (let r = dataStartRow; r < maxRow; r++) {
      if (rows.length >= MAX_ROWS) break
      const row = sheet.getRow(r)
      const raw: Record<string, unknown> = {}
      BULK_COLUMNS.forEach((key, i) => {
        const cell = row.getCell(i + 1)
        let val: unknown = cell?.value
        if (val instanceof Date) val = val.toISOString().split("T")[0]
        // Excel auto-converts emails/URLs to hyperlink objects { text, hyperlink }
        if (val && typeof val === "object" && "text" in (val as object)) val = (val as any).text
        raw[key] = val
      })

      const hasAny = BULK_COLUMNS.some((k) => raw[k] != null && String(raw[k]).trim() !== "")
      if (!hasAny) {
        emptyRowCount++
        if (emptyRowCount >= STOP_AFTER_EMPTY) break
        continue
      }
      emptyRowCount = 0

      // Skip hint row if it leaked through
      const firstVal = String(raw.clientName || "").trim()
      if (firstVal === "Required" || firstVal === "Optional") continue

      const { data, errors } = parseAndValidateBulkRow(raw, r)
      if (errors.length > 0) {
        allErrors.push(...errors)
        continue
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

    const companyId = user.companyId as string
    let created = 0
    const BATCH = 15

    for (let i = 0; i < rows.length; i += BATCH) {
      const batch = rows.slice(i, i + BATCH)
      await Promise.all(
        batch.map(async (row) => {
          await prisma.enquiry.create({
            data: {
              enquiryNumber: generateEnquiryNumber(),
              companyId,
              createdById: user.id,
              clientName: row.clientName,
              clientEmail: row.clientEmail ?? null,
              clientPhone: row.clientPhone,
              clientCompany: row.clientCompany ?? null,
              clientAddress: row.clientAddress ?? null,
              projectType: row.projectType,
              projectDescription: row.projectDescription ?? null,
              budget: row.budget ?? null,
              estimatedDuration: row.estimatedDuration ?? null,
              priority: row.priority,
              status: row.status,
              source: row.source,
              notes: row.notes ?? null,
              followUpDate: row.followUpDate ? new Date(row.followUpDate) : null,
            },
          })
          created++
        })
      )
    }

    return NextResponse.json({
      success: true,
      data: { created },
      message: `Bulk upload complete: ${created} enquirie${created === 1 ? "" : "s"} created.`,
    })
  } catch (error: any) {
    console.error("Enquiries bulk upload error:", error)
    return NextResponse.json(
      { success: false, error: error?.message || "Bulk upload failed" },
      { status: 500 }
    )
  }
}
