import { z } from "zod"

// Coupon type enum
export const couponTypeSchema = z.enum(["percentage", "fixed"], {
  errorMap: () => ({ message: "Coupon type must be either 'percentage' or 'fixed'" })
})

// Base coupon schema for shared validations
const baseCouponSchema = z.object({
  code: z.string()
    .min(3, "Coupon code must be at least 3 characters")
    .max(20, "Coupon code must not exceed 20 characters")
    .regex(/^[A-Z0-9_-]+$/, "Coupon code can only contain uppercase letters, numbers, hyphens, and underscores")
    .transform(val => val.toUpperCase()), // Always store codes in uppercase
  
  name: z.string()
    .min(3, "Coupon name must be at least 3 characters")
    .max(100, "Coupon name must not exceed 100 characters")
    .trim(),
  
  description: z.string()
    .max(500, "Description must not exceed 500 characters")
    .optional()
    .or(z.literal("")),
  
  type: couponTypeSchema,
  
  value: z.number()
    .positive("Value must be positive"),
  
  maxUses: z.union([z.number(), z.string(), z.undefined()])
    .transform((val) => {
      if (val === undefined || val === "" || val === null) return undefined
      const num = typeof val === 'string' ? parseFloat(val) : val
      return isNaN(num) ? undefined : num
    })
    .refine((val) => val === undefined || (Number.isInteger(val) && val > 0), {
      message: "Maximum uses must be a positive whole number"
    })
    .optional(),
  
  maxUsesPerUser: z.union([z.number(), z.string(), z.undefined()])
    .transform((val) => {
      if (val === undefined || val === "" || val === null) return undefined
      const num = typeof val === 'string' ? parseFloat(val) : val
      return isNaN(num) ? undefined : num
    })
    .refine((val) => val === undefined || (Number.isInteger(val) && val > 0), {
      message: "Maximum uses per user must be a positive whole number"
    })
    .optional(),
  
  minOrderAmount: z.union([z.number(), z.string(), z.undefined()])
    .transform((val) => {
      if (val === undefined || val === "" || val === null) return undefined
      const num = typeof val === 'string' ? parseFloat(val) : val
      return isNaN(num) ? undefined : num
    })
    .refine((val) => val === undefined || val >= 0, {
      message: "Minimum order amount cannot be negative"
    })
    .optional(),
  
  maxDiscount: z.union([z.number(), z.string(), z.undefined()])
    .transform((val) => {
      if (val === undefined || val === "" || val === null) return undefined
      const num = typeof val === 'string' ? parseFloat(val) : val
      return isNaN(num) ? undefined : num
    })
    .refine((val) => val === undefined || val > 0, {
      message: "Maximum discount must be positive"
    })
    .optional(),
  
  validFrom: z.string()
    .min(1, "Start date is required")
    .refine((val) => {
      // Accept datetime-local format (YYYY-MM-DDTHH:mm) or ISO datetime
      const datetimeLocalRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/
      const isValidDate = !isNaN(Date.parse(val))
      return datetimeLocalRegex.test(val) || isValidDate
    }, "Invalid start date format")
    .or(z.date()),
  
  validUntil: z.string()
    .refine((val) => {
      if (!val || val === "") return true
      // Accept datetime-local format (YYYY-MM-DDTHH:mm) or ISO datetime
      const datetimeLocalRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/
      const isValidDate = !isNaN(Date.parse(val))
      return datetimeLocalRegex.test(val) || isValidDate
    }, "Invalid end date format")
    .optional()
    .or(z.literal("")),
  
  isActive: z.boolean().default(true),
})

// Create coupon schema with additional validations
export const createCouponSchema = baseCouponSchema
  .refine(
    (data) => {
      if (data.validUntil && data.validFrom && data.validUntil !== "") {
        // Handle datetime-local format by ensuring it's parseable
        const startDate = new Date(data.validFrom)
        const endDate = new Date(data.validUntil)
        
        // Check if dates are valid and end is after start
        if (!isNaN(startDate.getTime()) && !isNaN(endDate.getTime())) {
          return endDate > startDate
        }
      }
      return true
    },
    {
      message: "End date must be after start date",
      path: ["validUntil"],
    }
  )
  .refine(
    (data) => {
      if (data.type === "percentage") {
        return data.value > 0 && data.value <= 100
      }
      return data.value > 0
    },
    {
      message: "For percentage coupons, value must be between 1-100. For fixed coupons, value must be positive.",
      path: ["value"],
    }
  )
  .refine(
    (data) => {
      if (data.type === "percentage" && data.maxDiscount === undefined) {
        // For percentage coupons, maxDiscount is recommended but not required
        return true
      }
      if (data.type === "fixed" && data.maxDiscount !== undefined) {
        // For fixed coupons, maxDiscount doesn't make sense
        return false
      }
      return true
    },
    {
      message: "Maximum discount is only applicable for percentage coupons",
      path: ["maxDiscount"],
    }
  )
  .refine(
    (data) => {
      // For fixed amount coupons, ensure discount value is less than minimum order amount
      if (data.type === "fixed" && data.minOrderAmount !== undefined) {
        return data.value < data.minOrderAmount
      }
      return true
    },
    {
      message: "Discount amount must be less than minimum order amount for fixed amount coupons",
      path: ["value"],
    }
  )

// Update coupon schema (allows partial updates)
export const updateCouponSchema = baseCouponSchema
  .partial()
  .refine(
    (data) => {
      if (data.validUntil && data.validFrom && data.validUntil !== "") {
        // Handle datetime-local format by ensuring it's parseable
        const startDate = new Date(data.validFrom)
        const endDate = new Date(data.validUntil)
        
        // Check if dates are valid and end is after start
        if (!isNaN(startDate.getTime()) && !isNaN(endDate.getTime())) {
          return endDate > startDate
        }
      }
      return true
    },
    {
      message: "End date must be after start date",
      path: ["validUntil"],
    }
  )
  .refine(
    (data) => {
      if (data.type === "percentage" && data.value !== undefined) {
        return data.value > 0 && data.value <= 100
      }
      if (data.type === "fixed" && data.value !== undefined) {
        return data.value > 0
      }
      return true
    },
    {
      message: "For percentage coupons, value must be between 1-100. For fixed coupons, value must be positive.",
      path: ["value"],
    }
  )
  .refine(
    (data) => {
      if (data.type === "percentage" && data.maxDiscount === undefined) {
        return true
      }
      if (data.type === "fixed" && data.maxDiscount !== undefined) {
        return false
      }
      return true
    },
    {
      message: "Maximum discount is only applicable for percentage coupons",
      path: ["maxDiscount"],
    }
  )
  .refine(
    (data) => {
      // For fixed amount coupons, ensure discount value is less than minimum order amount
      if (data.type === "fixed" && data.minOrderAmount !== undefined && data.value !== undefined) {
        return data.value < data.minOrderAmount
      }
      return true
    },
    {
      message: "Discount amount must be less than minimum order amount for fixed amount coupons",
      path: ["value"],
    }
  )

// Coupon validation schema (for applying coupons)
export const validateCouponSchema = z.object({
  code: z.string()
    .min(1, "Coupon code is required")
    .transform(val => val.toUpperCase()),
  
  orderAmount: z.number()
    .positive("Order amount must be positive"),
  
  userId: z.string()
    .min(1, "User ID is required"),
  
  companyId: z.string()
    .min(1, "Company ID is required"),
})

// Coupon usage schema
export const createCouponUsageSchema = z.object({
  couponId: z.string().min(1, "Coupon ID is required"),
  userId: z.string().min(1, "User ID is required"),
  companyId: z.string().min(1, "Company ID is required"),
  orderId: z.string().optional(),
  discount: z.number().positive("Discount amount must be positive"),
})

// Query schema for fetching coupons
export const getCouponsQuerySchema = z.object({
  page: z.string().transform(val => parseInt(val, 10)).pipe(z.number().min(1)).optional().default("1"),
  limit: z.string().transform(val => parseInt(val, 10)).pipe(z.number().min(1).max(100)).optional().default("10"),
  search: z.string().optional(),
  type: couponTypeSchema.optional(),
  isActive: z.string().transform(val => val === "true").pipe(z.boolean()).optional(),
  sortBy: z.enum(["name", "code", "createdAt", "validUntil", "usedCount"]).optional().default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
})

// Type exports
export type CreateCouponData = z.infer<typeof createCouponSchema>
export type UpdateCouponData = z.infer<typeof updateCouponSchema>
export type ValidateCouponData = z.infer<typeof validateCouponSchema>
export type CreateCouponUsageData = z.infer<typeof createCouponUsageSchema>
export type GetCouponsQuery = z.infer<typeof getCouponsQuerySchema>
export type CouponType = z.infer<typeof couponTypeSchema>
