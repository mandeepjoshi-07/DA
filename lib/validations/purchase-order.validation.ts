import { z } from "zod"

export const createPurchaseOrderSchema = z.object({
  supplierId: z.string().min(1, "Supplier is required"),
  orderNumber: z.string().min(1, "Order number is required"),
  orderDate: z.string().min(1, "Order date is required"),
  expectedDeliveryDate: z.string().optional(),
  status: z.enum(["draft", "sent", "confirmed", "delivered", "cancelled", 'partially_received']).default("draft"),
  currency: z.string().optional(),
  notes: z.string().optional(),
  taxRate: z.number().min(0).max(100).optional(),
  taxAmount: z.number().min(0).optional(),
  items: z
    .array(
      z.object({
        itemId: z.string().min(1, "Item is required"),
        quantity: z.number().positive("Quantity must be greater than 0"),
        unitPrice: z.number().positive("Unit price must be greater than 0"),
        totalPrice: z.number().positive("Total price must be greater than 0"),
        specifications: z.string().optional(),
      }),
    )
    .min(1, "At least one item is required"),
}).refine((data) => {
  if (data.expectedDeliveryDate && data.orderDate) {
    return new Date(data.expectedDeliveryDate) >= new Date(data.orderDate)
  }
  return true
}, {
  message: "Expected delivery date must be greater than or equal to order date",
  path: ["expectedDeliveryDate"],
})

export const updatePurchaseOrderSchema = z.object({
  status: z.enum(["draft", "sent", "confirmed", "delivered", "cancelled", 'partially_received']).optional(),
  expectedDeliveryDate: z.string().optional(),
  modelDate: z.string().optional(),
  notes: z.string().optional(),
}).refine((data) => {
  // Note: For updates, we need to get the original orderDate from the existing purchase order
  // This validation will be handled in the API route where we have access to the original data
  return true
}, {
  message: "Expected delivery date must be greater than or equal to order date",
  path: ["expectedDeliveryDate"],
})

export const purchaseOrderQuerySchema = z.object({
  page: z.string().optional().default("1"),
  limit: z.string().optional().default("20"),
  search: z.string().optional(),
  status: z.string().optional(),
  supplierId: z.string().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  sortBy: z.enum(["orderDate", "orderNumber", "totalAmount", "status"]).optional().default("orderDate"),
  sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
})

export type CreatePurchaseOrderInput = z.infer<typeof createPurchaseOrderSchema>
export type UpdatePurchaseOrderInput = z.infer<typeof updatePurchaseOrderSchema>
export type PurchaseOrderQueryInput = z.infer<typeof purchaseOrderQuerySchema>
