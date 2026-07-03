import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import ExcelJS from "exceljs"
import {
  getBulkColumns,
  parseItemRow,
  validateInvoiceHeaderTyped,
  type BulkRowError,
  type ParsedInvoice,
  type InvoiceType,
} from "@/lib/invoice-bulk"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { ActivityLogService } from "@/lib/services/activity-log.service"

const MAX_ITEM_ROWS = 300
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
    await workbook.xlsx.load(buffer as any)
    const sheet = workbook.worksheets[0]
    if (!sheet) {
      return NextResponse.json({ success: false, error: "Excel file has no sheets" }, { status: 400 })
    }

    // Read invoice type from hidden _meta sheet embedded in the template
    const metaSheet = workbook.getWorksheet("_meta")
    const rawType = (metaSheet ? String(metaSheet.getCell("A1").value || "") : "PROJECT").toUpperCase()
    const invoiceType: InvoiceType = ["PROJECT", "INDIVIDUAL", "SERVICE"].includes(rawType)
      ? (rawType as InvoiceType)
      : "PROJECT"

    const COLUMNS = getBulkColumns(invoiceType)

    // Row 1 = headers, row 2 = hints, row 3+ = data
    const allErrors: BulkRowError[] = []
    const invoiceMap = new Map<string, ParsedInvoice>()
    const invoiceOrder: string[] = []

    const dataStartRow = 3
    const maxRow = dataStartRow + MAX_ITEM_ROWS
    let emptyRowCount = 0
    const STOP_AFTER_EMPTY = 3

    for (let r = dataStartRow; r < maxRow; r++) {
      const row = sheet.getRow(r)
      const raw: Record<string, unknown> = {}
      COLUMNS.forEach((key, i) => {
        const cell = row.getCell(i + 1)
        let val: unknown = cell?.value
        if (val instanceof Date) val = val.toISOString().split("T")[0]
        else if (val && typeof val === "object" && "result" in (val as object)) {
          const r2 = (val as any).result
          val = r2 instanceof Date ? r2.toISOString().split("T")[0] : r2
        }
        if (val && typeof val === "object" && "text" in (val as object)) val = (val as any).text
        raw[key] = val
      })

      const hasAny = COLUMNS.some((k) => raw[k] != null && String(raw[k]).trim() !== "")
      if (!hasAny) {
        emptyRowCount++
        if (emptyRowCount >= STOP_AFTER_EMPTY) break
        continue
      }
      emptyRowCount = 0

      // Skip hint row
      const firstVal = String(raw.invoiceNumber || "").trim()
      if (firstVal === "Required" || firstVal === "Optional") continue

      const invoiceNumber = String(raw.invoiceNumber || "").trim()
      if (!invoiceNumber) {
        allErrors.push({ row: r, field: "invoiceNumber", message: "Invoice number is required on every row" })
        continue
      }

      const { item, errors: itemErrors } = parseItemRow(raw, r)
      if (itemErrors.length > 0) {
        allErrors.push(...itemErrors)
        continue
      }

      if (!invoiceMap.has(invoiceNumber)) {
        const { header, errors: headerErrors } = validateInvoiceHeaderTyped(raw, r, invoiceType)
        if (headerErrors.length > 0) {
          allErrors.push(...headerErrors)
          invoiceMap.set(invoiceNumber, null as any)
          continue
        }
        invoiceMap.set(invoiceNumber, { ...header!, items: [item!], firstRow: r })
        invoiceOrder.push(invoiceNumber)
      } else {
        const invoice = invoiceMap.get(invoiceNumber)
        if (!invoice) continue
        invoice.items.push(item!)
      }
    }

    if (allErrors.length > 0) {
      return NextResponse.json(
        { success: false, error: "Validation failed. Fix the errors and re-upload.", errors: allErrors },
        { status: 400 }
      )
    }

    const validInvoices = invoiceOrder
      .map((n) => invoiceMap.get(n))
      .filter((inv): inv is ParsedInvoice => !!inv && inv.items.length > 0)

    if (validInvoices.length === 0) {
      return NextResponse.json(
        { success: false, error: "No valid invoices found. Ensure row 1 is headers, row 2 is hints, and data starts from row 3." },
        { status: 400 }
      )
    }

    const companyId = user.companyId as string
    const invoiceNumbers = validInvoices.map((inv) => inv.invoiceNumber)

    // Fetch all needed DB data in parallel
    const [existingInvoices, company, projects, amcs] = await Promise.all([
      prisma.invoice.findMany({
        where: { companyId, invoiceNumber: { in: invoiceNumbers } },
        select: { invoiceNumber: true },
      }),
      prisma.company.findUnique({
        where: { id: companyId },
        select: { taxRateDefault: true },
      }),
      invoiceType === "PROJECT"
        ? prisma.project.findMany({
            where: { companyId },
            select: { id: true, name: true, clientName: true, clientEmail: true, locationAddress: true, locationCity: true, locationState: true },
          })
        : Promise.resolve([]),
      invoiceType === "SERVICE"
        ? prisma.amc.findMany({
            where: { companyId },
            select: { id: true, contractNo: true, contactPerson: true, contactEmail: true },
          })
        : Promise.resolve([]),
    ])

    if (existingInvoices.length > 0) {
      const dupes = existingInvoices.map((i: any) => i.invoiceNumber).join(", ")
      return NextResponse.json(
        { success: false, error: `These invoice numbers already exist: ${dupes}. Change them and re-upload.` },
        { status: 400 }
      )
    }

    const companyTaxRate = company?.taxRateDefault ? Number(company.taxRateDefault) : 0

    const projectByName = new Map<string, typeof projects[number]>()
    projects.forEach((p) => projectByName.set(p.name.toLowerCase().trim(), p))

    const amcByContractNo = new Map<string, typeof amcs[number]>()
    amcs.forEach((a) => amcByContractNo.set(a.contractNo.toLowerCase().trim(), a))

    let created = 0

    for (const inv of validInvoices) {
      let resolvedProjectId: string | null = null
      let resolvedAmcId: string | null = null
      let resolvedClientName = inv.clientName
      let resolvedClientEmail = inv.clientEmail
      let resolvedClientAddress = inv.clientAddress

      // ── PROJECT: resolve project, auto-fill client ─────────────────────────
      if (invoiceType === "PROJECT" && inv.projectName) {
        const matchedProject = projectByName.get(inv.projectName.toLowerCase().trim())
        if (!matchedProject) {
          return NextResponse.json(
            { success: false, error: `Invoice ${inv.invoiceNumber}: project "${inv.projectName}" not found.` },
            { status: 400 }
          )
        }
        resolvedProjectId = matchedProject.id
        if (!resolvedClientName && matchedProject.clientName) resolvedClientName = matchedProject.clientName
        if (!resolvedClientEmail && matchedProject.clientEmail) resolvedClientEmail = matchedProject.clientEmail
        if (!resolvedClientAddress) {
          resolvedClientAddress = [matchedProject.locationAddress, matchedProject.locationCity, matchedProject.locationState]
            .filter(Boolean).join(", ")
        }
      }

      // ── SERVICE: resolve AMC, auto-fill client ─────────────────────────────
      if (invoiceType === "SERVICE") {
        if (!inv.amcContractNo) {
          return NextResponse.json(
            { success: false, error: `Invoice ${inv.invoiceNumber}: amcContractNo is required for Service invoices.` },
            { status: 400 }
          )
        }
        const matchedAmc = amcByContractNo.get(inv.amcContractNo.toLowerCase().trim())
        if (!matchedAmc) {
          return NextResponse.json(
            { success: false, error: `Invoice ${inv.invoiceNumber}: AMC contract "${inv.amcContractNo}" not found.` },
            { status: 400 }
          )
        }
        resolvedAmcId = matchedAmc.id
        if (!resolvedClientName && matchedAmc.contactPerson) resolvedClientName = matchedAmc.contactPerson
        if (!resolvedClientEmail && matchedAmc.contactEmail) resolvedClientEmail = matchedAmc.contactEmail
      }

      // ── Require client name for PROJECT and INDIVIDUAL (not auto-filled) ───
      if (!resolvedClientName) {
        return NextResponse.json(
          { success: false, error: `Invoice ${inv.invoiceNumber}: clientName is required.` },
          { status: 400 }
        )
      }

      const subtotal = inv.items.reduce((sum, item) => sum + item.totalPrice, 0)
      const currency = inv.currency?.toUpperCase() || "INR"
      let tax = 0
      if (inv.taxRate !== undefined) {
        // User explicitly set a taxRate — always apply it regardless of currency
        tax = Math.round(subtotal * (inv.taxRate / 100) * 100) / 100
      } else if (companyTaxRate > 0 && currency === "INR") {
        // Auto-apply company default tax only for INR
        tax = Math.round(subtotal * (companyTaxRate / 100) * 100) / 100
      }
      const total = subtotal + tax

      if (total > 9_999_999_999.99) {
        return NextResponse.json(
          { success: false, error: `Invoice ${inv.invoiceNumber}: total (${total.toLocaleString()}) exceeds maximum of 9,999,999,999.99.` },
          { status: 400 }
        )
      }

      const invoice = await prisma.invoice.create({
        data: {
          invoiceNumber: inv.invoiceNumber,
          invoiceType,
          status: inv.status as any,
          issueDate: new Date(inv.invoiceDate),
          dueDate: new Date(inv.dueDate),
          subtotal,
          tax,
          total,
          milestone: inv.milestone ?? null,
          paymentTerms: inv.paymentTerms ?? null,
          currency: inv.currency || null,
          projectId: resolvedProjectId,
          amcId: resolvedAmcId,
          clientName: resolvedClientName,
          clientEmail: resolvedClientEmail || null,
          clientAddress: resolvedClientAddress || null,
          notes: inv.notes ?? null,
          companyId,
          createdBy: user.id,
          items: {
            create: inv.items.map((item) => ({
              description: item.description,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              total: item.totalPrice,
            })),
          },
        } as any,
      })

      try {
        await NotificationHelper.notifyInvoiceAction(
          { companyId, userId: user.id, userRole: user.role },
          invoice.id,
          invoice.invoiceNumber,
          "created",
          parseFloat(invoice.total.toString()),
          true
        )
      } catch (notificationError) {
        console.error("Error sending invoice creation notifications:", notificationError)
      }

      created++
    }

    try {
      const { ipAddress, userAgent } = ActivityLogService.extractRequestContext(request as unknown as Request)
      await ActivityLogService.logUserActivity({
        userId: user.id,
        action: "invoice_bulk_created",
        description: `Bulk created ${created} ${invoiceType.toLowerCase()} invoice${created === 1 ? "" : "s"}`,
        ipAddress,
        userAgent,
        metadata: { created, invoiceType, companyId },
      })
    } catch (e) {
      console.error("Failed to log invoice bulk creation activity:", e)
    }

    return NextResponse.json({
      success: true,
      data: { created },
      message: `Bulk upload complete: ${created} ${invoiceType.toLowerCase()} invoice${created === 1 ? "" : "s"} created.`,
    })
  } catch (error: any) {
    console.error("Invoices bulk upload error:", error)
    return NextResponse.json(
      { success: false, error: error?.message || "Bulk upload failed" },
      { status: 500 }
    )
  }
}
