import { z } from "zod"

export const createTenantSchema = z.object({
  companyName: z
    .string()
    .min(1, "Company name is required")
    .min(2, "Company name must be at least 2 characters")
    .max(100, "Company name must be less than 100 characters"),
  ownerName: z
    .string()
    .min(1, "Owner name is required")
    .min(2, "Owner name must be at least 2 characters")
    .max(100, "Owner name must be less than 100 characters"),
  email: z.string().min(1, "Email is required").email("Please enter a valid email address"),
  phone: z
    .string()
    .min(1, "Phone number is required")
    .min(10, "Phone number must be at least 10 characters")
    .max(20, "Phone number must be less than 20 characters"),
  address: z.string().max(500, "Address must be less than 500 characters").optional(),
  plan: z.string().min(1, "Please select a subscription plan"),
  users: z.number().min(1, "Must have at least 1 user").max(50, "Cannot exceed 50 users").default(1),
  billingCycle: z.enum(["Monthly", "Annual"]).default("Monthly"),
})

export const updateTenantSchema = createTenantSchema.extend({
  status: z.string().optional(),
  userLimit: z.number().int().min(0).max(10000).nullable().optional(),
  nextBillingDate: z.string().optional().nullable(),
})

export type CreateTenantFormData = z.infer<typeof createTenantSchema>
export type UpdateTenantFormData = z.infer<typeof updateTenantSchema>
