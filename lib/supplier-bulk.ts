/**
 * Shared constants and validation for supplier Excel bulk upload.
 * Must match the supplier creation API and Prisma Schema.
 */

export const BULK_COLUMNS = [
  "name",
  "contactPerson",
  "email",
  "phone",
  "address",
  "city",
  "state",
  "zipCode",
  "category",
  "paymentTerms",
  "status",
  "notes",
] as const

export const VALID_CATEGORIES = [
  "AC Systems",
  "Ductwork",
  "Controls",
  "Equipment",
  "Materials",
  "Tools",
  "Hardware"
] as const

export const VALID_PAYMENT_TERMS = [
  "Net 15",
  "Net 30",
  "Net 45",
  "Net 60",
  "COD"
] as const

export const VALID_STATUSES = [
  "active",
  "inactive",
  "pending"
] as const

export interface BulkRowError {
  row: number
  field?: string
  message: string
}

export interface ParsedSupplierBulkRow {
  name: string
  contactPerson: string
  email: string
  phone: string
  address?: string
  city?: string
  state?: string
  zipCode?: string
  category: string
  paymentTerms?: string
  status: string
  notes?: string
}

function toStr(v: unknown): string {
  if (v == null) return ""
  if (typeof v === "string") return v.trim()
  return String(v).trim()
}

/**
 * Parse a raw row object (keyed by column name) into typed ParsedSupplierBulkRow and validate.
 * Returns { data, errors }. If errors.length > 0, data may be partial.
 */
export function parseAndValidateBulkRow(
  raw: Record<string, unknown>,
  rowIndex: number
): { data: ParsedSupplierBulkRow; errors: BulkRowError[] } {
  const errors: BulkRowError[] = []

  const name = toStr(raw.name)
  const email = toStr(raw.email)
  const contactPerson = toStr(raw.contactPerson)
  const phone = toStr(raw.phone)
  const categoryRaw = toStr(raw.category)

  if (!name)
    errors.push({ row: rowIndex, field: "name", message: "Supplier name is required" })
  if (name.length > 255)
    errors.push({ row: rowIndex, field: "name", message: "Supplier name must be less than 255 characters" })

  if (!contactPerson)
    errors.push({ row: rowIndex, field: "contactPerson", message: "Contact person is required" })

  if (!email)
    errors.push({ row: rowIndex, field: "email", message: "Email is required" })
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    errors.push({ row: rowIndex, field: "email", message: "Invalid email address" })

  if (!phone)
    errors.push({ row: rowIndex, field: "phone", message: "Phone number is required" })

  if (!categoryRaw)
    errors.push({ row: rowIndex, field: "category", message: `Category is required. Use one of: ${VALID_CATEGORIES.join(", ")}` })
  else if (!VALID_CATEGORIES.includes(categoryRaw as any))
    errors.push({ row: rowIndex, field: "category", message: `Invalid category. Use one of: ${VALID_CATEGORIES.join(", ")}` })

  const paymentTermsRaw = toStr(raw.paymentTerms)
  if (paymentTermsRaw && !VALID_PAYMENT_TERMS.includes(paymentTermsRaw as any))
    errors.push({ row: rowIndex, field: "paymentTerms", message: `Invalid payment terms. Use one of: ${VALID_PAYMENT_TERMS.join(", ")}` })

  const statusRaw = toStr(raw.status) || "active"
  if (!VALID_STATUSES.includes(statusRaw as any))
    errors.push({ row: rowIndex, field: "status", message: `Invalid status. Use one of: ${VALID_STATUSES.join(", ")}` })

  const data: ParsedSupplierBulkRow = {
    name: name || "",
    contactPerson: contactPerson || "",
    email: email || "",
    phone: phone || "",
    address: toStr(raw.address) || undefined,
    city: toStr(raw.city) || undefined,
    state: toStr(raw.state) || undefined,
    zipCode: toStr(raw.zipCode) || undefined,
    category: VALID_CATEGORIES.includes(categoryRaw as any) ? categoryRaw : VALID_CATEGORIES[0],
    paymentTerms: VALID_PAYMENT_TERMS.includes(paymentTermsRaw as any) ? paymentTermsRaw : undefined,
    status: VALID_STATUSES.includes(statusRaw as any) ? statusRaw : "active",
    notes: toStr(raw.notes) || undefined,
  }

  return { data, errors }
}
