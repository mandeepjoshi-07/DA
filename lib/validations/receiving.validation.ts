import { z } from "zod"

export const createReceiptSchema = z.object({
  poId: z.string().min(1, "Purchase Order ID is required"),
  receiptDate: z.string().min(1, "Receipt date is required"),
  notes: z.string().optional(),
  items: z
    .array(
      z.object({
        itemId: z.string().min(1, "Item ID is required"),
        receivedQuantity: z
          .number()
          .min(0, "Quantity cannot be negative"),
        notes: z.string().optional(),
      }),
    )
    .min(1, "At least one item must be received")
    .refine(
      (items) => items.some((item) => item.receivedQuantity > 0),
      "At least one item must have a quantity greater than 0"
    ),
}).refine((data) => {
  // Validate that receipt date is not in the future
  const receiptDate = new Date(data.receiptDate + 'T00:00:00') // Set to start of day
  const today = new Date()
  today.setHours(0, 0, 0, 0) // Set to start of today
  
  // Allow dates from the past and today, but not future dates
  return receiptDate <= today
}, {
  message: "Receipt date cannot be in the future",
  path: ["receiptDate"],
})

export const updateReceiptSchema = z.object({
  receiptDate: z.string().optional(),
  notes: z.string().optional(),
  items: z
    .array(
      z.object({
        itemId: z.string().min(1, "Item ID is required"),
        receivedQuantity: z
          .number()
          .min(0, "Quantity cannot be negative"),
        notes: z.string().optional(),
      }),
    )
    .optional(),
})

export const receivingQuerySchema = z.object({
  page: z.string().optional().default("1"),
  limit: z.string().optional().default("20"),
  search: z.string().optional(),
  status: z.string().optional(),
  poId: z.string().optional(),
  sortBy: z.enum(["receiptDate", "receiptNumber", "poNumber", "status"]).optional().default("receiptDate"),
  sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
})

export type CreateReceiptInput = z.infer<typeof createReceiptSchema>
export type UpdateReceiptInput = z.infer<typeof updateReceiptSchema>
export type ReceivingQueryInput = z.infer<typeof receivingQuerySchema>
