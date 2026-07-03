import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import ExcelJS from "exceljs"

const MAX_ROWS = 100
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// Phone must start with + followed by digits, length > 3
const PHONE_REGEX = /^\+\d+/

interface RowError {
  row: number
  message: string
}

interface ParsedClient {
  row: number
  name: string
  email?: string
  phone: string
  companyName: string
  address: string
  isActive: boolean
  notes?: string
}

export async function POST(request: NextRequest) {
  try {
    const authUser = await getAuthenticatedUser(request)
    if (!authUser?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const user = await prisma.user.findUnique({
      where: { id: authUser.id },
      select: { companyId: true, id: true },
    })
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Company not found" }, { status: 404 })
    }

    const formData = await request.formData()
    const file = formData.get("file") as File | null
    if (!file) {
      return NextResponse.json({ success: false, error: "No file uploaded" }, { status: 400 })
    }

    const fileName = file.name.toLowerCase()
    if (!fileName.endsWith(".xlsx") && !fileName.endsWith(".xls")) {
      return NextResponse.json(
        { success: false, error: "Invalid file type. Please upload an .xlsx or .xls file" },
        { status: 400 }
      )
    }

    const buffer = Buffer.from(await file.arrayBuffer())
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(buffer)

    // Find the "Clients" sheet (first non-hidden sheet as fallback)
    const sheet =
      workbook.getWorksheet("Clients") ??
      workbook.worksheets.find((ws) => ws.state !== "hidden") ??
      workbook.worksheets[0]

    if (!sheet) {
      return NextResponse.json({ success: false, error: "No valid worksheet found in the file" }, { status: 400 })
    }

    // Row 1 = headers, Row 2 = hints, data starts at row 3
    const DATA_START = 3
    const errors: RowError[] = []
    const parsed: ParsedClient[] = []

    let dataRowCount = 0

    // Helper to get string value from ExcelJS cell (handles hyperlinks/formulas)
    const getCellString = (val: any): string => {
      if (val === null || val === undefined) return ""
      if (typeof val === "object") {
        return (val.text || val.result || JSON.stringify(val)).toString().trim()
      }
      return val.toString().trim()
    }

    sheet.eachRow((row, rowNumber) => {
      if (rowNumber < DATA_START) return

      const cells = row.values as any[] // index 1-based
      const rawName        = getCellString(cells[1])
      const rawEmail       = getCellString(cells[2])
      const rawPhone       = getCellString(cells[3])
      const rawCompanyName = getCellString(cells[4])
      const rawAddress     = getCellString(cells[5])
      const rawStatus      = getCellString(cells[6]).toLowerCase()
      const rawNotes       = getCellString(cells[7])

      // Skip fully empty rows
      if (!rawName && !rawEmail && !rawPhone && !rawCompanyName && !rawAddress) return

      dataRowCount++

      if (dataRowCount > MAX_ROWS) {
        if (dataRowCount === MAX_ROWS + 1) {
          errors.push({ row: rowNumber, message: `Maximum ${MAX_ROWS} rows allowed per upload. Remaining rows skipped.` })
        }
        return
      }

      const rowErrors: string[] = []

      // Validate name
      if (!rawName) {
        rowErrors.push("Name is required")
      } else if (rawName.length < 2) {
        rowErrors.push("Name must be at least 2 characters")
      }

      // Validate email — optional, but must be valid if provided
      if (rawEmail && !EMAIL_REGEX.test(rawEmail)) {
        rowErrors.push("Invalid email address")
      }

      // Validate phone — more flexible regex to allow 10-15 digits with or without +
      const CLEAN_PHONE_REGEX = /^\+?\d{7,15}$/
      if (!rawPhone) {
        rowErrors.push("Phone is required")
      } else if (!CLEAN_PHONE_REGEX.test(rawPhone)) {
        rowErrors.push('Phone must be 7-15 digits and can include country code e.g. "+919876543210"')
      }

      // Validate companyName
      if (!rawCompanyName) {
        rowErrors.push("Company name is required")
      }

      // Validate address
      if (!rawAddress) {
        rowErrors.push("Address is required")
      }

      // Validate status
      if (!rawStatus) {
        rowErrors.push("Status is required")
      } else if (rawStatus !== "active" && rawStatus !== "inactive") {
        rowErrors.push(`Invalid status "${rawStatus}". Must be "active" or "inactive"`)
      }

      if (rowErrors.length > 0) {
        errors.push({ row: rowNumber, message: rowErrors.join("; ") })
        return
      }

      parsed.push({
        row: rowNumber,
        name: rawName,
        email: rawEmail ? rawEmail.toLowerCase() : undefined,
        phone: rawPhone,
        companyName: rawCompanyName,
        address: rawAddress,
        isActive: rawStatus === "active",
        notes: rawNotes || undefined,
      })
    })

    // Stop early if validation errors — don't create partial data
    if (errors.length > 0) {
      return NextResponse.json(
        {
          success: false,
          error: `Validation failed. Fix the errors and re-upload.`,
          errors,
        },
        { status: 400 }
      )
    }

    if (parsed.length === 0) {
      return NextResponse.json(
        { success: false, error: "No data rows found. Make sure data starts from row 3." },
        { status: 400 }
      )
    }

    // Check for duplicate emails within the uploaded file (only among rows that have an email)
    const emailsInFile = parsed.map((c) => c.email).filter(Boolean) as string[]
    const duplicatesInFile = emailsInFile.filter((e, i) => emailsInFile.indexOf(e) !== i)
    if (duplicatesInFile.length > 0) {
      return NextResponse.json(
        {
          success: false,
          error: `Duplicate emails found in the file: ${[...new Set(duplicatesInFile)].join(", ")}`,
        },
        { status: 400 }
      )
    }

    // Check which emails already exist in the DB for this company (skip if no emails)
    const existingEmails = new Set<string>()
    if (emailsInFile.length > 0) {
      const existingClients = await prisma.client.findMany({
        where: {
          email: { in: emailsInFile },
          companyId: user.companyId,
          deletedAt: null,
        },
        select: { email: true },
      })
      existingClients.forEach((c) => { if (c.email) existingEmails.add(c.email) })
    }

    const skipped: string[] = []
    const toCreate = parsed.filter((c) => {
      if (c.email && existingEmails.has(c.email)) {
        skipped.push(c.email)
        return false
      }
      return true
    })

    if (toCreate.length === 0) {
      return NextResponse.json({
        success: true,
        data: { created: 0, skipped: skipped.length },
        message: `All ${skipped.length} client(s) already exist and were skipped.`,
      })
    }

    // Create clients in batches of 10
    const BATCH_SIZE = 10
    let created = 0

    for (let i = 0; i < toCreate.length; i += BATCH_SIZE) {
      const batch = toCreate.slice(i, i + BATCH_SIZE)

      await Promise.all(
        batch.map(async (c) => {
          await (prisma.client as any).create({
            data: {
              name: c.name,
              email: c.email || null,
              phone: c.phone,
              companyName: c.companyName,
              address: c.address,
              isActive: c.isActive,
              notes: c.notes || null,
              companyId: user.companyId,
              createdByUserId: user.id,
            },
          })
          created++
        })
      )
    }

    const parts: string[] = [`${created} client(s) created`]
    if (skipped.length > 0) parts.push(`${skipped.length} skipped (email already exists)`)

    return NextResponse.json({
      success: true,
      data: { created, skipped: skipped.length },
      message: parts.join(", ") + ".",
    })
  } catch (error) {
    console.error("Clients bulk upload error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
