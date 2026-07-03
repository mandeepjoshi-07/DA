import { z } from "zod"

// Account Group Validation Schema
export const accountGroupSchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be less than 100 characters"),
  code: z
    .string()
    .max(20, "Code must be less than 20 characters")
    .optional()
    .or(z.literal("")),
  type: z.enum(["assets", "liabilities", "income", "expenses", "capital"], {
    errorMap: () => ({ message: "Please select a valid account type" }),
  }),
  parentId: z
    .string()
    .optional()
    .or(z.literal("")),
})

export type AccountGroupFormData = z.infer<typeof accountGroupSchema>

// Account Head Validation Schema
export const accountHeadSchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be less than 100 characters"),
  code: z
    .string()
    .max(20, "Code must be less than 20 characters")
    .optional()
    .or(z.literal("")),
  accountGroupId: z
    .string()
    .min(1, "Account group is required"),
  accountType: z.enum(["debit", "credit"], {
    errorMap: () => ({ message: "Please select account type" }),
  }),
  openingBalance: z
    .string()
    .optional()
    .or(z.literal(""))
    .refine((val) => {
      if (!val || val === "") return true
      const num = parseFloat(val)
      return !isNaN(num) && isFinite(num)
    }, "Opening balance must be a valid number"),
  openingBalanceType: z.enum(["debit", "credit"], {
    errorMap: () => ({ message: "Please select opening balance type" }),
  }),
  notes: z
    .string()
    .max(500, "Notes must be less than 500 characters")
    .optional()
    .or(z.literal("")),
})

export type AccountHeadFormData = z.infer<typeof accountHeadSchema>

// Ledger Validation Schema
export const ledgerSchema = z.object({
  accountHeadId: z
    .string()
    .min(1, "Account head is required"),
})

export type LedgerFormData = z.infer<typeof ledgerSchema>

// Voucher Entry Validation Schema
export const voucherEntrySchema = z.object({
  accountHeadId: z
    .string()
    .min(1, "Account head is required"),
  entryType: z.enum(["debit", "credit"], {
    errorMap: () => ({ message: "Please select entry type" }),
  }),
  amount: z
    .string()
    .min(1, "Amount is required")
    .refine((val) => {
      const num = parseFloat(val)
      return !isNaN(num) && isFinite(num) && num > 0
    }, "Amount must be a valid positive number"),
  narration: z
    .string()
    .max(500, "Narration must be less than 500 characters")
    .optional()
    .or(z.literal("")),
})

// Voucher Validation Schema
export const voucherSchema = z.object({
  voucherType: z.enum(["payment", "receipt", "journal", "contra", "sales", "purchase"], {
    errorMap: () => ({ message: "Please select voucher type" }),
  }),
  date: z
    .string()
    .min(1, "Date is required")
    .refine((val) => {
      const date = new Date(val)
      return !isNaN(date.getTime())
    }, "Date must be valid"),
  referenceNo: z
    .string()
    .max(100, "Reference number must be less than 100 characters")
    .optional()
    .or(z.literal("")),
  narration: z
    .string()
    .max(1000, "Narration must be less than 1000 characters")
    .optional()
    .or(z.literal("")),
  entries: z
    .array(voucherEntrySchema)
    .min(2, "At least 2 entries are required")
    .refine((entries) => {
      const debitTotal = entries
        .filter((e) => e.entryType === "debit")
        .reduce((sum, e) => sum + parseFloat(e.amount), 0)
      const creditTotal = entries
        .filter((e) => e.entryType === "credit")
        .reduce((sum, e) => sum + parseFloat(e.amount), 0)
      return Math.abs(debitTotal - creditTotal) < 0.01
    }, "Total debit must equal total credit"),
})

export type VoucherFormData = z.infer<typeof voucherSchema>
export type VoucherEntryFormData = z.infer<typeof voucherEntrySchema>

