import { z } from "zod"

export const clientCreateSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters"),
  email: z.preprocess(
    (val) => (typeof val === "string" && val.trim() === "" ? undefined : typeof val === "string" ? val.trim() : val),
    z.string().email("Invalid email").optional()
  ),
  phone: z.string().trim().refine((val) => {
    // Check if phone number has more than just country code (e.g., "+1" should be invalid)
    return val.length > 3 && /^\+\d+/.test(val)
  }, "Phone number is required"),
  companyName: z.string().trim().min(1, "Company name is required"),
  address: z.string().trim().min(1, "Address is required"),
  notes: z.preprocess((val) => typeof val === "string" ? val.trim() : val, z.string().optional()),
  isActive: z.boolean().optional().default(true), // false means deactive
})

export const clientUpdateSchema = z.object({
  id: z.string().min(1),
  name: z.preprocess((val) => typeof val === "string" ? val.trim() : val, z.string().min(2).optional()),
  email: z.preprocess((val) => typeof val === "string" ? val.trim() : val, z.string().email().optional().nullable().transform((v) => v || undefined)),
  phone: z.preprocess((val) => typeof val === "string" ? val.trim() : val, z.string().min(5).max(30).optional().nullable().transform((v) => v || undefined)),
  companyName: z.preprocess((val) => typeof val === "string" ? val.trim() : val, z.string().optional().nullable().transform((v) => v || undefined)),
  address: z.preprocess((val) => typeof val === "string" ? val.trim() : val, z.string().optional().nullable().transform((v) => v || undefined)),
  notes: z.preprocess((val) => typeof val === "string" ? val.trim() : val, z.string().optional().nullable().transform((v) => v || undefined)),
  isActive: z.boolean().optional().default(true), // false means deactive
})

export const clientListQuerySchema = z.object({
  page: z.string().default("1"),
  limit: z.string().default("20"),
  search: z.string().optional(),
  isActive: z.string().optional(), // "true" | "false"
  includeDeleted: z.string().optional(), // "true" | "false"
  sortBy: z.enum(["name", "createdAt", "updatedAt"]).optional(),
  sortOrder: z.enum(["asc", "desc"]).optional(),
})

export const clientActionSchema = z.object({
  action: z.enum(["create", "update", "softDelete", "restore"]),
  payload: z.union([
    clientCreateSchema,
    clientUpdateSchema,
    z.object({ id: z.string().min(1) }),
  ]),
})

export type ClientCreateInput = z.infer<typeof clientCreateSchema>
export type ClientUpdateInput = z.infer<typeof clientUpdateSchema>
export type ClientListQueryInput = z.infer<typeof clientListQuerySchema>

