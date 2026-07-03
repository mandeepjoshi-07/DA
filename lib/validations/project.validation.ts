import { z } from "zod"

// Base schema without refine
const baseProjectSchema = z.object({
  name: z.string().trim().min(1, "Project name is required").max(255, "Project name must be less than 255 characters"),
  description: z.string().trim().optional(),
  projectType: z.string().trim().min(1, "Project type is required"),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  clientName: z.string().trim().min(1, "Client name is required").max(255, "Client name must be less than 255 characters"),
  clientId: z.string().optional().nullable(),
  clientEmail: z.string().trim().optional().refine((val) => {
    if (!val || val === "") return true
    return z.string().email().safeParse(val).success
  }, { message: "Invalid email address" }),
  clientPhone: z.string().trim().min(1, "Client phone number is required").refine((val) => {
    const digitsOnly = val.replace(/\D/g, "")
    return digitsOnly.length >= 7 && digitsOnly.length <= 15
  }, {
    message: "Please enter a valid phone number (7-15 digits)"
  }),
  locationAddress: z.string().trim().min(1, "Street address is required").max(255, "Address must be less than 255 characters"),
  locationCity: z.string().trim().min(1, "City is required").max(100, "City must be less than 100 characters"),
  locationState: z.string().trim().optional(),
  landmark: z.string().trim().max(255, "Landmark must be less than 255 characters").optional(),
  status: z.string().trim().optional(),
  locationZip: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || /^\d{5}(-\d{4})?$|^\d{6}$/.test(val), {
      message: "Please enter a valid ZIP code (12345, 12345-6789, or 123456)"
    }),
  latitude: z.union([z.string(), z.number()])
    .optional()
    .nullable()
    .refine((val) => {
      if (!val || val === "" || val === undefined || val === null) return true
      const str = val.toString().trim()
      const regex = /^-?\d+(\.\d+)?$/
      return regex.test(str) && !isNaN(Number(str))
    }, {
      message: "Latitude must be a valid decimal number"
    })
    .refine((val) => {
      if (!val || val === "" || val === undefined || val === null) return true
      const num = Number(val)
      return num >= -90 && num <= 90
    }, {
      message: "Latitude must be between -90 and 90 degrees"
    }),
  longitude: z.union([z.string(), z.number()])
    .optional()
    .nullable()
    .refine((val) => {
      if (!val || val === "" || val === undefined || val === null) return true
      const str = val.toString().trim()
      const regex = /^-?\d+(\.\d+)?$/
      return regex.test(str) && !isNaN(Number(str))
    }, {
      message: "Longitude must be a valid decimal number"
    })
    .refine((val) => {
      if (!val || val === "" || val === undefined || val === null) return true
      const num = Number(val)
      return num >= -180 && num <= 180
    }, {
      message: "Longitude must be between -180 and 180 degrees"
    }),
  locationRadius: z.number().min(1, "Radius must be at least 1 meter").max(10000, "Radius must be less than 10km").optional(),
  budget: z.number().min(0, "Budget must be positive").optional().or(z.literal(0)),
  startDate: z.string().trim().min(1, "Start date is required"),
  endDate: z.string().trim().optional(),
  estimatedDuration: z.number().min(1, "Duration must be at least 1 day").optional().or(z.literal(0)),
  projectManagerId: z.string().optional(),
  requiresPermit: z.boolean().default(false),
  hasExistingSystem: z.boolean().default(false),
  notes: z.string().trim().optional(),
  hvacType: z.enum(["Duct", "VRV", "VRF", "VRV + Duct"]).optional().default("Duct"),
  unitSystem: z.string().optional().transform((val) => {
    if (!val || !["Imperial", "SI"].includes(val)) return "Imperial"
    return val as "Imperial" | "SI"
  }),
  currency: z.string().optional().nullable(),
  discountType: z.union([
    z.number().min(0, "Discount percentage must be positive").max(100, "Discount percentage cannot exceed 100%"),
    z.enum(["percentage", "flat"]),
    z.string().refine((val) => val === "percentage" || val === "flat" || !isNaN(Number.parseFloat(val)), {
      message: "Discount type must be a number (0-100) or 'percentage' or 'flat'"
    })
  ]).optional().nullable(), // Can be a number (percentage value) or string ("percentage"/"flat")
  discountValue: z.number().min(0, "Discount value must be positive").optional().nullable(),
  subtotal: z.number().min(0, "Subtotal must be positive").optional().nullable(),
  total: z.number().min(0, "Total must be positive").optional().nullable(),
})

// Create schema with enhanced date validation
export const createProjectSchema = baseProjectSchema
  .refine((data) => {
    // Validate that start date is not more than 1 month in the past
    if (data.startDate) {
      const startDate = new Date(data.startDate)
      const today = new Date()

      // Check if date is valid
      if (isNaN(startDate.getTime())) {
        return false
      }

      today.setHours(0, 0, 0, 0) // Reset time to start of day for comparison
      startDate.setHours(0, 0, 0, 0) // Reset time to start of day for comparison

      // Calculate date 1 month ago
      const oneMonthAgo = new Date(today)
      oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1)

      return startDate >= oneMonthAgo
    }
    return true
  }, {
    message: "Start date cannot be more than 1 month in the past",
    path: ["startDate"],
  })
  .refine((data) => {
    // Validate that end date is not earlier than start date (only if both dates are provided)
    if (data.startDate && data.endDate) {
      const startDate = new Date(data.startDate)
      const endDate = new Date(data.endDate)

      // Check if dates are valid
      if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
        return false
      }

      return startDate <= endDate
    }
    return true
  }, {
    message: "End date cannot be earlier than start date",
    path: ["endDate"],
  })
  .refine((data) => {
    // Validate that end date is not more than 1 month in the past (only if end date is provided)
    if (data.endDate) {
      const endDate = new Date(data.endDate)
      const today = new Date()

      // Check if date is valid
      if (isNaN(endDate.getTime())) {
        return false
      }

      today.setHours(0, 0, 0, 0) // Reset time to start of day for comparison
      endDate.setHours(0, 0, 0, 0) // Reset time to start of day for comparison

      // Calculate date 1 month ago
      const oneMonthAgo = new Date(today)
      oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1)

      return endDate >= oneMonthAgo
    }
    return true
  }, {
    message: "End date cannot be more than 1 month in the past",
    path: ["endDate"],
  })

// Update schema with date validation
export const updateProjectSchema = baseProjectSchema.partial().extend({
  id: z.string().min(1, "Project ID is required"),
  // Override latitude and longitude to be required for updates
  // Override latitude and longitude to be optional for updates
  latitude: z.union([z.string(), z.number()])
    .optional()
    .nullable()
    .refine((val) => {
      if (!val || val === "" || val === undefined || val === null) return true
      const str = val.toString().trim()
      const regex = /^-?\d+(\.\d+)?$/
      return regex.test(str) && !isNaN(Number(str))
    }, {
      message: "Latitude must be a valid decimal number"
    })
    .refine((val) => {
      if (!val || val === "" || val === undefined || val === null) return true
      const num = Number(val)
      return num >= -90 && num <= 90
    }, {
      message: "Latitude must be between -90 and 90 degrees"
    }),
  longitude: z.union([z.string(), z.number()])
    .optional()
    .nullable()
    .refine((val) => {
      if (!val || val === "" || val === undefined || val === null) return true
      const str = val.toString().trim()
      const regex = /^-?\d+(\.\d+)?$/
      return regex.test(str) && !isNaN(Number(str))
    }, {
      message: "Longitude must be a valid decimal number"
    })
    .refine((val) => {
      if (!val || val === "" || val === undefined || val === null) return true
      const num = Number(val)
      return num >= -180 && num <= 180
    }, {
      message: "Longitude must be between -180 and 180 degrees"
    }),
}).refine((data) => {
  // Validate that end date is not earlier than start date
  if (data.startDate && data.endDate) {
    return new Date(data.startDate) <= new Date(data.endDate)
  }
  return true
}, {
  message: "End date cannot be earlier than start date",
  path: ["endDate"],
})

// Edit form validation schema with more flexible validation
export const editProjectFormSchema = z.object({
  name: z.string().trim().min(1, "Project name is required").max(255, "Project name must be less than 255 characters"),
  description: z.string().trim().optional(),
  projectType: z.string().trim().min(1, "Project type is required"),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  status: z.enum(["pending", "in_progress", "completed"]).default("pending"),
  clientName: z.string().trim().min(1, "Client name is required").max(255, "Client name must be less than 255 characters"),
  clientId: z.string().optional().nullable(),
  clientEmail: z.string().trim().optional().refine((val) => {
    if (!val || val === "") return true
    return z.string().email().safeParse(val).success
  }, { message: "Invalid email address" }),
  clientPhone: z.string().trim().min(1, "Client phone number is required").refine((val) => {
    const digitsOnly = val.replace(/\D/g, "")
    return digitsOnly.length >= 7 && digitsOnly.length <= 15
  }, {
    message: "Please enter a valid phone number (7-15 digits)"
  }),
  locationAddress: z.string().trim().min(1, "Street address is required").max(255, "Address must be less than 255 characters"),
  locationCity: z.string().trim().min(1, "City is required").max(100, "City must be less than 100 characters"),
  locationState: z.string().trim().optional(),
  landmark: z.string().trim().max(255, "Landmark must be less than 255 characters").optional(),
  locationZip: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || /^\d{5}(-\d{4})?$|^\d{6}$/.test(val), {
      message: "Please enter a valid ZIP code (12345, 12345-6789, or 123456)"
    }),
  latitude: z.union([z.string(), z.number()])
    .optional()
    .refine((val) => {
      if (!val || val === "" || val === undefined) return true // Allow empty for optional validation
      const str = val.toString().trim()
      const regex = /^-?\d+(\.\d+)?$/
      return regex.test(str) && !isNaN(Number(str))
    }, {
      message: "Latitude must be a valid decimal number"
    })
    .refine((val) => {
      if (!val || val === "" || val === undefined) return true
      const num = Number(val)
      return num >= -90 && num <= 90
    }, {
      message: "Latitude must be between -90 and 90 degrees"
    }),
  longitude: z.union([z.string(), z.number()])
    .optional()
    .refine((val) => {
      if (!val || val === "" || val === undefined) return true // Allow empty for optional validation
      const str = val.toString().trim()
      const regex = /^-?\d+(\.\d+)?$/
      return regex.test(str) && !isNaN(Number(str))
    }, {
      message: "Longitude must be a valid decimal number"
    })
    .refine((val) => {
      if (!val || val === "" || val === undefined) return true
      const num = Number(val)
      return num >= -180 && num <= 180
    }, {
      message: "Longitude must be between -180 and 180 degrees"
    }),
  locationRadius: z.number().min(1, "Radius must be at least 1 meter").max(10000, "Radius must be less than 10km").optional(),
  budget: z.string().optional().refine((val) => {
    if (!val || val === "") return true
    const num = Number.parseFloat(val)
    return !isNaN(num) && num >= 0
  }, {
    message: "Budget must be a valid positive number"
  }),
  startDate: z.string().trim().min(1, "Start date is required"),
  endDate: z.string().trim().optional(),
  estimatedDuration: z.string().optional(),
  projectManagerId: z.string().optional(),
  requiresPermit: z.boolean().default(false),
  hasExistingSystem: z.boolean().default(false),
  notes: z.string().trim().optional(),
  hvacType: z.enum(["Duct", "VRV", "VRF", "VRV + Duct"]).optional().default("Duct"),
  discountType: z.enum(["percentage", "flat"]).optional().nullable(),
  discountValue: z.string().optional().refine((val) => {
    if (!val || val === "") return true
    const num = Number.parseFloat(val)
    return !isNaN(num) && num >= 0
  }, {
    message: "Discount value must be a valid positive number"
  }),
  subtotal: z.string().optional().refine((val) => {
    if (!val || val === "") return true
    const num = Number.parseFloat(val)
    return !isNaN(num) && num >= 0
  }, {
    message: "Subtotal must be a valid positive number"
  }),
  total: z.string().optional().refine((val) => {
    if (!val || val === "") return true
    const num = Number.parseFloat(val)
    return !isNaN(num) && num >= 0
  }, {
    message: "Total must be a valid positive number"
  }),
}).refine((data) => {
  // Validate that end date is not earlier than start date
  if (data.startDate && data.endDate) {
    const startDate = new Date(data.startDate)
    const endDate = new Date(data.endDate)

    // Check if dates are valid
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return false
    }

    return startDate <= endDate
  }
  return true
}, {
  message: "End date cannot be earlier than start date",
  path: ["endDate"],
})

export type CreateProjectInput = z.infer<typeof createProjectSchema>
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>
export type EditProjectFormInput = z.infer<typeof editProjectFormSchema>
