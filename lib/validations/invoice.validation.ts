import { z } from "zod"

export const createInvoiceSchema = z.object({
  invoiceType: z.enum(["PROJECT", "INDIVIDUAL", "SERVICE"]).default("PROJECT"),
  projectId: z.preprocess((val) => (val === "" || val === null) ? undefined : val, z.string().optional()),
  amcId: z.preprocess((val) => (val === "" || val === null) ? undefined : val, z.string().optional()),
  machineContractId: z.preprocess((val) => (val === "" || val === null) ? undefined : val, z.string().optional()),
  invoiceNumber: z.string().min(1, "Invoice number is required"),
  invoiceDate: z.string().min(1, "Invoice date is required"),
  dueDate: z.string().min(1, "Due date is required"),
  status: z.enum(["draft", "sent", "paid", "overdue", "cancelled"]).default("draft"),
  milestone: z.string().optional(),
  paymentTerms: z.string().optional(),
  clientName: z.string()
    .min(1, "Client name is required")
    .regex(/^[A-Za-z\s]+$/, "Client name must contain only letters and spaces")
    .min(2, "Client name must be at least 2 characters"),
  clientEmail: z.preprocess(
    (val) => (typeof val === "string" && val.trim() === "" ? undefined : typeof val === "string" ? val.trim() : val),
    z.string().email("Invalid email format").optional()
  ),
  clientPhone: z.string().trim().refine((val) => {
    return val.length > 3 && /^\+\d+/.test(val)
  }, "Phone number is required"),
  clientAddress: z.string().min(1, "Client address is required"),
  notes: z.string().optional(),
  currency: z.string().optional(),
  receivedAmount: z.number().min(0, "Received amount cannot be negative").default(0),
  taxAmount: z.number().min(0, "Tax amount cannot be negative").optional(),
  taxRate: z.number().min(0).max(100, "Tax rate cannot exceed 100%").optional(),
  taxType: z.string().max(50, "Tax type must be less than 50 characters").optional(),
  items: z
    .array(
      z.object({
        description: z.string().min(1, "Description is required"),
        quantity: z.number().positive("Quantity must be positive"),
        unitPrice: z.number().min(0, "Unit price cannot be negative"),
        totalPrice: z.number().min(0, "Total price cannot be negative"),
        receivedAmount: z.number().min(0, "Received amount cannot be negative").default(0),
        inventoryItemId: z.string().optional(),
      }),
    )
    .min(1, "At least one item is required"),
}).refine((data) => {
  // Validate that invoice date is not in the past
  const invoiceDate = new Date(data.invoiceDate)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return invoiceDate >= today
}, {
  message: "Invoice date cannot be in the past",
  path: ["invoiceDate"],
}).refine((data) => {
  // Validate that due date is not in the past
  const dueDate = new Date(data.dueDate)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return dueDate >= today
}, {
  message: "Due date cannot be in the past",
  path: ["dueDate"],
})

export const updateInvoiceSchema = z.object({
  projectId: z.preprocess((val) => (val === "" || val === null) ? undefined : val, z.string().optional()),
  invoiceNumber: z.string().min(1, "Invoice number is required"),
  invoiceDate: z.string().min(1, "Invoice date is required"),
  dueDate: z.string().min(1, "Due date is required"),
  status: z.enum(["draft", "sent", "paid", "overdue", "cancelled"]).optional(),
  milestone: z.string().optional(),
  paymentTerms: z.string().optional(),
  clientName: z.string()
    .min(1, "Client name is required")
    .regex(/^[A-Za-z\s]+$/, "Client name must contain only letters and spaces")
    .min(2, "Client name must be at least 2 characters"),
  clientEmail: z.preprocess(
    (val) => (typeof val === "string" && val.trim() === "" ? undefined : typeof val === "string" ? val.trim() : val),
    z.string().email("Invalid email format").optional()
  ),
  clientPhone: z.string().trim().refine((val) => {
    return val.length > 3 && /^\+\d+/.test(val)
  }, "Phone number is required"),
  clientAddress: z.string().min(1, "Client address is required"),
  notes: z.string().optional(),
  currency: z.string().optional(),
  receivedAmount: z.number().min(0, "Received amount cannot be negative").optional(),
  taxAmount: z.number().min(0, "Tax amount cannot be negative").optional(),
  taxRate: z.number().min(0).max(100, "Tax rate cannot exceed 100%").optional(),
  taxType: z.string().max(50, "Tax type must be less than 50 characters").optional(),
  items: z
    .array(
      z.object({
        id: z.string().optional(),
        description: z.string().min(1, "Description is required"),
        quantity: z.number().positive("Quantity must be positive"),
        unitPrice: z.number().min(0, "Unit price cannot be negative"),
        totalPrice: z.number().min(0, "Total price cannot be negative"),
        receivedAmount: z.number().min(0, "Received amount cannot be negative").default(0),
        inventoryItemId: z.string().optional(),
      }),
    )
    .min(1, "At least one item is required"),
}).refine((data) => {
  // Skip past-date check for statuses that legitimately have past dates
  const skip = ["draft", "paid", "sent", "cancelled", "overdue"]
  if (skip.includes((data.status as string) ?? "")) return true
  const invoiceDate = new Date(data.invoiceDate)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return invoiceDate >= today
}, {
  message: "Invoice date cannot be in the past",
  path: ["invoiceDate"],
}).refine((data) => {
  // Skip past-date check for statuses that legitimately have past dates
  const skip = ["draft", "paid", "sent", "cancelled", "overdue"]
  if (skip.includes((data.status as string) ?? "")) return true
  const dueDate = new Date(data.dueDate)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return dueDate >= today
}, {
  message: "Due date cannot be in the past",
  path: ["dueDate"],
})

export const invoiceQuerySchema = z.object({
  page: z.string().optional().default("1"),
  limit: z.string().optional().default("20"),
  search: z.string().optional(),
  status: z.string().optional(),
  projectId: z.string().optional(),
  amcId: z.string().optional(),
  machineContractId: z.string().optional(),
  invoiceType: z.string().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  sortBy: z.enum(["createdAt", "dueDate", "total", "invoiceNumber"]).optional().default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
})

export const markAsPaidSchema = z.object({
  paymentDate: z.string().min(1, "Payment date is required"),
  paymentMethod: z.string().min(1, "Payment method is required"),
  paymentReference: z.string().optional(),
  notes: z.string().optional(),
})

export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>
export type UpdateInvoiceInput = z.infer<typeof updateInvoiceSchema>
export type InvoiceQueryInput = z.infer<typeof invoiceQuerySchema>
export type MarkAsPaidInput = z.infer<typeof markAsPaidSchema>
