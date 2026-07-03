/**
 * Shared constants and validation for project Excel bulk upload.
 * Column order matches the /projects/new form exactly.
 */

// Column order matches /projects/new form
export const BULK_COLUMNS = [
  "name",
  "projectType",
  "priority",
  "unitSystem",
  "description",
  "budget",
  "estimatedDuration",
  "locationAddress",
  "locationCity",
  "locationState",
  "locationZip",
  "landmark",
  "clientName",
  "clientEmail",
  "clientPhone",
  "clientCompany",
  "clientAddress",
  "startDate",
  "endDate",
  "projectManager",
  "requiresPermit",
  "hasExistingSystem",
  "notes",
] as const

// Matches the <option> values in /projects/new form
export const VALID_PROJECT_TYPES = [
  "installation",
  "replacement",
  "repair",
  "upgrade",
  "inspection",
] as const

// Display labels matching the form <option> text
export const PROJECT_TYPE_LABELS: Record<string, string> = {
  installation: "New Installation",
  replacement: "System Replacement",
  repair: "Repair & Maintenance",
  upgrade: "System Upgrade",
  inspection: "Inspection & Assessment",
}

export const VALID_PRIORITIES = ["low", "medium", "high"] as const
export const VALID_UNIT_SYSTEMS = ["Imperial", "SI"] as const

export interface BulkRowError {
  row: number
  field?: string
  message: string
}

export interface ParsedBulkRow {
  name: string
  projectType?: string
  priority: string
  unitSystem: string
  description?: string
  budget?: number
  estimatedDuration?: number
  locationAddress: string
  locationCity: string
  locationState?: string
  locationZip?: string
  landmark?: string
  clientName: string
  clientEmail?: string
  clientPhone?: string
  clientCompany?: string
  clientAddress?: string
  startDate: string
  endDate?: string
  /** "First Last - role" format from dropdown, resolved to ID on upload */
  projectManager?: string
  requiresPermit: boolean
  hasExistingSystem: boolean
  notes?: string
}

function toStr(v: unknown): string {
  if (v == null) return ""
  if (typeof v === "string") return v.trim()
  if (typeof v === "object" && "text" in (v as object)) return String((v as any).text).trim()
  return String(v).trim()
}

function toNum(v: unknown): number | undefined {
  if (v == null || v === "") return undefined
  if (typeof v === "number" && !Number.isNaN(v)) return v >= 0 ? v : undefined
  const n = Number(String(v).replace(/[^0-9.-]/g, ""))
  return Number.isNaN(n) || n < 0 ? undefined : n
}

function toBool(v: unknown): boolean {
  const s = toStr(v).toLowerCase()
  return s === "yes" || s === "true" || s === "1"
}

function parseDate(v: unknown, field: string, rowIndex: number): { date?: string; error?: BulkRowError } {
  const s = toStr(v)
  if (!s) return {}
  // Excel serial number (stored as number internally)
  if (typeof v === "number") {
    const d = new Date(Math.round((v - 25569) * 86400 * 1000))
    if (!isNaN(d.getTime())) return { date: d.toISOString().split("T")[0] }
  }
  // dd-mm-yyyy or dd/mm/yyyy (from Excel date picker with numFmt "dd-mm-yyyy")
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

export function parseAndValidateBulkRow(
  raw: Record<string, unknown>,
  rowIndex: number
): { data: ParsedBulkRow; errors: BulkRowError[] } {
  const errors: BulkRowError[] = []

  const name = toStr(raw.name)
  const clientName = toStr(raw.clientName)
  const clientEmail = toStr(raw.clientEmail)
  const locationAddress = toStr(raw.locationAddress)
  const locationCity = toStr(raw.locationCity)

  if (!name)
    errors.push({ row: rowIndex, field: "name", message: "Project name is required" })
  if (name.length > 255)
    errors.push({ row: rowIndex, field: "name", message: "Project name must be less than 255 characters" })

  if (!clientName)
    errors.push({ row: rowIndex, field: "clientName", message: "Client name is required" })

  // clientEmail is optional if the clientName matches an existing client (resolved on upload)
  if (clientEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail))
    errors.push({ row: rowIndex, field: "clientEmail", message: "Invalid email address" })

  const clientPhone = toStr(raw.clientPhone)
  if (clientPhone) {
    const digits = clientPhone.replace(/\D/g, "")
    if (digits.length < 7 || digits.length > 15)
      errors.push({ row: rowIndex, field: "clientPhone", message: "Phone number must be 7-15 digits" })
  }

  if (!locationAddress)
    errors.push({ row: rowIndex, field: "locationAddress", message: "Street address is required" })
  if (!locationCity)
    errors.push({ row: rowIndex, field: "locationCity", message: "City is required" })

  const locationZip = toStr(raw.locationZip)
  if (locationZip && !/^\d{5}(-\d{4})?$|^\d{6}$/.test(locationZip))
    errors.push({ row: rowIndex, field: "locationZip", message: "Invalid ZIP code (12345, 12345-6789, or 123456)" })

  const projectTypeRaw = toStr(raw.projectType)
  // Accept both internal values ("repair") and display labels ("Repair & Maintenance")
  const projectTypeResolved = projectTypeRaw
    ? (VALID_PROJECT_TYPES.includes(projectTypeRaw as any)
        ? projectTypeRaw
        : (Object.entries(PROJECT_TYPE_LABELS).find(
            ([, label]) => label.toLowerCase() === projectTypeRaw.toLowerCase()
          )?.[0] ?? null))
    : null
  if (projectTypeRaw && !projectTypeResolved)
    errors.push({ row: rowIndex, field: "projectType", message: `Invalid project type. Use one of: ${Object.values(PROJECT_TYPE_LABELS).join(", ")}` })

  const priorityRaw = toStr(raw.priority) || "medium"
  if (!VALID_PRIORITIES.includes(priorityRaw as any))
    errors.push({ row: rowIndex, field: "priority", message: `Invalid priority. Use one of: ${VALID_PRIORITIES.join(", ")}` })

  const unitSystemRaw = toStr(raw.unitSystem)
  if (unitSystemRaw && !VALID_UNIT_SYSTEMS.includes(unitSystemRaw as any))
    errors.push({ row: rowIndex, field: "unitSystem", message: `Invalid unit system. Use Imperial or SI` })

  if (!toStr(raw.startDate))
    errors.push({ row: rowIndex, field: "startDate", message: "Start date is required (YYYY-MM-DD)" })

  const { date: startDate, error: startDateErr } = parseDate(raw.startDate, "startDate", rowIndex)
  if (startDateErr) errors.push(startDateErr)

  const { date: endDate, error: endDateErr } = parseDate(raw.endDate, "endDate", rowIndex)
  if (endDateErr) errors.push(endDateErr)

  if (startDate && endDate && endDate < startDate)
    errors.push({ row: rowIndex, field: "endDate", message: "End date cannot be earlier than start date" })

  const budget = toNum(raw.budget)
  const estimatedDurationRaw = toNum(raw.estimatedDuration)
  const estimatedDuration =
    estimatedDurationRaw !== undefined ? Math.max(1, Math.floor(estimatedDurationRaw)) : undefined

  const data: ParsedBulkRow = {
    name: name || "",
    projectType: projectTypeResolved ?? undefined,
    priority: VALID_PRIORITIES.includes(priorityRaw as any) ? priorityRaw : "medium",
    unitSystem: VALID_UNIT_SYSTEMS.includes(unitSystemRaw as any) ? unitSystemRaw : "",
    description: toStr(raw.description) || undefined,
    budget,
    estimatedDuration,
    locationAddress: locationAddress || "",
    locationCity: locationCity || "",
    locationState: toStr(raw.locationState) || undefined,
    locationZip: locationZip || undefined,
    landmark: toStr(raw.landmark) || undefined,
    clientName: clientName || "",
    clientEmail: clientEmail || undefined,
    clientPhone: clientPhone || undefined,
    clientCompany: toStr(raw.clientCompany) || undefined,
    clientAddress: toStr(raw.clientAddress) || undefined,
    startDate: startDate || "",
    endDate: endDate || undefined,
    projectManager: toStr(raw.projectManager) || undefined,
    requiresPermit: toBool(raw.requiresPermit),
    hasExistingSystem: toBool(raw.hasExistingSystem),
    notes: toStr(raw.notes) || undefined,
  }

  return { data, errors }
}
