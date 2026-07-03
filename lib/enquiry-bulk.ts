/**
 * Shared constants and validation for enquiry Excel bulk upload.
 * Must match the enquiry creation form and API (createEnquirySchema).
 */

export const BULK_COLUMNS = [
  "clientName",
  "clientEmail",
  "clientPhone",
  "clientCompany",
  "clientAddress",
  "projectType",
  "projectDescription",
  "budget",
  "estimatedDuration",
  "priority",
  "status",
  "source",
  "notes",
  "followUpDate",
] as const

export const VALID_PROJECT_TYPES = [
  "installation",
  "replacement",
  "repair",
  "upgrade",
  "inspection",
] as const

export const VALID_PRIORITIES = ["low", "medium", "high", "urgent"] as const

export const VALID_STATUSES = ["new", "in_progress", "quoted", "converted", "cancelled"] as const

export const VALID_SOURCES = [
  "website",
  "referral",
  "cold_call",
  "email",
  "phone",
  "social_media",
  "other",
] as const

export interface BulkRowError {
  row: number
  field?: string
  message: string
}

export interface ParsedBulkRow {
  clientName: string
  clientEmail?: string
  clientPhone: string
  clientCompany?: string
  clientAddress?: string
  projectType: string
  projectDescription?: string
  budget?: number
  estimatedDuration?: number
  priority: string
  status: string
  source: string
  notes?: string
  followUpDate?: string
}

function toStr(v: unknown): string {
  if (v == null) return ""
  if (typeof v === "string") return v.trim()
  return String(v).trim()
}

function toNum(v: unknown): number | undefined {
  if (v == null || v === "") return undefined
  if (typeof v === "number" && !Number.isNaN(v)) return v >= 0 ? v : undefined
  const n = Number(String(v).replace(/[^0-9.-]/g, ""))
  return Number.isNaN(n) || n < 0 ? undefined : n
}

/**
 * Parse a raw row object (keyed by column name) into typed ParsedBulkRow and validate.
 * Returns { data, errors }. If errors.length > 0, data may be partial.
 */
export function parseAndValidateBulkRow(
  raw: Record<string, unknown>,
  rowIndex: number
): { data: ParsedBulkRow; errors: BulkRowError[] } {
  const errors: BulkRowError[] = []

  const clientName = toStr(raw.clientName)
  const clientEmail = toStr(raw.clientEmail)
  const projectType = toStr(raw.projectType)
  const source = toStr(raw.source)

  if (!clientName)
    errors.push({ row: rowIndex, field: "clientName", message: "Client name is required" })
  if (clientName.length > 100)
    errors.push({ row: rowIndex, field: "clientName", message: "Client name must be less than 100 characters" })

  if (clientEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail))
    errors.push({ row: rowIndex, field: "clientEmail", message: "Invalid email address" })

  const clientPhone = toStr(raw.clientPhone)
  if (!clientPhone)
    errors.push({ row: rowIndex, field: "clientPhone", message: "Client phone number is required" })
  else {
    const digits = clientPhone.replace(/\D/g, "")
    if (digits.length < 7 || digits.length > 15)
      errors.push({ row: rowIndex, field: "clientPhone", message: "Phone number must be 7-15 digits" })
  }

  if (!projectType)
    errors.push({ row: rowIndex, field: "projectType", message: `Project type is required. Use one of: ${VALID_PROJECT_TYPES.join(", ")}` })
  else if (!VALID_PROJECT_TYPES.includes(projectType as any))
    errors.push({ row: rowIndex, field: "projectType", message: `Invalid project type. Use one of: ${VALID_PROJECT_TYPES.join(", ")}` })

  if (!source)
    errors.push({ row: rowIndex, field: "source", message: `Source is required. Use one of: ${VALID_SOURCES.join(", ")}` })
  else if (!VALID_SOURCES.includes(source as any))
    errors.push({ row: rowIndex, field: "source", message: `Invalid source. Use one of: ${VALID_SOURCES.join(", ")}` })

  const priorityRaw = toStr(raw.priority) || "medium"
  if (!VALID_PRIORITIES.includes(priorityRaw as any))
    errors.push({ row: rowIndex, field: "priority", message: `Invalid priority. Use one of: ${VALID_PRIORITIES.join(", ")}` })

  const statusRaw = toStr(raw.status) || "new"
  if (!VALID_STATUSES.includes(statusRaw as any))
    errors.push({ row: rowIndex, field: "status", message: `Invalid status. Use one of: ${VALID_STATUSES.join(", ")}` })

  const budget = toNum(raw.budget)
  const estimatedDuration = toNum(raw.estimatedDuration)

  const followUpDateRaw = toStr(raw.followUpDate)
  let followUpDate: string | undefined
  if (followUpDateRaw) {
    const d = new Date(followUpDateRaw)
    if (isNaN(d.getTime()))
      errors.push({ row: rowIndex, field: "followUpDate", message: "Invalid date format. Use YYYY-MM-DD" })
    else
      followUpDate = d.toISOString()
  }

  const data: ParsedBulkRow = {
    clientName: clientName || "",
    clientEmail: clientEmail || undefined,
    clientPhone: clientPhone || "",
    clientCompany: toStr(raw.clientCompany) || undefined,
    clientAddress: toStr(raw.clientAddress) || undefined,
    projectType: projectType || "",
    projectDescription: toStr(raw.projectDescription) || undefined,
    budget,
    estimatedDuration: estimatedDuration !== undefined ? Math.floor(estimatedDuration) : undefined,
    priority: VALID_PRIORITIES.includes(priorityRaw as any) ? priorityRaw : "medium",
    status: VALID_STATUSES.includes(statusRaw as any) ? statusRaw : "new",
    source: source || "",
    notes: toStr(raw.notes) || undefined,
    followUpDate,
  }

  return { data, errors }
}
