import { z } from "zod"

export const createSupplierSchema = z
  .object({
    name: z
      .string()
      .min(1, "Supplier name is required")
      .max(255, "Supplier name must be less than 255 characters")
      .trim(),
    contactPerson: z
      .string()
      .min(1, "Contact person is required")
      .max(255, "Contact person name must be less than 255 characters")
      .trim(),
    email: z
      .string()
      .min(1, "Email is required")
      .email("Please enter a valid email address")
      .max(255, "Email must be less than 255 characters")
      .toLowerCase()
      .trim(),
    phone: z.string().min(1, "Phone number is required").max(50, "Phone number must be less than 50 characters").trim(),
    address: z.string().max(500, "Address must be less than 500 characters").trim().optional().nullable(),
    city: z.string().max(100, "City name must be less than 100 characters").trim().optional().nullable(),
    state: z.string().max(100, "State name must be less than 100 characters").trim().optional().nullable(),
    zipCode: z.string().max(20, "Zip code must be less than 20 characters").trim().optional().nullable(),
    category: z.string().max(100, "Category must be less than 100 characters").trim().optional(),
    paymentTerms: z
      .string()
      .max(100, "Payment terms must be less than 100 characters")
      .trim()
      .optional(),
    notes: z.string().max(1000, "Notes must be less than 1000 characters").trim().optional().nullable(),
  })
  .transform((data) => ({
    ...data,
    // Convert empty strings and null values to undefined for optional fields
    address: data.address === "" || data.address === null ? undefined : data.address,
    city: data.city === "" || data.city === null ? undefined : data.city,
    state: data.state === "" || data.state === null ? undefined : data.state,
    zipCode: data.zipCode === "" || data.zipCode === null ? undefined : data.zipCode,
    category: data.category === "" || data.category === null ? undefined : data.category,
    paymentTerms: data.paymentTerms === "" || data.paymentTerms === null ? undefined : data.paymentTerms,
    notes: data.notes === "" || data.notes === null ? undefined : data.notes,
  }))

export const updateSupplierSchema = z
  .object({
    name: z
      .string()
      .max(255, "Supplier name must be less than 255 characters")
      .trim()
      .optional(),
    contactPerson: z
      .string()
      .max(255, "Contact person name must be less than 255 characters")
      .trim()
      .optional(),
    email: z
      .string()
      .email("Please enter a valid email address")
      .max(255, "Email must be less than 255 characters")
      .toLowerCase()
      .trim()
      .optional(),
    phone: z
      .string()
      .max(50, "Phone number must be less than 50 characters")
      .trim()
      .optional(),
    address: z.string().max(500, "Address must be less than 500 characters").trim().optional().nullable(),
    city: z.string().max(100, "City name must be less than 100 characters").trim().optional().nullable(),
    state: z.string().max(100, "State name must be less than 100 characters").trim().optional().nullable(),
    zipCode: z.string().max(20, "Zip code must be less than 20 characters").trim().optional().nullable(),
    category: z.string().max(100, "Category must be less than 100 characters").trim().optional().nullable(),
    paymentTerms: z
      .string()
      .max(100, "Payment terms must be less than 100 characters")
      .trim()
      .optional()
      .nullable(),
    notes: z.string().max(1000, "Notes must be less than 1000 characters").trim().optional().nullable(),
    status: z
      .enum(["active", "inactive", "pending"], {
        errorMap: () => ({ message: "Status must be active, inactive, or pending" }),
      })
      .optional(),
  })
  .transform((data) => ({
    ...data,
    // Convert empty strings and null values to undefined for optional fields
    address: data.address === "" || data.address === null ? undefined : data.address,
    city: data.city === "" || data.city === null ? undefined : data.city,
    state: data.state === "" || data.state === null ? undefined : data.state,
    zipCode: data.zipCode === "" || data.zipCode === null ? undefined : data.zipCode,
    category: data.category === "" || data.category === null ? undefined : data.category,
    paymentTerms: data.paymentTerms === "" || data.paymentTerms === null ? undefined : data.paymentTerms,
    notes: data.notes === "" || data.notes === null ? undefined : data.notes,
  }))

export const supplierQuerySchema = z
  .object({
    page: z
      .string()
      .regex(/^\d+$/, "Page must be a positive number")
      .transform(Number)
      .refine((val) => val > 0, "Page must be greater than 0")
      .optional()
      .default("1"),
    limit: z
      .string()
      .regex(/^\d+$/, "Limit must be a positive number")
      .transform(Number)
      .refine((val) => val > 0, "Limit must be greater than 0")
      .optional()
      .default("20"),
    search: z.string().max(255, "Search term must be less than 255 characters").trim().optional(),
    category: z.string().max(100, "Category must be less than 100 characters").trim().optional(),
    status: z
      .enum(["active", "inactive", "pending","all"], {
        errorMap: () => ({ message: "Status must be active, inactive, or pending" }),
      })
      .optional(),
    sortBy: z
      .enum(["name", "createdAt", "updatedAt"], {
        errorMap: () => ({ message: "Sort field must be name, createdAt, or updatedAt" }),
      })
      .optional()
      .default("name"),
    sortOrder: z
      .enum(["asc", "desc"], {
        errorMap: () => ({ message: "Sort order must be asc or desc" }),
      })
      .optional()
      .default("asc"),
  })
  .transform((data) => ({
    ...data,
    page: data.page.toString(),
    limit: data.limit.toString(),
  }))

// Type exports
// Input schemas for forms (without transforms)
export const createSupplierInputSchema = z.object({
  name: z.string()
    .min(1, "Supplier name is required")
    .max(255, "Supplier name must be less than 255 characters")
    .trim()
    .refine((val) => val.length > 0, "Supplier name cannot be empty")
    .refine((val) => /^[a-zA-Z\s]+$/.test(val), "Supplier name can only contain letters and spaces"),
  contactPerson: z.string()
    .min(1, "Contact person is required")
    .max(255, "Contact person name must be less than 255 characters")
    .trim()
    .refine((val) => val.length > 0, "Contact person cannot be empty")
    .refine((val) => /^[a-zA-Z\s]+$/.test(val), "Contact person can only contain letters and spaces"),
  email: z.string()
    .min(1, "Email is required")
    .email("Please enter a valid email address")
    .max(255, "Email must be less than 255 characters")
    .toLowerCase()
    .trim()
    .refine((val) => val.length > 0, "Email cannot be empty"),
  phone: z.string()
    .min(1, "Phone number is required")
    .max(50, "Phone number must be less than 50 characters")
    .trim()
    .refine((val) => val.length > 0, "Phone number cannot be empty")
    .refine((val) => {
      // Check if the value is just a country code (e.g., "+91", "+1")
      const countryCodes = ["+1", "+44", "+49", "+33", "+39", "+34", "+91", "+86", "+81", "+82", "+55", "+52", "+7", "+27", "+971", "+65", "+852", "+66"]
      return !countryCodes.includes(val) && val.length > 3
    }, "Please enter a valid phone number"),
  address: z.string()
    .max(500, "Address must be less than 500 characters")
    .trim()
    .refine((val) => val.length === 0 || val.trim().length > 0, "Address cannot be empty")
    .optional(),
  city: z.string()
    .max(100, "City name must be less than 100 characters")
    .trim()
    .refine((val) => val.length === 0 || val.trim().length > 0, "City cannot be empty")
    .optional(),
  state: z.string()
    .max(100, "State name must be less than 100 characters")
    .trim()
    .refine((val) => val.length === 0 || val.trim().length > 0, "State cannot be empty")
    .optional(),
  zipCode: z.string()
    .max(20, "Zip code must be less than 20 characters")
    .trim()
    .refine((val) => val.length === 0 || val.trim().length > 0, "Zip code cannot be empty")
    .optional(),
  category: z.string()
    .max(100, "Category must be less than 100 characters")
    .trim()
    .refine((val) => val.length === 0 || val.trim().length > 0, "Category cannot be empty")
    .optional(),
  paymentTerms: z.string()
    .max(100, "Payment terms must be less than 100 characters")
    .trim()
    .refine((val) => val.length === 0 || val.trim().length > 0, "Payment terms cannot be empty")
    .optional(),
  notes: z.string()
    .max(1000, "Notes must be less than 1000 characters")
    .trim()
    .refine((val) => val.length === 0 || val.trim().length > 0, "Notes cannot be empty")
    .optional(),
})

export const updateSupplierInputSchema = z.object({
  name: z.string()
    .min(1, "Supplier name is required")
    .max(255, "Supplier name must be less than 255 characters")
    .trim()
    .refine((val) => val.length > 0, "Supplier name cannot be empty")
    .refine((val) => /^[a-zA-Z\s]+$/.test(val), "Supplier name can only contain letters and spaces"),
  contactPerson: z.string()
    .min(1, "Contact person is required")
    .max(255, "Contact person name must be less than 255 characters")
    .trim()
    .refine((val) => val.length > 0, "Contact person cannot be empty")
    .refine((val) => /^[a-zA-Z\s]+$/.test(val), "Contact person can only contain letters and spaces"),
  email: z.string()
    .min(1, "Email is required")
    .email("Please enter a valid email address")
    .max(255, "Email must be less than 255 characters")
    .toLowerCase()
    .trim()
    .refine((val) => val.length > 0, "Email cannot be empty"),
  phone: z.string()
    .min(1, "Phone number is required")
    .max(50, "Phone number must be less than 50 characters")
    .trim()
    .refine((val) => val.length > 0, "Phone number cannot be empty")
    .refine((val) => {
      // Check if the value is just a country code (e.g., "+91", "+1")
      const countryCodes = ["+1", "+44", "+49", "+33", "+39", "+34", "+91", "+86", "+81", "+82", "+55", "+52", "+7", "+27", "+971", "+65", "+852", "+66"]
      return !countryCodes.includes(val) && val.length > 3
    }, "Please enter a valid phone number"),
  address: z.string()
    .max(500, "Address must be less than 500 characters")
    .trim()
    .refine((val) => val.length === 0 || val.trim().length > 0, "Address cannot be empty")
    .optional(),
  city: z.string()
    .max(100, "City name must be less than 100 characters")
    .trim()
    .refine((val) => val.length === 0 || val.trim().length > 0, "City cannot be empty")
    .optional(),
  state: z.string()
    .max(100, "State name must be less than 100 characters")
    .trim()
    .refine((val) => val.length === 0 || val.trim().length > 0, "State cannot be empty")
    .optional(),
  zipCode: z.string()
    .max(20, "Zip code must be less than 20 characters")
    .trim()
    .refine((val) => val.length === 0 || val.trim().length > 0, "Zip code cannot be empty")
    .optional(),
  category: z.string()
    .max(100, "Category must be less than 100 characters")
    .trim()
    .refine((val) => val.length === 0 || val.trim().length > 0, "Category cannot be empty")
    .optional(),
  paymentTerms: z.string()
    .max(100, "Payment terms must be less than 100 characters")
    .trim()
    .refine((val) => val.length === 0 || val.trim().length > 0, "Payment terms cannot be empty")
    .optional(),
  notes: z.string()
    .max(1000, "Notes must be less than 1000 characters")
    .trim()
    .refine((val) => val.length === 0 || val.trim().length > 0, "Notes cannot be empty")
    .optional(),
  status: z.enum(["active", "inactive", "pending"], {
    errorMap: () => ({ message: "Status must be active, inactive, or pending" }),
  }).optional(),
})

export type CreateSupplierInput = z.infer<typeof createSupplierInputSchema>
export type UpdateSupplierInput = z.infer<typeof updateSupplierInputSchema>
export type SupplierQueryInput = z.infer<typeof supplierQuerySchema>

// Additional validation helpers
export const validateSupplierEmail = (email: string) => {
  return z.string().email().safeParse(email).success
}

export const validateSupplierPhone = (phone: string) => {
  // Basic phone validation - can be enhanced based on requirements
  const phoneRegex = /^[+]?[1-9][\d]{0,15}$/
  return phoneRegex.test(phone.replace(/[\s\-$$$$]/g, ""))
}

// Category validation
export const SUPPLIER_CATEGORIES = ["AC Systems", "Ductwork", "Controls", "Equipment", "Materials", "Tools"] as const

export const PAYMENT_TERMS = ["Net 15", "Net 30", "Net 45", "Net 60", "COD"] as const


export const validateSupplierCategory = (category: string) => {
  return SUPPLIER_CATEGORIES.includes(category as any)
}

export const validatePaymentTerms = (terms: string) => {
  return PAYMENT_TERMS.includes(terms as any)
}
