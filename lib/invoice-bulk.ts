/**
 * Shared constants and validation for invoice Excel bulk upload.
 * Must match the invoice creation form and API (createInvoiceSchema).
 *
 * Excel layout: one row per line item. Rows sharing the same invoiceNumber
 * are grouped into a single invoice. Invoice header fields (invoiceNumber,
 * invoiceDate, dueDate, clientName, clientEmail, clientAddress, ...) should
 * be repeated on every row of the same invoice (or left blank after the first row).
 */

export type InvoiceType = "PROJECT" | "INDIVIDUAL" | "SERVICE"

// PROJECT: projectName required, currency optional, client fields conditional (auto-filled from project)
export const BULK_COLUMNS_PROJECT = [
  "invoiceNumber",
  "projectName",
  "invoiceDate",
  "dueDate",
  "status",
  "milestone",
  "paymentTerms",
  "currency",
  "taxRate",
  "notes",
  "clientName",
  "clientEmail",
  "clientAddress",
  "itemDescription",
  "itemQuantity",
  "itemUnitPrice",
] as const

// INDIVIDUAL: no projectName, currency optional, all client fields required
export const BULK_COLUMNS_INDIVIDUAL = [
  "invoiceNumber",
  "invoiceDate",
  "dueDate",
  "status",
  "milestone",
  "paymentTerms",
  "currency",
  "taxRate",
  "notes",
  "clientName",
  "clientEmail",
  "clientAddress",
  "itemDescription",
  "itemQuantity",
  "itemUnitPrice",
] as const

// SERVICE: amcContractNo required, currency optional, client fields optional (auto-filled from AMC)
export const BULK_COLUMNS_SERVICE = [
  "invoiceNumber",
  "amcContractNo",
  "invoiceDate",
  "dueDate",
  "status",
  "milestone",
  "paymentTerms",
  "currency",
  "taxRate",
  "notes",
  "clientName",
  "clientEmail",
  "clientAddress",
  "itemDescription",
  "itemQuantity",
  "itemUnitPrice",
] as const

// Legacy alias — kept so existing imports don't break
export const BULK_COLUMNS = BULK_COLUMNS_PROJECT

export function getBulkColumns(type: InvoiceType) {
  if (type === "INDIVIDUAL") return BULK_COLUMNS_INDIVIDUAL
  if (type === "SERVICE") return BULK_COLUMNS_SERVICE
  return BULK_COLUMNS_PROJECT
}

export const VALID_STATUSES = ["draft", "sent", "paid", "overdue", "cancelled"] as const

export interface BulkRowError {
  row: number
  field?: string
  message: string
}

export interface ParsedLineItem {
  description: string
  quantity: number
  unitPrice: number
  totalPrice: number
}

export interface ParsedInvoice {
  invoiceNumber: string
  projectName?: string
  amcContractNo?: string
  invoiceDate: string
  dueDate: string
  /** Auto-filled from project/AMC if blank */
  clientName: string
  /** Auto-filled from project/AMC if blank */
  clientEmail: string
  clientAddress: string
  status: string
  milestone?: string
  paymentTerms?: string
  taxRate?: number
  currency?: string
  notes?: string
  items: ParsedLineItem[]
  /** First Excel row of this invoice (for error reporting) */
  firstRow: number
}

function toStr(v: unknown): string {
  if (v == null) return ""
  if (typeof v === "string") return v.trim()
  return String(v).trim()
}

function toPositiveNum(v: unknown): number | undefined {
  if (v == null || v === "") return undefined
  if (typeof v === "number" && !Number.isNaN(v) && v > 0) return v
  const n = Number(String(v).replace(/[^0-9.-]/g, ""))
  return Number.isNaN(n) || n <= 0 ? undefined : n
}

function toOptNum(v: unknown): number | undefined {
  if (v == null || v === "") return undefined
  if (typeof v === "number" && !Number.isNaN(v) && v >= 0) return v
  const n = Number(String(v).replace(/[^0-9.-]/g, ""))
  return Number.isNaN(n) || n < 0 ? undefined : n
}

function parseDate(v: unknown, field: string, rowIndex: number): { date?: string; error?: BulkRowError } {
  const s = toStr(v)
  if (!s) return {}
  // Excel serial number (stored as number internally)
  if (typeof v === "number") {
    const d = new Date(Math.round((v - 25569) * 86400 * 1000))
    if (!isNaN(d.getTime())) return { date: d.toISOString().split("T")[0] }
  }
  // dd-mm-yyyy format (from Excel date picker with numFmt "dd-mm-yyyy")
  const ddMmYyyy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/)
  if (ddMmYyyy) {
    const [, dd, mm, yyyy] = ddMmYyyy
    const d = new Date(`${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`)
    if (!isNaN(d.getTime())) return { date: d.toISOString().split("T")[0] }
  }
  // ISO / other standard formats
  const d = new Date(s)
  if (isNaN(d.getTime())) return { error: { row: rowIndex, field, message: `Invalid date in "${field}". Use dd-mm-yyyy or YYYY-MM-DD` } }
  return { date: d.toISOString().split("T")[0] }
}

/**
 * Parse and validate a single Excel row's item fields.
 * Header fields are validated separately at the invoice group level.
 */
export function parseItemRow(
  raw: Record<string, unknown>,
  rowIndex: number
): { item?: ParsedLineItem; errors: BulkRowError[] } {
  const errors: BulkRowError[] = []

  const description = toStr(raw.itemDescription)
  if (!description)
    errors.push({ row: rowIndex, field: "itemDescription", message: "Item description is required" })

  const quantity = toPositiveNum(raw.itemQuantity)
  if (quantity === undefined)
    errors.push({ row: rowIndex, field: "itemQuantity", message: "Item quantity must be a positive number" })

  const unitPrice = toPositiveNum(raw.itemUnitPrice)
  if (unitPrice === undefined)
    errors.push({ row: rowIndex, field: "itemUnitPrice", message: "Item unit price must be a positive number" })

  if (errors.length > 0) return { errors }

  const totalPrice = Math.round((quantity! * unitPrice!) * 100) / 100

  if (unitPrice! > 99_999_999.99)
    errors.push({ row: rowIndex, field: "itemUnitPrice", message: "Unit price cannot exceed 99,999,999.99" })
  if (totalPrice > 99_999_999.99)
    errors.push({ row: rowIndex, field: "itemQuantity", message: `Line total (${totalPrice.toLocaleString()}) exceeds the maximum of 99,999,999.99. Reduce quantity or unit price.` })

  if (errors.length > 0) return { errors }

  return {
    item: { description, quantity: quantity!, unitPrice: unitPrice!, totalPrice },
    errors: [],
  }
}

/**
 * Validate invoice header fields for PROJECT type.
 * Client fields are conditional (auto-filled from project if blank).
 */
export function validateInvoiceHeader(
  raw: Record<string, unknown>,
  rowIndex: number
): { header?: Omit<ParsedInvoice, "items" | "firstRow">; errors: BulkRowError[] } {
  return _validateHeader(raw, rowIndex, "PROJECT")
}

/**
 * Validate invoice header fields with type-awareness.
 */
export function validateInvoiceHeaderTyped(
  raw: Record<string, unknown>,
  rowIndex: number,
  invoiceType: InvoiceType
): { header?: Omit<ParsedInvoice, "items" | "firstRow">; errors: BulkRowError[] } {
  return _validateHeader(raw, rowIndex, invoiceType)
}

function _validateHeader(
  raw: Record<string, unknown>,
  rowIndex: number,
  invoiceType: InvoiceType
): { header?: Omit<ParsedInvoice, "items" | "firstRow">; errors: BulkRowError[] } {
  const errors: BulkRowError[] = []

  const invoiceNumber = toStr(raw.invoiceNumber)
  if (!invoiceNumber)
    errors.push({ row: rowIndex, field: "invoiceNumber", message: "Invoice number is required" })

  const { date: invoiceDate, error: invDateErr } = parseDate(raw.invoiceDate, "invoiceDate", rowIndex)
  if (!toStr(raw.invoiceDate))
    errors.push({ row: rowIndex, field: "invoiceDate", message: "Invoice date is required (YYYY-MM-DD)" })
  else if (invDateErr)
    errors.push(invDateErr)

  const { date: dueDate, error: dueDateErr } = parseDate(raw.dueDate, "dueDate", rowIndex)
  if (!toStr(raw.dueDate))
    errors.push({ row: rowIndex, field: "dueDate", message: "Due date is required (YYYY-MM-DD)" })
  else if (dueDateErr)
    errors.push(dueDateErr)

  const projectName = invoiceType === "PROJECT" ? (toStr(raw.projectName) || undefined) : undefined
  const amcContractNo = invoiceType === "SERVICE" ? (toStr(raw.amcContractNo) || undefined) : undefined

  // For PROJECT: projectName is required
  if (invoiceType === "PROJECT" && !projectName)
    errors.push({ row: rowIndex, field: "projectName", message: "Project name is required for Project invoices" })

  // For SERVICE: amcContractNo is required
  if (invoiceType === "SERVICE" && !amcContractNo)
    errors.push({ row: rowIndex, field: "amcContractNo", message: "AMC Contract No is required for Service invoices" })

  const clientName = toStr(raw.clientName)
  if (clientName && !/^[\S\s]{2,}$/.test(clientName))
    errors.push({ row: rowIndex, field: "clientName", message: "Client name must be at least 2 characters" })

  // For INDIVIDUAL: clientName and clientAddress are required upfront (can't be auto-filled)
  if (invoiceType === "INDIVIDUAL") {
    if (!clientName)
      errors.push({ row: rowIndex, field: "clientName", message: "Client name is required for Individual invoices" })
    if (!toStr(raw.clientAddress))
      errors.push({ row: rowIndex, field: "clientAddress", message: "Client address is required for Individual invoices" })
  }

  const clientEmail = toStr(raw.clientEmail)
  if (clientEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail))
    errors.push({ row: rowIndex, field: "clientEmail", message: "Invalid email format" })

  const clientAddress = toStr(raw.clientAddress)

  const statusRaw = toStr(raw.status) || "draft"
  if (!VALID_STATUSES.includes(statusRaw as any))
    errors.push({ row: rowIndex, field: "status", message: `Invalid status. Use one of: ${VALID_STATUSES.join(", ")}` })

  const taxRate = toOptNum(raw.taxRate)
  if (taxRate !== undefined && taxRate > 100)
    errors.push({ row: rowIndex, field: "taxRate", message: "Tax rate cannot exceed 100%" })

  if (errors.length > 0) return { errors }

  return {
    header: {
      invoiceNumber,
      projectName,
      amcContractNo,
      invoiceDate: invoiceDate!,
      dueDate: dueDate!,
      clientName,
      clientEmail,
      clientAddress,
      status: VALID_STATUSES.includes(statusRaw as any) ? statusRaw : "draft",
      milestone: toStr(raw.milestone) || undefined,
      paymentTerms: toStr(raw.paymentTerms) || undefined,
      currency: toStr(raw.currency) || undefined,
      taxRate,
      notes: toStr(raw.notes) || undefined,
    },
    errors: [],
  }
}
