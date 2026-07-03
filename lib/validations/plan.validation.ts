import { z } from "zod"

export const currencyPricingSchema = z.object({
  currency: z.enum(["USD", "INR", "AED"]),
  price: z.union([z.string(), z.number()]).transform((val) => {
    const num = typeof val === 'string' ? parseFloat(val) : val
    return isNaN(num) ? 0 : num
  }).refine((val) => val >= 0, "Price must be non-negative"),
})

export const currencyPricingInputSchema = z.object({
  currency: z.enum(["USD", "INR", "AED"]),
  price: z.union([z.string(), z.number()]),
})

export const createPlanSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().optional(),
  pricing: z.array(currencyPricingSchema).min(1, "At least one currency pricing is required"),
  billingCycle: z.enum(["monthly", "yearly"]),
  isActive: z.boolean(),
  sortOrder: z.number(),
  // Marketing discount fields
  marketingDiscountPercent: z.union([z.string(), z.number(), z.null()]).transform((val) => {
    if (val === "" || val === null || val === undefined) return undefined
    const num = typeof val === 'string' ? parseFloat(val) : val
    return isNaN(num) ? undefined : num
  }).refine((val) => val === undefined || (val >= 0 && val <= 100), "Discount percentage must be between 0 and 100").optional(),
  showMarketingDiscount: z.boolean().optional(),
}).refine((data) => {
  // If showMarketingDiscount is true, marketingDiscountPercent is required and must be > 0
  if (data.showMarketingDiscount && (data.marketingDiscountPercent === undefined || data.marketingDiscountPercent <= 0)) {
    return false
  }
  return true
}, {
  message: "Discount percentage is required when marketing discount is enabled",
  path: ["marketingDiscountPercent"]
})

export const createPlanInputSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().optional(),
  pricing: z.array(currencyPricingInputSchema).min(1, "At least one currency pricing is required"),
  billingCycle: z.enum(["monthly", "yearly"]),
  isActive: z.boolean(),
  sortOrder: z.number(),
  // Marketing discount fields
  marketingDiscountPercent: z.union([z.string(), z.number(), z.null()]).transform((val) => {
    if (val === "" || val === null || val === undefined) return undefined
    const num = typeof val === 'string' ? parseFloat(val) : val
    return isNaN(num) ? undefined : num
  }).refine((val) => val === undefined || (val >= 0 && val <= 100), "Discount percentage must be between 0 and 100").optional(),
  showMarketingDiscount: z.boolean().optional(),
}).refine((data) => {
  // If showMarketingDiscount is true, marketingDiscountPercent is required and must be > 0
  if (data.showMarketingDiscount && (data.marketingDiscountPercent === undefined || data.marketingDiscountPercent <= 0)) {
    return false
  }
  return true
}, {
  message: "Discount percentage is required when marketing discount is enabled",
  path: ["marketingDiscountPercent"]
})

export const editPlanSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().optional(),
  pricing: z.array(currencyPricingSchema).min(1, "At least one currency pricing is required"),
  billingCycle: z.enum(["monthly", "yearly"]),
  isActive: z.boolean(),
  // Free trial duration (all plans)
  freeTrialMonths: z.number().min(0).max(12).optional(),
  freeTrialDays: z.number().min(0).max(365).optional(),
  // Marketing discount fields
  marketingDiscountPercent: z.union([z.string(), z.number(), z.null()]).transform((val) => {
    if (val === "" || val === null || val === undefined) return undefined
    const num = typeof val === 'string' ? parseFloat(val) : val
    return isNaN(num) ? undefined : num
  }).refine((val) => val === undefined || (val >= 0 && val <= 100), "Discount percentage must be between 0 and 100").optional(),
  showMarketingDiscount: z.boolean().optional(),
}).refine((data) => {
  // If showMarketingDiscount is true, marketingDiscountPercent is required and must be > 0
  if (data.showMarketingDiscount && (data.marketingDiscountPercent === undefined || data.marketingDiscountPercent <= 0)) {
    return false
  }
  return true
}, {
  message: "Discount percentage is required when marketing discount is enabled",
  path: ["marketingDiscountPercent"]
})

export const editPlanInputSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().optional(),
  pricing: z.array(currencyPricingInputSchema).min(1, "At least one currency pricing is required"),
  billingCycle: z.enum(["monthly", "yearly"]),
  isActive: z.boolean(),
  // Free trial duration (all plans)
  freeTrialMonths: z.number().min(0).max(12).optional(),
  freeTrialDays: z.number().min(0).max(365).optional(),
  // Marketing discount fields
  marketingDiscountPercent: z.union([z.string(), z.number(), z.null()]).transform((val) => {
    if (val === "" || val === null || val === undefined) return undefined
    const num = typeof val === 'string' ? parseFloat(val) : val
    return isNaN(num) ? undefined : num
  }).refine((val) => val === undefined || (val >= 0 && val <= 100), "Discount percentage must be between 0 and 100").optional(),
  showMarketingDiscount: z.boolean().optional(),
}).refine((data) => {
  // If showMarketingDiscount is true, marketingDiscountPercent is required and must be > 0
  if (data.showMarketingDiscount && (data.marketingDiscountPercent === undefined || data.marketingDiscountPercent <= 0)) {
    return false
  }
  return true
}, {
  message: "Discount percentage is required when marketing discount is enabled",
  path: ["marketingDiscountPercent"]
})

export type CreatePlanFormData = z.infer<typeof createPlanInputSchema>
export type EditPlanFormData = z.infer<typeof editPlanInputSchema>
export type CurrencyPricing = z.infer<typeof currencyPricingSchema>
export type CurrencyPricingInput = z.infer<typeof currencyPricingInputSchema>