import { z } from "zod"

const baseMaintenanceTemplateSchema = z.object({
  name: z.string().min(1, "Name is required").max(255, "Name must be less than 255 characters"),
  description: z.string().optional().or(z.null()).transform((val) => (val === null ? undefined : val)),
  frequency: z.enum(["daily", "weekly", "monthly", "quarterly", "yearly", "custom"], {
    errorMap: () => ({ message: "Frequency must be one of: daily, weekly, monthly, quarterly, yearly, custom" }),
  }),
  frequencyDays: z
    .number()
    .int()
    .positive("Frequency days must be a positive number")
    .optional()
    .or(z.null())
    .transform((val) => (val === null ? undefined : val)),
  visitsPerYear: z
    .number()
    .int()
    .positive("Visits per year must be a positive number")
    .optional()
    .or(z.null())
    .transform((val) => (val === null ? undefined : val)),
  tasks: z.string().optional().or(z.null()).transform((val) => (val === null ? undefined : val)),
  estimatedDuration: z.number().int().min(0, "Estimated duration must be 0 or greater").optional().or(z.null()).transform((val) => (val === null ? undefined : val)),
  priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  type: z.enum(["preventive", "corrective", "inspection"]).default("preventive"),
  serviceType: z.enum(["free", "paid", "amc"]).default("free"),
  servicePrice: z.number().min(0).optional().or(z.null()).transform((val) => (val === null ? undefined : val)),
  category: z.string().optional().or(z.null()).transform((val) => (val === null ? undefined : val)),
})

export const createMaintenanceTemplateSchema = baseMaintenanceTemplateSchema.refine(
  (data) => {
    if (data.frequency === "custom") {
      return data.frequencyDays !== undefined && data.frequencyDays !== null && data.frequencyDays > 0
    }
    return true
  },
  {
    message: "Frequency days is required when frequency is 'custom'",
    path: ["frequencyDays"],
  }
)

export const updateMaintenanceTemplateSchema = baseMaintenanceTemplateSchema.partial().refine(
  (data) => {
    if (data.frequency === "custom") {
      return data.frequencyDays !== undefined && data.frequencyDays !== null && data.frequencyDays > 0
    }
    return true
  },
  {
    message: "Frequency days is required when frequency is 'custom'",
    path: ["frequencyDays"],
  }
)

