import { z } from "zod"

export const enquiryStatusSchema = z.enum([
  "new",
  "in_progress", 
  "quoted",
  "converted",
  "cancelled"
])

export const enquiryPrioritySchema = z.enum([
  "low",
  "medium", 
  "high",
  "urgent"
])

export const projectTypeSchema = z.enum([
  "installation",
  "replacement",
  "repair",
  "upgrade",
  "inspection"
], { errorMap: () => ({ message: "Please select a project type" }) })

export const enquirySourceSchema = z.enum([
  "website",
  "referral",
  "cold_call",
  "email",
  "phone",
  "social_media",
  "other"
], { errorMap: () => ({ message: "Please select a source" }) })

const baseEnquirySchema = z.object({
  clientName: z.string().min(1, "Client name is required").max(100, "Client name must be less than 100 characters"),
  clientEmail: z.string().optional().refine((val) => {
    if (!val || val === "") return true
    return z.string().email().safeParse(val).success
  }, { message: "Invalid email address" }),
  clientPhone: z.string().min(1, "Phone number is required"),
  clientCompany: z.string().optional(),
  clientAddress: z.string().optional(),
  projectType: projectTypeSchema.optional(),
  projectDescription: z.string().optional(),
  budget: z.union([z.string(), z.number(), z.null(), z.undefined()]).optional().transform((val) => {
    if (val === null || val === undefined || val === "") {
      return undefined
    }
    if (typeof val === "string") {
      return val === "" ? undefined : parseFloat(val)
    }
    return val
  }),
  estimatedDuration: z.union([z.string(), z.number(), z.null(), z.undefined()]).optional().transform((val) => {
    if (val === null || val === undefined || val === "") {
      return undefined
    }
    if (typeof val === "string") {
      return val === "" ? undefined : parseInt(val)
    }
    return val
  }),
  priority: enquiryPrioritySchema.default("medium"),
  status: enquiryStatusSchema.default("new"),
  source: enquirySourceSchema.optional(),
  notes: z.string().optional(),
  followUpDate: z.union([z.string(), z.null(), z.undefined()]).optional().transform((val) => {
    if (val === null || val === undefined || val === "") {
      return undefined
    }
    return val
  }),
  assignedToId: z.string().optional(),
  unitSystem: z.enum(["Imperial", "SI"]).optional().default("Imperial"), // create only
  currency: z.string().optional(), // ISO currency code; null = use company default
})

export const createEnquirySchema = baseEnquirySchema.extend({
  projectType: z.string().min(1, "Please select a project type"),
  source: z.string().min(1, "Please select a source"),
})

export const updateEnquirySchema = baseEnquirySchema.partial().extend({
  id: z.string().min(1, "Enquiry ID is required"),
  clientName: z.string().min(1, "Client name is required").max(100, "Client name must be less than 100 characters"),
  clientPhone: z.string().min(1, "Phone number is required"),
  clientEmail: z.string().optional().refine((val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), { message: "Invalid email address" }).refine((val) => !val || val.length <= 100, { message: "Email must be less than 100 characters" }),
  projectType: projectTypeSchema.optional(),
  priority: enquiryPrioritySchema.optional(),
  status: enquiryStatusSchema.optional(),
  source: enquirySourceSchema.optional(),
})

export const convertEnquiryToProjectSchema = z.object({
  enquiryId: z.string().min(1, "Enquiry ID is required"),
  projectName: z.string().min(1, "Project name is required").max(100, "Project name must be less than 100 characters"),
  projectDescription: z.string().optional(),
  projectManagerId: z.string().optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  budget: z.string().optional().transform((val) => {
    if (!val || val === "") {
      return undefined
    }
    const num = parseFloat(val)
    return isNaN(num) ? undefined : num
  }),
  estimatedDuration: z.string().optional().transform((val) => {
    if (!val || val === "") {
      return undefined
    }
    const num = parseInt(val)
    return isNaN(num) ? undefined : num
  }),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  projectType: z.string().optional(),
  locationAddress: z.string().optional(),
  locationCity: z.string().optional(),
  locationState: z.string().optional(),
  locationZip: z.string().optional(),
  requiresPermit: z.boolean().default(false),
  hasExistingSystem: z.boolean().default(false),
  notes: z.string().optional(),
})

export type CreateEnquiryInput = z.infer<typeof createEnquirySchema>
export type UpdateEnquiryInput = z.infer<typeof updateEnquirySchema>
export type ConvertEnquiryToProjectInput = z.infer<typeof convertEnquiryToProjectSchema>
export type EnquiryStatus = z.infer<typeof enquiryStatusSchema>
export type EnquiryPriority = z.infer<typeof enquiryPrioritySchema>
export type ProjectType = z.infer<typeof projectTypeSchema>
export type EnquirySource = z.infer<typeof enquirySourceSchema>
