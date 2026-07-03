import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import ExcelJS from "exceljs"
import {
  BULK_COLUMNS,
  parseAndValidateBulkRow,
  type BulkRowError,
  type ParsedSupplierBulkRow,
} from "@/lib/supplier-bulk"

const MAX_ROWS = 150
const MAX_FILE_SIZE_KB = 500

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
    const rows: ParsedSupplierBulkRow[] = []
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

      // Skip hint row
      const firstVal = String(raw.name || "").trim()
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
    
    // Validate uniqueness of emails
    const emailsInFile = rows.filter(r => r.email).map(r => r.email as string)
    if (emailsInFile.length > 0) {
      const existingSuppliers = await prisma.supplier.findMany({
        where: {
          companyId,
          email: { in: emailsInFile }
        },
        select: { email: true }
      })

      if (existingSuppliers.length > 0) {
        const existingEmailsList = existingSuppliers.map(s => s.email)
        return NextResponse.json(
          { 
            success: false, 
            error: `Some emails already exist for this company. Please ensure emails are unique. Duplicate emails: ${existingEmailsList.slice(0, 5).join(', ')}${existingEmailsList.length > 5 ? '...' : ''}` 
          },
          { status: 400 }
        )
      }
    }

    let created = 0
    const BATCH = 15

    for (let i = 0; i < rows.length; i += BATCH) {
      const batch = rows.slice(i, i + BATCH)
      await Promise.all(
        batch.map(async (row) => {
          await prisma.supplier.create({
            data: {
              company: { connect: { id: companyId } },
              name: row.name,
              contactPerson: row.contactPerson ?? null,
              email: row.email ?? null,
              phone: row.phone ?? null,
              address: row.address ?? null,
              city: row.city ?? null,
              state: row.state ?? null,
              zipCode: row.zipCode ?? null,
              category: row.category,
              paymentTerms: row.paymentTerms ?? null,
              status: row.status,
              notes: row.notes ?? null,
            },
          })
          created++
        })
      )
    }

    return NextResponse.json({
      success: true,
      data: { created },
      message: `Bulk upload complete: ${created} supplier${created === 1 ? "" : "s"} created.`,
    })
  } catch (error: any) {
    console.error("Suppliers bulk upload error:", error)
    return NextResponse.json(
      { success: false, error: error?.message || "Bulk upload failed" },
      { status: 500 }
    )
  }
}
