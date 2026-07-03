import { z } from "zod"

export const createInventoryItemSchema = z.object({
  name: z.string().min(1, "Name is required").max(255, "Name must be less than 255 characters"),
  description: z.string().optional().or(z.null()).transform(val => val === null ? undefined : val),
  sku: z.string().optional().or(z.null()).transform(val => val === null ? undefined : val),
  category: z.string().min(1, "Category is required"),
  unit: z.string().min(1, "Unit is required"),
  brand: z.string().optional().or(z.null()).transform(val => val === null ? undefined : val),
  model: z.string().optional().or(z.null()).transform(val => val === null ? undefined : val),
  specifications: z.string().optional().or(z.null()).transform(val => val === null ? undefined : val),
  quantity: z.number().int().min(0, "Quantity must be 0 or greater").default(0),
  minStock: z.number().int().min(0, "Minimum stock must be 0 or greater").default(0),
  unitPrice: z.number().min(0, "Unit price must be 0 or greater").optional().or(z.null()).transform(val => val === null ? undefined : val),
  capacity: z.number().min(0, "Capacity must be 0 or greater").optional().or(z.null()).transform(val => val === null ? undefined : val),
  location: z.string().optional().or(z.null()).transform(val => val === null ? undefined : val),
  status: z.enum(["active", "inactive", "discontinued"]).default("active"),
  supplierId: z.string().optional().or(z.null()).transform(val => val === null ? undefined : val),
  maintenanceTemplateId: z.string().optional().or(z.null()).transform(val => val === null ? undefined : val),
  additionalTemplateIds: z.string().optional().or(z.null()).transform(val => val === null ? undefined : val),
})

export const updateInventoryItemSchema = createInventoryItemSchema.partial()

export const inventoryItemQuerySchema = z.object({
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(500).default(20),
  search: z.string().optional(),
  category: z.string().optional(),
  status: z.enum(["active", "inactive", "discontinued"]).optional(),
  supplierId: z.string().optional(),
  sortBy: z.enum(["name", "category", "minStock", "unitPrice", "createdAt", "brand", "model"]).default("name"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
})

export type CreateInventoryItemData = z.infer<typeof createInventoryItemSchema>
export type UpdateInventoryItemData = z.infer<typeof updateInventoryItemSchema>
export type InventoryItemQuery = z.infer<typeof inventoryItemQuerySchema>
